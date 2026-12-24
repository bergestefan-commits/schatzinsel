/* Schatzinsel – 5.6 Steg und Hafen: erster Schritt zum In-See-Stechen. Mit fertiger Burg baut man am Weststrand beim Dorf
   einen Steg und baut ihn später zum Hafen aus. Das Handelsschiff mit den Bestellungen legt dann dort an.
   Werft und Schiff (5.7) und die Fahrt zur zweiten Insel (5.1) kommen später.
   Gespeichert: S.hafen (0 = nichts, 1 = Steg, 2 = Hafen). Bilder: grafik/stil/steg.png und hafen.png (tools/gebaeude.py, Bogen „hafen“).
   Wird als normales Skript geladen (nach gebaeude.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const HAFEN_STUFEN = [
  {n: 'Steg', d: 'Ein Bootsanleger aus Holz. Das Handelsschiff legt dann hier an.', cost: {bretter: 40, stein: 20, taler: 300}},
  {n: 'Hafen', d: 'Ein großer Anleger mit Hafenhaus und Kran. Von hier kann später ein großes Schiff losfahren.', cost: {bretter: 40, stein: 80, ziegel: 40, taler: 1000}}
];
/* Strandfeld, an dem der Steg beginnt. Die Insel ist bei jedem Spiel gleich; davor ist freies Wasser. */
const HAFEN = {x: 5, y: 11};
/* b = Breite in Kacheln. ax, ay = Landende im Bild (Anteil). Die Bilder laufen nach rechts unten und werden gespiegelt, also ins Meer nach links unten. */
const HAFEN_BILD = [{k: 'steg', b: 2.7, ax: .15, ay: .14}, {k: 'hafen', b: 4, ax: .08, ay: .53}];
for (const s of HAFEN_BILD) { const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + s.k + '.png?v=1'; STIL[s.k] = im; }
STAGEXTRA[5].push('Am Strand: ein Steg, später ein Hafen');

const hafenStufe = () => S.hafen || 0;
/* Rechteck des Bildes auf dem Bildschirm */
function hafenBox(stufe) {
  const s = HAFEN_BILD[stufe - 1], im = STIL[s.k], w = s.b * TS, h = w * (im.ok ? im.height / im.width : .7);
  const lx = (HAFEN.x + .7) * TS - cam.ix, ly = (HAFEN.y + .75) * TS - cam.iy;
  return {im, x: lx - w * (1 - s.ax), y: ly - h * s.ay, w, h};
}
/* f = wie viel schon gebaut ist (0..1), von unten nach oben */
function hafenBild(stufe, f = 1) {
  const b = hafenBox(stufe), sm = g.imageSmoothingEnabled;
  g.save(); g.imageSmoothingEnabled = true;
  if (f < 1) { g.beginPath(); g.rect(b.x - 4, b.y + b.h * (1 - f), b.w + 8, b.h * f + 2); g.clip(); }
  if (b.im.ok) { g.translate(b.x + b.w, b.y); g.scale(-1, 1); g.drawImage(b.im, 0, 0, b.w, b.h); }
  else { g.fillStyle = '#9b6a3c'; g.fillRect(b.x + b.w * .2, b.y + b.h * .3, b.w * .6, b.h * .4); }
  g.restore(); g.imageSmoothingEnabled = sm;
}
/* Freier Stegplatz mit Schild, sobald die Burg steht */
const hafenPlatz = () => !hafenStufe() && castleDone();
/* Eintrag für die Zeichenliste im Dorf */
const hafenItems = () => hafenStufe() || hafenPlatz() ? [{hafen: true, d: HAFEN.y + .9}] : [];
function drawHafen(sc) {
  const a = VP.act && VP.act.hafen ? VP.act : null, n = hafenStufe();
  if (a) {
    if (n > 1) hafenBild(n - 1);
    return hafenBild(n, clamp(a.t / a.dur, 0, 1));
  }
  if (n) return hafenBild(n);
  const cx = (HAFEN.x + .5) * TS - cam.ix, cy = (HAFEN.y + .9) * TS - cam.iy, o = {x: HAFEN.x, y: HAFEN.y, w: 1};
  if (!gebPlot(o, cx, cy, sc)) drawPlot(o, cx, cy, sc);
  plank(cx, cy - TS * 1.2, 'Stegplatz', TS * .24);
}
/* Hier macht das Handelsschiff fest (Fußpunkt in Dorf-Feldern) */
const hafenLiegeplatz = () => hafenStufe() > 1 ? [3.6, HAFEN.y + 4.2] : [4.6, HAFEN.y + 3.9];

/* Figur läuft zum Strand und öffnet dort das Fenster */
function hafenHin() {
  const p = vpath(vbfs(), HAFEN.x, HAFEN.y);
  if (!p) return toast('Da kommst du nicht hin.');
  VP.path = p; VP.pending = {type: 'hafen', o: {x: HAFEN.x, y: HAFEN.y, w: 1}}; cam.follow = true;
}
function hafenTap(sx, sy) {
  if (buildMode || !(hafenStufe() || hafenPlatz())) return false;
  const n = hafenStufe(), cx = (HAFEN.x + .5) * TS - cam.ix, cy = (HAFEN.y + .9) * TS - cam.iy;
  const b = n ? hafenBox(n) : {x: cx - TS * .7, y: cy - TS * 1.5, w: TS * 1.4, h: TS * 1.7};
  if (sx < b.x || sx > b.x + b.w || sy < b.y || sy > b.y + b.h) return false;
  hafenHin();
  return true;
}

/* ---------- Fenster und Bauen ---------- */
function openHafen() {
  if (!castleDone()) return;
  const n = hafenStufe();
  const rows = HAFEN_STUFEN.map((p, i) => {
    const done = i < n, next = i === n, ok = next && canPay(p.cost);
    return `<div class="task"><span class="dot ${done ? 'ok' : ''}">${done ? '✓' : i + 1}</span><img src="grafik/stil/${HAFEN_BILD[i].k}.png?v=1" alt="" style="width:72px;height:52px;object-fit:contain;transform:scaleX(-1)">
      <span style="flex:1">${p.n}<small>${done ? 'Fertig!' : p.d}</small>${next ? `<small>${costHtml(p.cost)}</small>` : ''}</span>${next ? `<button class="btn small" data-act="hafenbau" ${ok ? '' : 'disabled'}>${i ? 'Ausbauen' : 'Bauen'}</button>` : ''}</div>`;
  }).join('');
  openPanel(`<h2>${n > 1 ? 'Dein Hafen' : n ? 'Dein Steg' : 'Stegplatz'}</h2>
    <p>${n > 1 ? 'Dein Hafen ist fertig. Bald kann hier eine Werft Schiffe bauen.' : n ? 'Hier legt das Handelsschiff an. Baue den Steg zum Hafen aus!' : 'Hier baust du deinen Steg. So beginnt die Fahrt auf das große Meer.'}</p>
    <p>Du hast: <b>${S.bretter || 0} Bretter</b>, <b>${S.stone} Stein</b>, <b>${S.brick} Ziegel</b>, <b>${S.money} Taler</b>.</p>${rows}`);
}
/* Zeile im Baumenü: vorher gesperrt, danach führt sie zum Strand */
function hafenZeile() {
  const n = hafenStufe(), p = HAFEN_STUFEN[n];
  if (!p) return '';
  const offen = castleDone();
  return `<div class="row"${offen && canPay(p.cost) ? '' : ' style="opacity:.55"'}><img src="grafik/stil/${HAFEN_BILD[n].k}.png?v=1" width="56" alt="" style="flex:none;transform:scaleX(-1)"><span class="nm">${p.n}<small>${p.d}</small><small>${offen ? costHtml(p.cost) : '<b>Erst mit fertiger Burg</b>'}</small></span><button class="btn small" data-act="hafenhin" ${offen ? '' : 'disabled'}>Ansehen</button></div>`;
}
/* S.hafen wird gleich beim Bezahlen gesetzt (wie bei Häusern), damit nichts verloren geht, wenn die Zeit mitten im Bau endet */
function hafenBauen() {
  const n = hafenStufe(), p = HAFEN_STUFEN[n];
  if (!p || !castleDone() || !canPay(p.cost) || VP.act) return;
  pay(p.cost); S.hafen = n + 1; S.stats.built++; dirty = true; $('#panel').hidden = true;
  if (buildMode) setBuildMode(false);
  VP.dir = -1;
  VP.act = {type: 'build', hafen: true, o: {x: HAFEN.x, y: HAFEN.y, w: 1}, b: p, t: 0, dur: BUILD_TIME * 2, dust: 0};
  hud();
}
function finishHafen(a) {
  revealAt(HAFEN.x - 2, HAFEN.y + 3, 4); fogVer++; countFog(); fogCheckDone(); fogSave();   /* Nebel über dem neuen Anleger weg */
  const cx = (HAFEN.x + .5) * TS - cam.ix, cy = (HAFEN.y + 1) * TS - cam.iy;
  ipop(cx, cy - TS * 2, 'Fertig!', '#ffcc33'); confetti();
  if (shipOn()) SHIP.t = 0;
  toast(a.b.n === 'Hafen' ? 'Dein Hafen ist fertig!' : 'Dein Steg ist fertig! Hier legt jetzt das Handelsschiff an.');
  checkTasks(); hud();
}
function hafenAct(a) {
  if (a === 'hafenbau') hafenBauen();
  else if (a === 'hafenhin') { $('#panel').hidden = true; if (!VP.act) { if (inMine()) return true; hafenHin(); } }
  else return false;
  return true;
}
