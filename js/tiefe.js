/* Schatzinsel – 1.28 Geheime Höhlen und Ebene 6–8. Wird als normales Skript geladen (nach einsturz.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Unter Ebene 5 liegt harter Fels (Reihe TIEF0). Eine Sprengladung vom Händler (erst wenn die Burg steht und nur mit der Diamant-Spitzhacke,
   SPRENG.preis Taler; vor der Burg käme die Burg sonst viel zu schnell, tools/balance.py: Tag 10 statt 21)
   sprengt ihn auf: Dann gibt es die Ebenen 6–8 mit härterem Fels (graben dauert länger) und selteneren, wertvolleren Schätzen
   (Amethyst neu, mehr Diamanten). In jeder dieser Ebenen versteckt sich eine geheime Höhle; gräbt man an ihre Wand, öffnet sie
   sich und ringsum glitzern Edelsteine. Graben kann man dort nur mit der besten Spitzhacke (Diamant).
   Spielstand: S.ladung = 1 (gekauft, noch nicht gezündet), S.spreng = true (Ebene 6–8 offen). Geöffnete Höhlen stehen in S.dug. */
const SPRENG = {
  preis: 500,     /* Taler beim Händler */
  lunte: 3,       /* Sekunden, bis es knallt */
  hoehleW: 4, hoehleH: 2,   /* Größe einer geheimen Höhle */
  wand: .5        /* Chance je Wandfeld auf einen Edelstein */
};
const HOEHLETAB = [['diamant', .35], ['amethyst', .35], ['rubin', .1], ['saphir', .1], ['smaragd', .1]];
let GEHEIM = new Map();   /* Feld-Index -> Ebene der Höhle (nur das Innere) */
const sprengSvg = () => `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="5" y="11" width="6" height="14" rx="2" fill="#c8402e" stroke="#2a1d12" stroke-width="2"/><rect x="11" y="11" width="6" height="14" rx="2" fill="#c8402e" stroke="#2a1d12" stroke-width="2"/><rect x="4" y="16" width="14" height="3" fill="#6b4a2a"/><path d="M14 11Q16 5 21 5" stroke="#2a1d12" stroke-width="2" fill="none"/><circle cx="22" cy="5" r="2.5" fill="#ffcc33"/></svg>`;

/* In gen: je Ebene 6–8 eine Höhle an fester Stelle (eigener Zufall aus dem Seed, damit alles andere bleibt, wie es ist) */
function hoehlenAnlegen(seed) {
  GEHEIM = new Map();
  const r = rng(seed ^ 0x5ec7), w = SPRENG.hoehleW, h = SPRENG.hoehleH;
  for (const b of [6, 7, 8]) {
    const top = BANDROW[b], rows = b < 8 ? BANDROW[b + 1] - top : H - 1 - top;
    const x0 = SEA + 3 + ((r() * (W - 2 * SEA - w - 6)) | 0), y0 = top + 1 + ((r() * (rows - h - 2)) | 0);
    for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
      const i = idx(x, y), innen = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
      if (innen) { GEHEIM.set(i, b); ore[i] = null; continue; }
      let v = r(); ore[i] = null;
      if (v < SPRENG.wand) { v = r(); for (const [k, p] of HOEHLETAB) { if (v < p) { ore[i] = k; break; } v -= p; } }
    }
  }
}
/* Nach dem Graben: liegt daneben eine geheime Höhle? Dann öffnet sie sich ganz. */
function hoehleAuf(x, y) {
  for (const [a, c] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
    const b = GEHEIM.get(idx(a, c)); if (!b || tile[idx(a, c)] === TUN) continue;
    let n = 0;
    for (const [i, bb] of GEHEIM) {
      if (bb !== b || tile[i] === TUN) continue;
      tile[i] = TUN; ore[i] = null; S.dug.push(i); n++;
      burst(i % W + .5, ((i / W) | 0) + .5, '#e8d8ff', 6);
    }
    if (!n) continue;
    S.hoehlen = (S.hoehlen || 0) + 1;
    confetti(); pop(a, c, 'Geheime Höhle!', '#e0c8ff');
    toast(S.hoehlen === 1 ? 'Eine geheime Höhle! Nur die Diamant-Spitzhacke kommt hier durch. Ringsum funkeln Edelsteine!' : 'Noch eine geheime Höhle! Schau, was in den Wänden funkelt.');
    dirty = true;
  }
}
/* Tippen auf den harten Fels unter Ebene 5. true = erledigt (dann kein anderer Hinweis). */
function sprengTap(x, y) {
  if (S.spreng || y !== TIEF0 || x < SEA || x >= W - SEA) return false;
  if (!S.ladung) { toast(S.pick < 4 ? 'Dieser Fels ist zu hart. Tiefer geht es nicht.' : castleDone() ? 'Harter Fels! Mit einer Sprengladung vom Händler kommst du tiefer.' : 'Harter Fels! Wenn deine Burg steht, hat der Händler eine Sprengladung dafür.'); return true; }
  const prev = bfs();
  let best = null, bl = 1e9;
  for (const [a, c] of [[x - 1, y], [x + 1, y], [x, y - 1]]) {
    if (!stand(a, c)) continue;
    const p = pathTo(prev, a, c);
    if (p && p.length < bl) { bl = p.length; best = [a, c]; }
  }
  if (!best) { toast('Da kommst du nicht hin. Grabe dir erst einen Weg bis ganz nach unten.'); return true; }
  goTo(best[0], best[1], {type: 'spreng', x, y}, prev);
  return true;
}
/* Angekommen: Ladung hinlegen, Lunte brennt */
function sprengStart(a) {
  if (a.x !== P.x) P.dir = Math.sign(a.x - P.x);
  P.act = {...a, t: 0, dur: SPRENG.lunte};
  toast('Die Lunte brennt … 3, 2, 1 …');
}
function sprengen(a) {
  S.spreng = true; S.ladung = 0;
  for (let y = TIEF0; y < H - 1; y++) for (let x = SEA; x < W - SEA; x++) { const i = idx(x, y); if (tile[i] === ROCK) tile[i] = STONE; }
  /* Krater: ein Loch nach unten und eine kleine Kammer, damit man gleich weitergraben kann */
  for (const [x, y] of [[a.x, TIEF0], [a.x, TIEF0 + 1], [a.x - 1, TIEF0 + 1], [a.x + 1, TIEF0 + 1]]) {
    if (x < SEA || x >= W - SEA) continue;
    const i = idx(x, y); if (tile[i] === TUN || GEHEIM.has(i)) continue;
    tile[i] = TUN; ore[i] = null; S.dug.push(i);
  }
  for (let k = 0; k < 6; k++) { burst(a.x + .5 + (Math.random() - .5) * 2, a.y + .5 + Math.random(), STONECOL[5 + (k % 3)], 10); burst(a.x + .5, a.y + .3, '#ffcc33', 6); }
  pop(a.x, a.y, 'BUMM!', '#ffcc33');
  shake = 1.3; confetti();
  S.stats.spreng = (S.stats.spreng || 0) + 1;
  toast('BUMM! Der Fels ist offen. Darunter warten Ebene 6, 7 und 8, mit Amethysten und noch mehr Diamanten!');
  dirty = true; checkTasks(); hud();
}
/* Ladung mit brennender Lunte am Fels zeichnen */
function drawSpreng() {
  if (!P.act || P.act.type !== 'spreng') return;
  const a = P.act, px = a.x * T - cam.x, py = a.y * T - cam.y, k = a.t / a.dur;
  const bx = px + T * .3, by = py - T * .42, bw = T * .4, bh = T * .4;
  g.fillStyle = '#c8402e'; g.strokeStyle = INK; g.lineWidth = 2;
  for (let i = 0; i < 2; i++) { g.fillRect(bx + i * bw / 2, by, bw / 2 - 1, bh); g.strokeRect(bx + i * bw / 2, by, bw / 2 - 1, bh); }
  g.fillStyle = '#6b4a2a'; g.fillRect(bx - 1, by + bh * .45, bw + 2, bh * .15);
  /* Lunte wird kürzer, vorne funkt es */
  const lx = bx + bw / 2, ly = by, ex = lx + T * .35 * (1 - k), ey = ly - T * .3 * (1 - k);
  g.strokeStyle = '#2a1d12'; g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx + T * .05, ly - T * .2 * (1 - k), ex, ey); g.stroke();
  if (Math.random() < .7) parts.push({x: (ex + cam.x) / T, y: (ey + cam.y) / T, vx: (Math.random() - .5) * 2, vy: -Math.random() * 2, c: Math.random() < .5 ? '#ffcc33' : '#ff8a3c', life: .3 + Math.random() * .2, s: .04 + Math.random() * .03});
}
/* Amethyst-Bild: aus dem Saphir-Bild (6.6) lila eingefärbt, einmal beim ersten Zeichnen */
function amethystBild() {
  if (STIL.o_amethyst) return;
  const s = STIL.o_saphir; if (!s || !s.ok) return;
  const c = document.createElement('canvas'); c.width = s.width; c.height = s.height;
  const x = c.getContext('2d');
  x.drawImage(s, 0, 0);
  x.globalCompositeOperation = 'hue'; x.fillStyle = '#a040e0'; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(s, 0, 0);
  c.ok = true; STIL.o_amethyst = c;
}
