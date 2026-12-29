/* Schatzinsel – 6.6 Neue Mine im Scenario-Stil: Erde und Stein für 5 Ebenen, Gänge, Lehm, 8 Schätze, Hütte mit Förderturm und Himmel.
   Bilder in grafik/stil (aufbereitet mit tools/mine.py). Fehlt ein Bild, bleibt die alte, selbst gezeichnete Mine. Vergleich: ?stil=alt.
   Wird als normales Skript geladen (nach figuren.js, vor mine.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const MINE_TEX = ['mine_erde', 'mine_b1', 'mine_b2', 'mine_b3', 'mine_b4', 'mine_b5'];
const MINE_ORE = ['salz', 'kohle', 'eisen', 'gold', 'rubin', 'saphir', 'smaragd', 'diamant', 'lehm'];
for (const k of [...MINE_TEX, ...MINE_ORE.map(o => 'o_' + o), 'foerderturm', 'himmel']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + (k === 'himmel' ? '.jpg' : '.png') + '?v=1'; STIL[k] = im;
}
const mineTexOk = () => MINE_TEX.every(stilOk);

/* Erde und Stein: eine nahtlose Kachel (256 px) deckt 2 x 2 Felder. Gemalt als Muster, das fest an der Karte hängt
   (wie das Wasser in 6.2): so gibt es keine feinen Linien zwischen den Feldern. */
const MINE_PAT = {};
let minePatKey = '';
function mineBlit(k, x, y, px, py) {
  const key = cam.x + ',' + cam.y + ',' + T;
  if (key !== minePatKey) {
    minePatKey = key;
    const m = new DOMMatrix().translate(-cam.x, -cam.y).scale(T * 2 / 256);
    for (const n of MINE_TEX) { if (!MINE_PAT[n]) MINE_PAT[n] = g.createPattern(STIL[n], 'repeat'); MINE_PAT[n].setTransform(m); }
    for (const n of ['gras', 'sand']) if (STIL[n] && STIL[n].ok) { if (!MINE_PAT[n]) MINE_PAT[n] = g.createPattern(STIL[n], 'repeat'); MINE_PAT[n].setTransform(m); }
  }
  g.fillStyle = MINE_PAT[k]; g.fillRect(px, py, T + 1, T + 1);
}
const mineTexKey = (x, y) => (y - SURF < 3 ? 'mine_erde' : 'mine_b' + Math.min(5, band(y)));
/* 1.28: Ebene 6–8 nutzen den Stein von Ebene 5, eingefärbt (lila, rot, blaugrün) */
const TIEFTINT = {6: 'rgba(120,70,170,.26)', 7: 'rgba(160,50,70,.24)', 8: 'rgba(20,110,130,.28)'};
const tiefTint = (b, px, py) => { if (TIEFTINT[b]) { g.fillStyle = TIEFTINT[b]; g.fillRect(px, py, T + 1, T + 1); } };

/* Ein Feld der Mine im neuen Stil. Gibt false zurück, wenn die Bilder fehlen (dann zeichnet mine.js wie bisher). */
function mineTile(x, y, t, px, py) {
  if (!mineTexOk()) return false;
  const b = band(y);
  if (t === ROCK) {
    mineBlit('mine_b5', x, y, px, py); g.fillStyle = 'rgba(14,10,24,.55)'; g.fillRect(px, py, T + 1, T + 1);
    return true;
  }
  if (t === TUN) {
    /* Gang: dieselbe Wand, aber dunkel und weiter hinten; an festen Nachbarn ein weicher Schatten */
    mineBlit(mineTexKey(x, y), x, y, px, py); tiefTint(b, px, py);
    g.fillStyle = 'rgba(20,14,30,.62)'; g.fillRect(px, py, T + 1, T + 1);
    const s = T * .07;
    for (let i = 1; i <= 3; i++) {
      g.fillStyle = 'rgba(10,6,16,' + (.22 - i * .05) + ')';
      const k = s * i;
      if (solid(tl(x, y - 1)) && tl(x, y - 1) !== WATER) g.fillRect(px, py, T + 1, k);
      if (solid(tl(x, y + 1))) g.fillRect(px, py + T - k, T + 1, k);
      if (solid(tl(x - 1, y))) g.fillRect(px, py, k, T + 1);
      if (solid(tl(x + 1, y))) g.fillRect(px + T - k, py, k, T + 1);
    }
    if (tl(x, y - 1) === TUN || tl(x, y + 1) === TUN) mineLadder(px, py);
    return true;
  }
  mineBlit(t === STONE ? 'mine_b' + Math.min(5, b) : 'mine_erde', x, y, px, py);
  if (t === STONE) tiefTint(b, px, py);
  if (t === GRASS) mineGrass(x, px, py);
  /* Kante zum Gang: feste Felder bekommen am Rand zum Gang eine helle Lippe, so sieht man die Blöcke */
  g.fillStyle = 'rgba(255,240,210,.16)';
  if (tl(x, y - 1) === TUN) g.fillRect(px, py, T + 1, T * .05);
  if (tl(x - 1, y) === TUN) g.fillRect(px, py, T * .05, T + 1);
  if (tl(x + 1, y) === TUN) g.fillRect(px + T * .95, py, T * .05, T + 1);
  g.fillStyle = 'rgba(20,12,24,.3)';
  if (tl(x, y + 1) === TUN) g.fillRect(px, py + T * .94, T + 1, T * .06);
  if (t === STONE && b > tiefe()) { g.fillStyle = 'rgba(10,12,30,.32)'; g.fillRect(px, py, T + 1, T + 1); }
  return true;
}
/* Leiter im Gang: Holz wie beim Förderturm */
function mineLadder(px, py) {
  const lw = T * .08;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px + T * .25, py, lw, T + 1); g.fillRect(px + T * .73, py, lw, T + 1);
  g.fillStyle = '#a86f3a'; g.fillRect(px + T * .22, py, lw, T + 1); g.fillRect(px + T * .7, py, lw, T + 1);
  g.fillStyle = '#c88d4f'; g.fillRect(px + T * .22, py, lw * .35, T + 1); g.fillRect(px + T * .7, py, lw * .35, T + 1);
  for (let i = 0; i < 3; i++) {
    const ry = py + T * (.16 + i * .33);
    g.fillStyle = '#5a3418'; g.fillRect(px + T * .22, ry + T * .06, T * .56, T * .03);
    g.fillStyle = '#c08447'; g.fillRect(px + T * .22, ry, T * .56, T * .065);
  }
}
/* Oberste Reihe: Gras (am Meer Sand) mit welliger Kante, wie im Dorf */
function mineGrass(x, px, py) {
  const pat = MINE_PAT[x < SEA + 2 || x >= W - SEA - 2 ? 'sand' : 'gras'];
  if (!pat) return;
  const top = py - T * .06, bot = py + T * .3, n = 4;
  g.save(); g.beginPath(); g.moveTo(px - 1, bot);
  for (let i = 0; i <= n; i++) { const j = x * n + i; g.lineTo(px + T * i / n + (i === 0 ? -1 : i === n ? 1 : 0), top + (hash(j, 3) - .5) * T * .08 + (j % 2) * T * .03); }
  g.lineTo(px + T + 1, bot); g.closePath(); g.clip();
  g.fillStyle = pat; g.fillRect(px, top - T * .05, T + 1, bot - top + T * .1);
  g.restore();
  g.fillStyle = 'rgba(30,40,10,.35)'; g.fillRect(px, bot, T + 1, T * .05);
}
/* Schatz im Stein: Bild aus dem Bogen, je Feld etwas anders gedreht und groß */
function mineOre(px, py, k, x, y) {
  if (k === 'amethyst') amethystBild();
  const im = STIL['o_' + k]; if (!im || !im.ok) return false;
  const h = hash(x * 3 + 1, y * 5 + 2), s = T * (.7 + h * .14), w = s * im.width / Math.max(im.width, im.height), hh = s * im.height / Math.max(im.width, im.height);
  g.save(); g.translate(px + T / 2 + (h - .5) * T * .08, py + T / 2 + (hash(x, y) - .5) * T * .08);
  if (h > .5) g.scale(-1, 1);
  g.drawImage(im, -w / 2, -hh / 2, w, hh); g.restore();
  return true;
}
/* Himmel: gemaltes Bild mit Hügeln am Horizont, gespiegelt aneinandergereiht (keine Naht), zieht langsamer mit (Tiefe).
   Darüber blauer Verlauf und die Wolken aus 6.2. */
function mineSky() {
  const im = STIL.himmel; if (!NEU || !im || !im.ok) return false;
  const hz = SURF * T - cam.y, hs = T * 7, ws = hs * im.width / im.height, y0 = hz - hs + T * .15;
  if (y0 > 0) {
    const sky = g.createLinearGradient(0, hz - SURF * T, 0, y0 + 2);
    sky.addColorStop(0, '#3f93d6'); sky.addColorStop(1, 'rgb(90,172,230)');
    g.fillStyle = sky; g.fillRect(0, 0, vw, y0 + 2);
  }
  const span = ws * 2, off = -(((cam.x * .3) % span) + span) % span;
  for (let i = 0, x = off; x < vw; i++, x += ws) {
    if (i % 2 === 0) g.drawImage(im, x, y0, ws + 1, hs);
    else { g.save(); g.translate(x + ws, 0); g.scale(-1, 1); g.drawImage(im, -1, y0, ws + 1, hs); g.restore(); }
  }
  const wk = [STIL.wolke1, STIL.wolke2, STIL.wolke3].filter(w => w && w.ok);
  for (let i = 0; i < 5 && wk.length; i++) {
    const w = wk[i % wk.length], cw = w.width * T / 110, span2 = W * T * .5 + vw;
    const cx = ((i * 611 + clock * (6 + i) - cam.x * .2) % span2 + span2) % span2 - cw, cy = y0 - (1.2 + (i % 3) * 1.5) * T;
    g.globalAlpha = .9; g.drawImage(w, cx, cy, cw, cw * w.height / w.width); g.globalAlpha = 1;
  }
  return true;
}
/* Hütte mit Förderturm: der Turm steht über den Feldern HUT (dort geht es zurück ins Dorf), die Hütte links daneben */
function mineHut() {
  const im = STIL.foerderturm; if (!NEU || !im || !im.ok) return false;
  const base = SURF * T - cam.y, cx = (HUT.x0 + HUT.x1 + 1) / 2 * T - cam.x, h = T * 3.7, w = h * im.width / im.height;
  const x = cx - w * .7, y = base - h + T * .1;
  g.drawImage(im, x, y, w, h);
  plank(cx, y - T * .35, 'Zum Dorf', T * .3);
  return true;
}
