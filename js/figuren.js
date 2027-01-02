/* Schatzinsel – 6.5 Neue Figuren im Scenario-Stil: Spieler, Händler und vier Bewohner als Standbilder,
   dazu Spitzhacke und Axt als eigene Bilder. Bewegt wird alles im Code: atmen, hüpfend laufen, Werkzeug schwingen.
   Bilder in grafik/stil/fig_*.png (aufbereitet mit tools/figuren.py), alle schauen nach rechts.
   Fehlt ein Bild, bleibt der alte Tiny-Swords-Pawn. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach natur.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const FIG = ['fig_spieler', 'fig_haendler', 'fig_bew1', 'fig_bew2', 'fig_bew3', 'fig_bew4', 'fig_hacke', 'fig_axt'];
for (const k of FIG) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
/* Weihnachten 2026: der Spieler sieht bis Ende des Jahres wie ein Weihnachtsmann aus, ab 1.1.2027 von selbst wieder normal.
   Fehlt das Bild, bleibt die normale Figur. */
const XMAS = new Date() < new Date(2027, 0, 1);
if (XMAS) { const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/fig_weihnachtsmann.png?v=1'; STIL.fig_weihnachtsmann = im; }
const figSpieler = () => XMAS && STIL.fig_weihnachtsmann.ok ? STIL.fig_weihnachtsmann : STIL.fig_spieler;
/* 6.14 Sense für den Bauern (tools/sense.py). Nicht in FIG: fehlt das Bild, arbeitet er wie bisher mit der Hacke. */
{ const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/fig_sense.png?v=1'; STIL.fig_sense = im; }
const SENSE_B = .8, SENSE_GRIFF = [.11, .9];   /* Breite im Verhältnis zur Figurhöhe; Griffpunkt unten am Stiel */
const figOk = () => NEU && FIG.every(k => STIL[k].ok);
/* Größe in Spielpixeln (bei sc = 1): die größte Figur (170 px im Bild) wird FIG_H hoch, die anderen im gleichen Maßstab */
const FIG_H = 72, FIG_PX = 170, TOOL_H = .46;
/* Hand vorne (Figur schaut nach rechts), Anteil von Breite und Höhe des Bildes; Griff im Werkzeugbild (Stiel unten links) */
const HAND = [.74, .63], GRIFF = [.16, .82];

/* Bewohner: Bild nach Aussehen (4 Personen), ab look 4 dieselben Personen mit anders gefärbter Kleidung (wie LOOKS) */
const FIGCV = {};
function figBew(look, teil = '') {
  look = ((look | 0) % LOOKS.length + LOOKS.length) % LOOKS.length;
  const cv = look + teil;
  if (FIGCV[cv]) return FIGCV[cv];
  const im = STIL['fig_bew' + (look % 4 + 1) + teil];
  if (!im || !im.ok) return im;
  if (look < 4) return (FIGCV[cv] = im);
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  try {
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, shift = LOOKS[look];
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
      if (dd < .08 || mx !== b) continue;
      const s = dd / (1 - Math.abs(2 * l - 1)); if (s < .15) continue;
      let h = 60 * ((r - gg) / dd + 4); if (h < 190 || h > 250) continue;
      h = (h + shift + 360) % 360;
      const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
      const [a1, a2, a3] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
      p[i] = (a1 + m) * 255; p[i + 1] = (a2 + m) * 255; p[i + 2] = (a3 + m) * 255;
    }
    x.putImageData(d, 0, 0);
  } catch (e) { return im; }
  c.ok = true;
  return (FIGCV[cv] = c);
}

/* Schwung eines Werkzeugs über eine Phase 0..1: langsam ausholen, schnell zuschlagen, kurz halten, zurück.
   Winkel in Grad, 0 = wie im Bild (Kopf schräg nach oben vorne), negativ = nach hinten oben. */
function figSwing(p) {
  const e = t => t * t * (3 - 2 * t);
  if (p < .55) return 15 - 125 * e(p / .55);          /* ausholen bis -110° */
  if (p < .7) return -110 + 175 * ((p - .55) / .15) ** 2;   /* zuschlagen bis +65°, immer schneller */
  if (p < .82) return 65;                              /* Treffer */
  return 65 - 50 * e((p - .82) / .18);                 /* zurück */
}

/* Eine Figur zeichnen. im = Bild, Fuß bei (x, y), dir < 0 schaut nach links.
   mode: 'idle' (atmen), 'run' (hüpfen), 'swing' (Werkzeug schwingen), 'mow' (mähen), 'hold' (Werkzeug auf der Schulter). ph = Phase 0..1 */
function figDraw(im, x, y, dir, sc, mode, ph, tool, seed = 0) {
  const h = FIG_H * sc * im.height / FIG_PX, w = h * im.width / im.height;
  let bob = 0, tilt = 0, sx = 1, sy = 1, ang = 0;
  if (mode === 'run') {
    const s = Math.sin(ph * Math.PI * 2);
    bob = Math.abs(s) * h * .07; tilt = s * .07 + .05;
    const land = 1 - Math.abs(s); sy = 1 - land * .05; sx = 1 + land * .04;
  } else if (mode === 'swing') {
    ang = figSwing(ph);
    tilt = ang > 0 ? ang / 65 * .1 : ang / 110 * .05;  /* beim Zuschlagen nach vorn lehnen, beim Ausholen leicht zurück */
    const hit = ph > .66 && ph < .76 ? 1 : 0; sy = 1 - hit * .04; sx = 1 + hit * .03;
  } else if (mode === 'mow') {
    const e = t => t * t * (3 - 2 * t);
    const zug = ph < .6 ? 1 - e(ph / .6) : e((ph - .6) / .4);  /* 0 = weit vorne (ausgeholt), 1 = durchgezogen */
    /* erst langsam nach vorne führen (ph 0..0,6), dann kräftig durchziehen */
    ang = 56 + 30 * zug;
    tilt = .11 - .07 * zug; sy = 1 - .02 * zug;
  } else {
    const b = Math.sin(clock * 2.6 + seed * 1.7);
    sy = 1 + b * .018; sx = 1 - b * .012;
    if (mode === 'hold') { ang = -70; tilt = -.02; }
  }
  g.save();
  g.translate(Math.round(x), Math.round(y - bob));
  if (dir < 0) g.scale(-1, 1);
  g.rotate(tilt); g.scale(sx, sy);
  g.imageSmoothingEnabled = true;
  /* Werkzeug weit hinten (ausgeholt oder geschultert) liegt hinter der Figur, sonst davor */
  const behind = ang < -45, drawTool = () => {
    const t = STIL[tool], th = h * TOOL_H, tw = th * t.width / t.height;
    const k = Math.min(1, Math.max(0, -ang / 110));   /* beim Ausholen wandert die Hand nach oben zur Schulter */
    g.save(); g.translate(-w / 2 + w * (HAND[0] - k * .4), -h + h * (HAND[1] - k * .32)); g.rotate(ang * Math.PI / 180);
    g.drawImage(t, -tw * GRIFF[0], -th * GRIFF[1], tw, th); g.restore();
  };
  /* Sense: beide Fäuste tief vor dem Bauch, das Blatt streicht knapp über den Boden */
  const drawSense = () => {
    const t = STIL.fig_sense, tw = h * SENSE_B, th = tw * t.height / t.width;
    const zug = (ang - 56) / 30;
    g.save(); g.translate(w * (.34 - .22 * zug), -h * .43); g.rotate(ang * Math.PI / 180);
    g.drawImage(t, -tw * SENSE_GRIFF[0], -th * SENSE_GRIFF[1], tw, th); g.restore();
  };
  if (tool && behind) drawTool();
  g.drawImage(im, -w / 2, -h, w, h);
  if (tool === 'fig_sense') drawSense(); else if (tool && !behind) drawTool();
  g.imageSmoothingEnabled = false;
  g.restore();
}
/* 6.13 Fertig gemalte Bewegungsbögen (Scenario, tools/sprites.py), je Streifen n Bilder. w/h Größe eines Bildes,
   fx/fy Fußpunkt im Bild. Maßstab wie das Figurbild (170 px = FIG_H).
   fig_spieler_figur: Bild 0 Stehen, Bilder 8-15 Laufzyklus (aus einem Video, Stehbild als Startbild). */
const SPRITES = {fig_spieler_figur: {n: 16, w: 100, h: 176, fx: 53, fy: 175}, fig_spieler_hacke: {n: 8, w: 155, h: 199, fx: 68, fy: 198}, fig_spieler_axt: {n: 8, w: 222, h: 213, fx: 113, fy: 212}, fig_spieler_faellen: {n: 8, w: 271, h: 212, fx: 126, fy: 211}, fig_haendler_winken: {n: 15, w: 146, h: 172, fx: 61, fy: 171}, fig_spieler_hammer: {n: 8, w: 209, h: 209, fx: 93, fy: 208}, fig_bew1_lauf: {n: 9, w: 100, h: 166, fx: 49, fy: 165}, fig_bew2_lauf: {n: 9, w: 103, h: 167, fx: 58, fy: 166}, fig_bew3_lauf: {n: 9, w: 109, h: 160, fx: 55, fy: 159}, fig_bew4_lauf: {n: 9, w: 101, h: 158, fx: 52, fy: 157}};
for (const k in SPRITES) { const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=17'; STIL[k] = im; }
function figFrame(k, i, x, y, dir, sc, im = STIL[k]) {
  const m = SPRITES[k];
  if (!im || !im.ok) return false;
  const s = FIG_H * sc / FIG_PX;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (dir < 0) g.scale(-1, 1);
  g.imageSmoothingEnabled = true;
  g.drawImage(im, i * m.w, 0, m.w, m.h, -m.fx * s, -m.fy * s, m.w * s, m.h * s);
  g.imageSmoothingEnabled = false; g.restore();
  return true;
}
/* 6.20.5 Händler: steht und atmet (Bild 0), alle 9 Sekunden winkt er einmal (Bilder 1-14, 8 je Sekunde) */
function figHaendler(x, y, dir, sc) {
  const i = Math.floor(clock % 9 * 8), b = Math.sin(clock * 2.6 + 5.1);
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(1 - b * .012, 1 + b * .018);
  const ok = figFrame('fig_haendler_winken', i < SPRITES.fig_haendler_winken.n ? i : 0, 0, 0, dir, sc);
  g.restore();
  return ok;
}
/* 6.20.3 Bewohner: Laufstreifen (tools/laufstreifen.py). Bild 0 = Stehen (atmet), Bilder 1-8 = Doppelschritt. look ab 4 umgefärbt */
function figBewohner(k, ph, x, y, dir, sc, look) {
  const im = figBew(look, '_lauf'), n = 'fig_bew' + ((look | 0) % 4 + 1) + '_lauf';
  if (k === 'p_run') return figFrame(n, 1 + Math.floor(ph * 8) % 8, x, y, dir, sc, im);
  const b = Math.sin(clock * 2.6 + (look | 0) * 1.7);
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(1 - b * .012, 1 + b * .018);
  const ok = figFrame(n, 0, 0, 0, dir, sc, im);
  g.restore();
  return ok;
}
/* Alte Pawn-Namen auf Bewegung und Werkzeug abbilden. f = Bildzähler wie beim alten Pawn (6 Bilder je Schwung oder Schritt) */
const FIG_MODE = {p_idle: ['idle', 8], p_run: ['run', 6], p_idle_pick: ['hold', 8, 'fig_hacke'], p_run_pick: ['run', 6, 'fig_hacke'],
  p_pick: ['swing', 6, 'fig_hacke'], p_axe: ['swing', 6, 'fig_axt'], p_chop: ['swing', 6, 'fig_axt'], p_hammer: ['swing', 6, 'fig_axt'], p_sense: ['mow', 6, 'fig_sense'], trader: ['idle', 8]};
function figShadow(x, y, sc) {
  if (SCHATTEN) return;
  g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(x, y - sc * 2, 20 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill();
}
/* Haken für drawPawn (dorf.js): Spieler und Händler */
function figPawn(k, f, x, y, dir, sc) {
  const m = FIG_MODE[k];
  if (!m || !figOk()) return false;
  figShadow(x, y, sc);
  const ph = (((f || 0) / m[1]) % 1 + 1) % 1;
  /* 6.13: Spieler steht, läuft (ohne Werkzeug) und hackt mit den gemalten Bewegungsbögen; alles andere wie bisher */
  if (k === 'p_idle' && figFrame('fig_spieler_figur', 0, x, y, dir, sc)) return true;
  if (k === 'p_run' && figFrame('fig_spieler_figur', 8 + Math.floor(ph * 8) % 8, x, y, dir, sc)) return true;
  if (k === 'p_pick' && figFrame('fig_spieler_hacke', Math.floor(ph * 8) % 8, x, y, dir, sc)) return true;
  if (k === 'p_axe' && figFrame('fig_spieler_axt', Math.floor(ph * 8) % 8, x, y, dir, sc)) return true;
  if (k === 'p_hammer' && figFrame('fig_spieler_hammer', Math.floor(ph * 8) % 8, x, y, dir, sc)) return true;   /* 6.24 */
  if (k === 'p_chop' && figFrame('fig_spieler_faellen', Math.floor(ph * 8) % 8, x, y, dir, sc)) return true;
  if (k === 'trader' && figHaendler(x, y, dir, sc)) return true;
  figDraw(k === 'trader' ? STIL.fig_haendler : figSpieler(), x, y, dir, sc, m[0], ph, m[2], k === 'trader' ? 3 : 0);
  return true;
}
/* Haken für drawPawnLook (bewohner.js): Bewohner mit Aussehen look */
function figPawnLook(k, f, x, y, dir, sc, look) {
  const m = FIG_MODE[k];
  if (!m || !figOk()) return false;
  figShadow(x, y, sc);
  const ph = (((f || 0) / m[1]) % 1 + 1) % 1;
  if ((k === 'p_run' || k === 'p_idle') && figBewohner(k, ph, x, y, dir, sc, look)) return true;
  figDraw(figBew(look), x, y, dir, sc, m[0], ph, m[2], look | 0);
  return true;
}
/* Haken für folkImg (bewohner.js): Kopf und Schultern als kleines Bild für Tafeln */
const figUrls = {};
function figFolkImg(look, w) {
  if (!figOk()) return null;
  if (!figUrls[look]) {
    const im = figBew(look), s = im.width, c = document.createElement('canvas'); c.width = 80; c.height = 80;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true;
    x.drawImage(im, 0, 0, s, s, 0, 0, 80, 80);
    figUrls[look] = c.toDataURL();
  }
  return `<img src="${figUrls[look]}" width="${w}" alt="" style="flex:none">`;
}
