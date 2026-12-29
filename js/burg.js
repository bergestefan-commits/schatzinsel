/* Schatzinsel – Burg bauen (3.6): auf dem Burgplatz in 4 Bauabschnitten, ab Stufe 4. Am Ende gibt es ein Burgfest mit Feuerwerk.
   Mit fertiger Burg wohnen bis zu FOLK_MAX_BURG Bewohner auf der Insel, CASTLE_BEDS davon in der Burg (Stufe 5).
   Gespeichert: S.castle (0 bis 4 fertige Abschnitte). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const CASTLE_PARTS = [
  {n: 'Fundament', d: 'Ein fester Boden aus Stein.', cost: {stein: 100, holz: 50, taler: 1050}},
  {n: 'Mauern', d: 'Dicke Mauern aus Stein und Ziegeln.', cost: {stein: 150, ziegel: 60, taler: 1800}},
  {n: 'Türme', d: 'Hohe Türme mit Dächern.', cost: {stein: 100, ziegel: 60, holz: 80, taler: 2625}},
  {n: 'Tor und Fahnen', d: 'Ein goldenes Tor und bunte Fahnen. Dann ist Fest!', cost: {holz: 60, gold: 10, taler: 3900}}
];
const CASTLE_BEDS = 4, FOLK_MAX_BURG = 16, CASTLE_K = .72, FEST_TIME = 30;
const castleDone = () => (S.castle || 0) >= CASTLE_PARTS.length;
HAVE.gold = () => own('gold'); CNAME.gold = 'Gold';
STAGEXTRA[4].push('Die Burg bauen (auf dem Burgplatz)');
STAGEXTRA[5].push('Bis zu ' + FOLK_MAX_BURG + ' Bewohner, ' + CASTLE_BEDS + ' davon wohnen in der Burg');
let FEST = 0, fireT = 0;
const festOn = () => FEST > 0;

function openCastle() {
  const n = S.castle || 0;
  if (stageOf() < 4) {
    const need = STAGES[3].need.map(q => { const ok = stageOf() >= 4 || q.ok(); return `<div class="task"><span class="dot ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</span><span>${q.t}${q.n && !ok ? `<small>${q.n()}</small>` : ''}</span></div>`; }).join('');
    return openPanel(`<h2>Burgplatz</h2>${stageRow(stageOf())}<p>Hier baust du deine Burg, sobald dein Dorf <b>Stufe 4: Dorf</b> erreicht hat.</p>${stageOf() === 3 ? '<h3>Dafür brauchst du</h3>' + need : '<p>Tippe oben auf „Stufe“, dann siehst du, was als Nächstes kommt.</p>'}`);
  }
  const rows = CASTLE_PARTS.map((p, i) => {
    const done = i < n, next = i === n, ok = next && canPay(p.cost);
    return `<div class="task"><span class="dot ${done ? 'ok' : ''}">${done ? '✓' : i + 1}</span><span style="flex:1">${p.n}<small>${done ? 'Fertig!' : p.d}</small>${next ? `<small>${costHtml(p.cost)}</small>` : ''}</span>${next ? `<button class="btn small" data-act="castle" ${ok ? '' : 'disabled'}>Bauen</button>` : ''}</div>`;
  }).join('');
  openPanel(`<h2>${castleDone() ? 'Deine Burg' : 'Burg bauen'}</h2>
    <p>${castleDone() ? 'Deine Burg ist fertig. Hier wohnen bis zu ' + CASTLE_BEDS + ' Bewohner.' : 'Die Burg baust du in ' + CASTLE_PARTS.length + ' Abschnitten. Wenn alles fertig ist, gibt es ein großes Fest!'}</p>
    <p>Du hast: <b>${S.wood} Holz</b>, <b>${S.stone} Stein</b>, <b>${S.brick} Ziegel</b>, <b>${own('gold')} Gold</b>, <b>${S.money} Taler</b>.</p>${castleDone() ? dekoPanel() + '<h3>Deine Burg-Abschnitte</h3>' : ''}${rows}${castleDone() ? '' : dekoPanel()}`);
}
function buildCastle() {
  const p = CASTLE_PARTS[S.castle || 0];
  if (!p || stageOf() < 4 || !canPay(p.cost) || VP.act) return;
  pay(p.cost); dirty = true; $('#panel').hidden = true;
  if (buildMode) setBuildMode(false);
  VP.act = {type: 'build', castle: true, o: VOBJ.find(v => v.k === 'castle'), b: p, t: 0, dur: BUILD_TIME * 2, dust: 0};
  hud();
}
function finishCastle(a) {
  S.castle = (S.castle || 0) + 1; S.stats.built++; dirty = true;
  const [cx, cy] = objFoot(a.o);
  ipop(cx, cy - TS * 3, a.b.n + ': fertig!', '#ffcc33'); confetti();
  if (castleDone()) openFest(); else toast('Weiter so! Noch ' + (CASTLE_PARTS.length - S.castle) + ' Abschnitte bis zum Fest.');
  checkTasks(); hud();
}
function openFest() {
  openPanel(`<h2>Großes Burgfest!</h2><p>Deine Burg ist fertig! Alle Bewohner kommen zum Feiern, und es gibt ein Feuerwerk.</p>
    <p>Jetzt können bis zu <b>${FOLK_MAX_BURG} Bewohner</b> auf deiner Insel wohnen. In der Burg ist Platz für ${CASTLE_BEDS}.</p>
    <button class="btn wide" data-act="fest">Feiern!</button>`);
}
function startFest() { FEST = FEST_TIME; fireT = 0; S.stats.fest = (S.stats.fest || 0) + 1; dirty = true; closePanel(); toast('Hurra! Das Burgfest beginnt!'); }
function stepFest(dt) {
  if (!FEST || !$('#panel').hidden) return;
  FEST = Math.max(0, FEST - dt);
  if (!FEST) { for (const id in FW) FW[id].fest = 0; return; }
  if ((fireT -= dt) > 0 || inMine()) return;
  fireT = .45 + Math.random() * .4;
  const o = VOBJ.find(v => v.k === 'castle'), x = o.x + 1 + (Math.random() - .5) * 6, y = o.y - 3 - Math.random() * 3;
  const c = ['#e0284f', '#ffcc33', '#2f6fe4', '#1fb36b', '#fff', '#ff8ad8'][(Math.random() * 6) | 0];
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, v = 2.5 + Math.random() * 1.5; parts.push({vil: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, c, life: 1 + Math.random() * .5, s: .11}); }
}
/* Beim Fest laufen alle Bewohner zur Burg */
function festWalk(f, w) {
  if (!w.fest) {
    w.fest = 1; w.hidden = false;
    const o = VOBJ.find(v => v.k === 'castle'), spots = [];
    for (let y = o.y - 1; y <= o.y + 2; y++) for (let x = o.x - 3; x <= o.x + o.w + 2; x++) if (vwalk(x, y)) spots.push([x, y]);
    go(w, spots[(Math.random() * spots.length) | 0], null);
    w.dir = Math.sign(o.x + 1 - w.x) || 1;
  }
  return true;
}

/* ---------- Zeichnen ---------- */
function drawFoundation(cx, cy, sc) {
  const w = 104 * sc, h = 26 * sc;
  g.lineJoin = 'round'; g.lineWidth = 2.5 * sc; g.strokeStyle = INK;
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(cx, cy, w * 1.05, 9 * sc, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#9a9a9a'; g.fillRect(cx - w, cy - h, w * 2, h); g.strokeRect(cx - w, cy - h, w * 2, h);
  g.fillStyle = '#7d7d85';
  for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) g.fillRect(cx - w + (i * 26 + (r ? 13 : 0)) * sc, cy - h + (r * 13 + 2) * sc, 2 * sc, 10 * sc);
  g.fillRect(cx - w, cy - h / 2 - 1 * sc, w * 2, 2 * sc);
}
/* Fahnen auf den Türmen: Stellen im Burg-Bild (320 x 256) */
function drawFlags(x0, y0, k, sc) {
  for (const [px, py, c] of [[40, 44, '#c8412e'], [160, 52, '#ffcc33'], [280, 44, '#2f6fe4']]) {
    const x = x0 + px * k, y = y0 + py * k, wave = Math.sin(clock * 4 + px) * 4 * sc;
    g.fillStyle = '#5b3a22'; g.fillRect(x - 2 * sc, y - 34 * sc, 4 * sc, 36 * sc);
    g.fillStyle = c; g.beginPath(); g.moveTo(x + 2 * sc, y - 34 * sc); g.quadraticCurveTo(x + 14 * sc, y - 30 * sc + wave, x + 26 * sc, y - 28 * sc); g.lineTo(x + 2 * sc, y - 20 * sc); g.fill();
  }
}
function drawScaffold(cx, cy, sc, hh) {
  const l = cx - 90 * sc, r = cx + 90 * sc;
  g.lineWidth = 2 * sc; g.strokeStyle = INK; g.fillStyle = '#9b6a3c';
  for (const px of [l, cx - 30 * sc, cx + 30 * sc, r]) { g.fillRect(px - 3 * sc, cy - hh, 6 * sc, hh); g.strokeRect(px - 3 * sc, cy - hh, 6 * sc, hh); }
  for (let i = 1; i <= 3; i++) { const py = cy - hh * i / 3.2; g.fillRect(l - 6 * sc, py, r - l + 12 * sc, 5 * sc); g.strokeRect(l - 6 * sc, py, r - l + 12 * sc, 5 * sc); }
}
function drawCastle(o, cx, cy, sc) {
  if (gebCastle(o, cx, cy, sc)) return;
  const a = VP.act && VP.act.castle ? VP.act : null, n = S.castle || 0;
  const k = CASTLE_K * sc, w = 320 * k, h = 256 * k, x = cx - w / 2, y = cy - 238 * k;
  if (!n && !a) { drawPlot(o, cx, cy, sc); plank(cx, cy - TS * 1.55, 'Burgplatz', TS * .24); return; }
  if (n >= 1 || a) drawFoundation(cx, cy, sc);
  const part = (f0, f1) => { if (!artReady) return; const top = y + h * (1 - f1), bot = y + h * (1 - f0); g.save(); g.beginPath(); g.rect(x - 4, top, w + 8, bot - top + 2); g.clip(); spr('b_castle', 0, x, y, w, h); g.restore(); };
  /* sichtbarer Anteil der Burg je Abschnitt: Mauern bis zur Hälfte, Türme ganz */
  const shown = [0, .08, .5, 1, 1][n], grow = a ? [.08, .5, 1, 1][n] : shown;
  const f = a ? shown + (grow - shown) * clamp(a.t / a.dur, 0, 1) : shown;
  if (f > .08) part(.08, f);
  if (n >= 4) { drawFlags(x, y, k, sc); plank(cx, cy + TS * .45, 'Burg', TS * .26); }
  if (a) drawScaffold(cx, cy, sc, Math.max(TS * 1.2, h * Math.max(f, .35)));
}
