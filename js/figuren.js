/* Schatzinsel – 6.5 Neue Figuren im Scenario-Stil: Spieler, Händler und vier Bewohner als Standbilder,
   dazu Spitzhacke und Axt als eigene Bilder. Bewegt wird alles im Code: atmen, laufen, Werkzeug schwingen.
   6.13: Laufbilder mit schwingenden Beinen (aus dem Standbild erzeugt, figWalk) und weiche Übergänge zwischen den Bewegungen.
   Bilder in grafik/stil/fig_*.png (aufbereitet mit tools/figuren.py), alle schauen nach rechts.
   Fehlt ein Bild, bleibt der alte Tiny-Swords-Pawn. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach natur.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const FIG = ['fig_spieler', 'fig_haendler', 'fig_bew1', 'fig_bew2', 'fig_bew3', 'fig_bew4', 'fig_hacke', 'fig_axt'];
for (const k of FIG) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
const figOk = () => NEU && FIG.every(k => STIL[k].ok);
/* Größe in Spielpixeln (bei sc = 1): die größte Figur (170 px im Bild) wird FIG_H hoch, die anderen im gleichen Maßstab */
const FIG_H = 72, FIG_PX = 170, TOOL_H = .46;
/* Hand vorne (Figur schaut nach rechts), Anteil von Breite und Höhe des Bildes; Griff im Werkzeugbild (Stiel unten links) */
const HAND = [.74, .63], GRIFF = [.16, .82];

/* Bewohner: Bild nach Aussehen (4 Personen), ab look 4 dieselben Personen mit anders gefärbter Kleidung (wie LOOKS) */
const FIGCV = {};
function figBew(look) {
  look = ((look | 0) % LOOKS.length + LOOKS.length) % LOOKS.length;
  if (FIGCV[look]) return FIGCV[look];
  const im = STIL['fig_bew' + (look % 4 + 1)];
  if (look < 4) return (FIGCV[look] = im);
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
  return (FIGCV[look] = c);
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

/* ---------- 6.13 Laufbilder: aus dem Standbild werden 12 Bilder eines Schritts ----------
   Beine finden: unten im Bild die Lücke zwischen den Beinen suchen (links hinteres, rechts vorderes Bein).
   Für jedes Laufbild werden die Beine zeilenweise verschoben (oben am Körper fest, unten am Fuß am weitesten)
   und das Bein, das nach vorne schwingt, angehoben. Ergebnis: Bilder mit Rand LM links und rechts. */
const WALK_N = 12, WALK = new WeakMap();
function figLegs(im) {
  const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const a = x.getImageData(0, 0, W, H).data, op = (xx, yy) => a[(yy * W + xx) * 4 + 3] > 160;
  let bottom = H - 1;
  while (bottom > H * .6) { let any = false; for (let xx = 0; xx < W && !any; xx++) any = op(xx, bottom); if (any) break; bottom--; }
  /* von unten nach oben: Zeilen mit zwei Teilen (Lücke dazwischen) gehören zu den Beinen */
  let top = -1; const gaps = [];
  for (let yy = bottom - 2; yy > H * .7; yy--) {
    const runs = []; let r = null;
    for (let xx = 0; xx < W; xx++) { if (op(xx, yy)) { if (!r) runs.push(r = [xx, xx]); else r[1] = xx; } else r = null; }
    const big = runs.filter(q => q[1] - q[0] >= W * .06);
    if (big.length >= 2) { top = yy; gaps.push((big[0][1] + big[1][0]) / 2); } else if (top > 0) break;
  }
  let split, yl;
  if (gaps.length) { gaps.sort((p, q) => p - q); split = gaps[gaps.length >> 1]; yl = Math.max(H * .7, top - (bottom - top) * .35); }
  else {   /* keine Lücke gefunden: Mitte der Füße, unteres Zehntel */
    let l = W, rr = 0; for (let yy = bottom - 4; yy <= bottom; yy++) for (let xx = 0; xx < W; xx++) if (op(xx, yy)) { l = Math.min(l, xx); rr = Math.max(rr, xx); }
    split = (l + rr) / 2; yl = bottom - H * .1;
  }
  return {split: Math.round(split), yl: Math.round(yl), bottom};
}
function figWalk(im) {
  let w = WALK.get(im);
  if (w !== undefined) return w;
  try {
    const W = im.width, H = im.height, {split, yl, bottom} = figLegs(im), len = Math.max(4, bottom - yl);
    const A = len * .3, L = len * .22, LM = Math.ceil(A) + 2, frames = [];
    for (let i = 0; i < WALK_N; i++) {
      const p = i / WALK_N * Math.PI * 2, c = document.createElement('canvas'); c.width = W + 2 * LM; c.height = H;
      const x = c.getContext('2d');
      x.drawImage(im, 0, 0, W, yl, LM, 0, W, yl);
      /* hinteres Bein zuerst, vorderes darüber. Vorderes schwingt bei cos > 0 nach vorn und ist dann oben */
      for (const [x0, x1, sg] of [[0, split, -1], [split, W, 1]]) {
        const off = sg * Math.sin(p) * A, lift = Math.max(0, sg * Math.cos(p)) * L;
        for (let yy = yl; yy < H; yy++) {
          const t = Math.min(1, (yy - yl) / len), e = t * t * (3 - 2 * t) * .6 + t * .4;
          x.drawImage(im, x0, yy, x1 - x0, 1, Math.round(LM + x0 + off * e), Math.round(yy - lift * t), x1 - x0, 1);
        }
      }
      frames.push(c);
    }
    w = {frames, LM};
  } catch (e) { w = null; }   /* z.B. Bild nicht lesbar: dann wie bisher nur hüpfen */
  WALK.set(im, w);
  return w;
}

/* ---------- 6.13 weiche Übergänge ----------
   Wechselt eine Figur die Bewegung (stehen, laufen, graben, Werkzeug schultern), gleiten Haltung und Werkzeug
   in FIG_BLEND Sekunden in die neue Lage, und das alte Bild blendet aus. Gemerkt wird pro Figur (who). */
const FIG_BLEND = .18, FIGST = new WeakMap();
const smooth = t => t * t * (3 - 2 * t);

/* Eine Figur zeichnen. im = Bild, Fuß bei (x, y), dir < 0 schaut nach links.
   mode: 'idle' (atmen), 'run' (laufen mit Laufbildern), 'swing' (Werkzeug schwingen), 'hold' (Werkzeug auf der Schulter). ph = Phase 0..1
   who: Objekt der Figur (z.B. VP, P, Weg eines Bewohners), nur für die Übergänge */
function figDraw(im, x, y, dir, sc, mode, ph, tool, seed = 0, who = null) {
  const h = FIG_H * sc * im.height / FIG_PX, w = h * im.width / im.height, s = h / im.height;
  let bob = 0, tilt = 0, sx = 1, sy = 1, ang = 0, src = im, lm = 0;
  if (mode === 'run') {
    const wk = figWalk(im), a = ph * Math.PI * 2;
    if (wk) {
      /* zwei Schritte pro Bild-Runde: oben beim Durchschwingen, unten beim Aufsetzen */
      src = wk.frames[Math.floor(ph * WALK_N) % WALK_N]; lm = wk.LM;
      bob = Math.abs(Math.cos(a)) * h * .035; tilt = .045 + Math.sin(a * 2) * .012;
      const land = 1 - Math.abs(Math.cos(a)); sy = 1 - land * .025; sx = 1 + land * .02;
      if (tool) ang = Math.sin(a) * 8;   /* Werkzeug wippt im Schritt mit */
    } else {
      const sn = Math.sin(a);
      bob = Math.abs(sn) * h * .07; tilt = sn * .07 + .05;
      const land = 1 - Math.abs(sn); sy = 1 - land * .05; sx = 1 + land * .04;
    }
  } else if (mode === 'swing') {
    ang = figSwing(ph);
    tilt = ang > 0 ? ang / 65 * .1 : ang / 110 * .05;  /* beim Zuschlagen nach vorn lehnen, beim Ausholen leicht zurück */
    const hit = ph > .66 && ph < .76 ? 1 : 0; sy = 1 - hit * .04; sx = 1 + hit * .03;
  } else {
    const b = Math.sin(clock * 2.6 + seed * 1.7);
    sy = 1 + b * .018; sx = 1 - b * .012;
    if (mode === 'hold') { ang = -70; tilt = -.02; }
  }
  /* Übergang von der vorigen Bewegung */
  let old = null, k = 1;
  if (who && typeof who === 'object') {
    let st = FIGST.get(who);
    const key = mode + (tool || '');
    if (!st) FIGST.set(who, st = {key, t0: -9});
    else if (st.key !== key) { st.key = key; st.t0 = clock; st.from = st.last; }
    k = st.from ? smooth(Math.min(1, Math.max(0, (clock - st.t0) / FIG_BLEND))) : 1;
    if (k < 1) {
      const f = st.from, m = (a, b) => a + (b - a) * k;
      bob = m(f.bob, bob); tilt = m(f.tilt, tilt); sx = m(f.sx, sx); sy = m(f.sy, sy);
      if (tool && f.tool === tool) ang = m(f.ang, ang);
      if (f.src !== src) old = f;
    }
    st.last = {bob, tilt, sx, sy, ang, tool, src, lm};
  }
  g.save();
  g.translate(Math.round(x), Math.round(y - bob));
  if (dir < 0) g.scale(-1, 1);
  g.rotate(tilt); g.scale(sx, sy);
  g.imageSmoothingEnabled = true;
  /* Werkzeug weit hinten (ausgeholt oder geschultert) liegt hinter der Figur, sonst davor */
  const behind = ang < -45, drawTool = (tl, an, al) => {
    const t = STIL[tl], th = h * TOOL_H, tw = th * t.width / t.height;
    const kk = Math.min(1, Math.max(0, -an / 110));   /* beim Ausholen wandert die Hand nach oben zur Schulter */
    g.save(); g.globalAlpha = al; g.translate(-w / 2 + w * (HAND[0] - kk * .4), -h + h * (HAND[1] - kk * .32)); g.rotate(an * Math.PI / 180);
    g.drawImage(t, -tw * GRIFF[0], -th * GRIFF[1], tw, th); g.restore();
  };
  /* Werkzeug, das beim Wechsel weggesteckt wird, blendet aus; ein neues blendet ein */
  const oldTool = old || k < 1 ? FIGST.get(who).from : null, swap = oldTool && oldTool.tool !== tool;
  if (swap && oldTool.tool && oldTool.ang < -45) drawTool(oldTool.tool, oldTool.ang, 1 - k);
  if (tool && behind) drawTool(tool, ang, swap ? k : 1);
  g.drawImage(src, -w / 2 - lm * s, -h, src.width * s, h);
  if (old) { g.globalAlpha = 1 - k; g.drawImage(old.src, -w / 2 - old.lm * s, -h, old.src.width * s, h); g.globalAlpha = 1; }
  if (swap && oldTool.tool && oldTool.ang >= -45) drawTool(oldTool.tool, oldTool.ang, 1 - k);
  if (tool && !behind) drawTool(tool, ang, swap ? k : 1);
  g.imageSmoothingEnabled = false;
  g.restore();
}
/* Alte Pawn-Namen auf Bewegung und Werkzeug abbilden. f = Bildzähler wie beim alten Pawn (6 Bilder je Schwung oder Schritt) */
const FIG_MODE = {p_idle: ['idle', 8], p_run: ['run', 6], p_idle_pick: ['hold', 8, 'fig_hacke'], p_run_pick: ['run', 6, 'fig_hacke'],
  p_pick: ['swing', 6, 'fig_hacke'], p_axe: ['swing', 6, 'fig_axt'], trader: ['idle', 8]};
function figShadow(x, y, sc) {
  if (SCHATTEN) return;
  g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(x, y - sc * 2, 20 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill();
}
/* Haken für drawPawn (dorf.js): Spieler und Händler */
function figPawn(k, f, x, y, dir, sc, who) {
  const m = FIG_MODE[k];
  if (!m || !figOk()) return false;
  figShadow(x, y, sc);
  const ph = (((f || 0) / m[1]) % 1 + 1) % 1;
  figDraw(STIL[k === 'trader' ? 'fig_haendler' : 'fig_spieler'], x, y, dir, sc, m[0], ph, m[2], k === 'trader' ? 3 : 0, who);
  return true;
}
/* Haken für drawPawnLook (bewohner.js): Bewohner mit Aussehen look */
function figPawnLook(k, f, x, y, dir, sc, look, who) {
  const m = FIG_MODE[k];
  if (!m || !figOk()) return false;
  figShadow(x, y, sc);
  const ph = (((f || 0) / m[1]) % 1 + 1) % 1;
  figDraw(figBew(look), x, y, dir, sc, m[0], ph, m[2], look | 0, who);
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
