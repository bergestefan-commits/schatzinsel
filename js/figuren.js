/* Schatzinsel – 6.5 Neue Figuren im Scenario-Stil: Spieler, Händler und vier Bewohner als Standbilder,
   dazu Spitzhacke und Axt als eigene Bilder. Bewegt wird alles im Code: atmen, laufen, Werkzeug schwingen.
   6.13: Laufbilder mit schwingenden Beinen (aus dem Standbild erzeugt, figWalk), Arme als eigene Teile (tools/arme.py), die beim Laufen
   pendeln und das Werkzeug in der Hand halten, und weiche Übergänge zwischen den Bewegungen.
   Bilder in grafik/stil/fig_*.png (aufbereitet mit tools/figuren.py), alle schauen nach rechts.
   Fehlt ein Bild, bleibt der alte Tiny-Swords-Pawn. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach natur.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const FIG = ['fig_spieler', 'fig_haendler', 'fig_bew1', 'fig_bew2', 'fig_bew3', 'fig_bew4', 'fig_hacke', 'fig_axt'];
/* 6.13: jede Figur zusätzlich ohne Arme (_rumpf) und die beiden Arme einzeln (_arm1 nah, _arm2 fern), aus tools/arme.py */
const FIG_TEILE = ['spieler', 'haendler', 'bew1', 'bew2', 'bew3', 'bew4'].flatMap(n => ['_rumpf', '_arm1', '_arm2'].map(t => 'fig_' + n + t));
for (const k of FIG.concat(FIG_TEILE)) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
const figOk = () => NEU && FIG.every(k => STIL[k].ok);
const figTeileOk = () => FIG_TEILE.every(k => STIL[k].ok);
/* Arme je Figur (Bildpixel, aus tools/arme.py): [Schulter x, y, Hand x, y] für den nahen (im Bild links) und den fernen Arm */
const ARME = {"spieler":[[36,90,28,124],[82,91,87,118]],"haendler":[[24,90,14,120],[103,90,108,113]],"bew1":[[20,88,14,118],[72,88,76,115]],"bew2":[[40,90,37,116],[81,91,84,112]],"bew3":[[18,86,12,112],[78,86,82,112]],"bew4":[[30,84,28,110],[74,85,78,106]]};
/* Größe in Spielpixeln (bei sc = 1): die größte Figur (170 px im Bild) wird FIG_H hoch, die anderen im gleichen Maßstab */
const FIG_H = 72, FIG_PX = 170, TOOL_H = .46;
/* Hand vorne (Figur schaut nach rechts), Anteil von Breite und Höhe des Bildes; Griff im Werkzeugbild (Stiel unten links) */
const HAND = [.74, .63], GRIFF = [.16, .82];

/* Bewohner: Bild nach Aussehen (4 Personen), ab look 4 dieselben Personen mit anders gefärbter Kleidung (wie LOOKS) */
const FIGCV = new Map();
const lookOf = look => ((look | 0) % LOOKS.length + LOOKS.length) % LOOKS.length;
function figRecolor(im, look) {
  const key = im.src + '|' + look;
  if (FIGCV.has(key)) return FIGCV.get(key);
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
  } catch (e) { FIGCV.set(key, im); return im; }
  FIGCV.set(key, c); return c;
}
function figBew(look) {
  look = lookOf(look);
  const im = STIL['fig_bew' + (look % 4 + 1)];
  return look < 4 ? im : figRecolor(im, look);
}
/* Ganze Figur mit Teilen: {im, rumpf, arm1, arm2, A} – ohne Teile nur {im} */
const FIGSET = new Map();
function figSet(name, look) {
  const key = name + '|' + look;
  if (FIGSET.has(key)) return FIGSET.get(key);
  const col = im => look >= 4 ? figRecolor(im, look) : im;
  const set = {im: col(STIL['fig_' + name])};
  if (figTeileOk()) Object.assign(set, {rumpf: col(STIL['fig_' + name + '_rumpf']), arm1: col(STIL['fig_' + name + '_arm1']), arm2: col(STIL['fig_' + name + '_arm2']), A: ARME[name]});
  if (set.A || !FIG_TEILE.length) FIGSET.set(key, set);   /* ohne Teile nicht merken: kommen vielleicht noch */
  return set;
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

/* Eine Figur zeichnen. set = figSet(...) (Bild und, wenn da, Rumpf und Arme), Fuß bei (x, y), dir < 0 schaut nach links.
   mode: 'idle' (atmen), 'run' (laufen mit Laufbildern), 'swing' (Werkzeug schwingen), 'hold' (Werkzeug auf der Schulter). ph = Phase 0..1
   who: Objekt der Figur (z.B. VP, P, Weg eines Bewohners), nur für die Übergänge.
   Mit Armen (6.13): der ferne Arm (im Bild rechts) hält das Werkzeug, der nahe greift mit an den Stiel; ohne Werkzeug pendeln beide
   beim Laufen gegen die Beine. Gezeichnet wird in Bildpixeln: ferner Arm, Rumpf, Werkzeug, naher Arm. */
const RAD = Math.PI / 180;
function figDraw(set, x, y, dir, sc, mode, ph, tool, seed = 0, who = null) {
  const im = set.im, parts = !!set.A, body = parts ? set.rumpf : im;
  const W = im.width, H = im.height, h = FIG_H * sc * H / FIG_PX, s = h / H;
  let bob = 0, tilt = 0, sx = 1, sy = 1, ang = 0, src = body, lm = 0, a1 = 0, a2 = 0, s1 = 1, s2 = 1;
  const a = ph * Math.PI * 2;
  if (mode === 'run') {
    const wk = figWalk(body);
    if (wk) {
      /* zwei Schritte pro Bild-Runde: oben beim Durchschwingen, unten beim Aufsetzen */
      src = wk.frames[Math.floor(ph * WALK_N) % WALK_N]; lm = wk.LM;
      bob = Math.abs(Math.cos(a)) * h * .035; tilt = .045 + Math.sin(a * 2) * .012;
      const land = 1 - Math.abs(Math.cos(a)); sy = 1 - land * .025; sx = 1 + land * .02;
      /* Arme gegen die Beine: nah (links) nach vorn, wenn das linke Bein hinten ist */
      a1 = -Math.sin(a) * 28; a2 = Math.sin(a) * 24;
      if (tool) { ang = -70 + Math.sin(a * 2) * 4; a2 = 0; }   /* Werkzeug auf der Schulter, wippt im Schritt mit */
    } else {
      const sn = Math.sin(a);
      bob = Math.abs(sn) * h * .07; tilt = sn * .07 + .05;
      const land = 1 - Math.abs(sn); sy = 1 - land * .05; sx = 1 + land * .04;
      if (tool) ang = 0;
    }
  } else if (mode === 'swing') {
    ang = figSwing(ph);
    tilt = ang > 0 ? ang / 65 * .1 : ang / 110 * .05;  /* beim Zuschlagen nach vorn lehnen, beim Ausholen leicht zurück */
    const hit = ph > .66 && ph < .76 ? 1 : 0; sy = 1 - hit * .04; sx = 1 + hit * .03;
  } else {
    const b = Math.sin(clock * 2.6 + seed * 1.7);
    sy = 1 + b * .018; sx = 1 - b * .012; a1 = b * 2; a2 = -b * 2;
    if (mode === 'hold') { ang = -70; tilt = -.02; }
  }
  /* Übergang von der vorigen Bewegung */
  let old = null, k = 1, from = null;
  if (who && typeof who === 'object') {
    let st = FIGST.get(who);
    const key = mode + (tool || '');
    if (!st) FIGST.set(who, st = {key, t0: -9});
    else if (st.key !== key) { st.key = key; st.t0 = clock; st.from = st.last; }
    k = st.from ? smooth(Math.min(1, Math.max(0, (clock - st.t0) / FIG_BLEND))) : 1;
    if (k < 1) {
      from = st.from; const m = (p, q) => p + (q - p) * k;
      bob = m(from.bob, bob); tilt = m(from.tilt, tilt); sx = m(from.sx, sx); sy = m(from.sy, sy);
      if (tool && from.tool === tool) ang = m(from.ang, ang);
      if (from.src !== src) old = from;
    }
  }
  g.save();
  g.translate(Math.round(x), Math.round(y - bob));
  if (dir < 0) g.scale(-1, 1);
  g.rotate(tilt); g.scale(sx, sy);
  g.imageSmoothingEnabled = true;
  g.scale(s, s); g.translate(-W / 2, -H);   /* ab hier Bildpixel */
  const T = tool ? STIL[tool] : null, th = TOOL_H * FIG_PX, tw = T ? th * T.width / T.height : 0;
  /* Werkzeug sitzt mit dem Griff in Punkt (hx, hy), gedreht um an Grad */
  const drawTool = (tl, an, hx, hy, al) => {
    const t = STIL[tl], w2 = th * t.width / t.height;
    g.save(); g.globalAlpha = al; g.translate(hx, hy); g.rotate(an * RAD); g.drawImage(t, -w2 * GRIFF[0], -th * GRIFF[1], w2, th); g.restore();
  };
  /* mit Armen bleibt das Werkzeug beim Schwingen immer vor dem Kopf (Stefans Wunsch), nur geschultert liegt es hinten */
  const behind = parts ? (mode !== 'swing' && ang < -45) : ang < -45;
  let toolAt = null;
  if (parts) {
    const [n, f] = set.A;
    /* Winkel, um den ein Arm gedreht werden muss, damit seine Hand in Richtung (tx, ty) zeigt */
    const aim = (arm, tx, ty) => { const d = (Math.atan2(ty - arm[1], tx - arm[0]) - Math.atan2(arm[3] - arm[1], arm[2] - arm[0])) / RAD;
      return ((d + 120) % 360 + 360) % 360 - 120; };   /* -120..240: vorn ist negativ, hoch über den Kopf um 180 */
    const handAt = (arm, deg) => { const c = Math.cos(deg * RAD), sn = Math.sin(deg * RAD), dx = arm[2] - arm[0], dy = arm[3] - arm[1];
      return [arm[0] + dx * c - dy * sn, arm[1] + dx * sn + dy * c]; };
    const len = A => Math.hypot(A[2] - A[0], A[3] - A[1]);
    /* Streckung, damit die Hand den Punkt P erreicht (Cartoon-Arme dürfen sich etwas dehnen) */
    const reach = (A, P) => Math.min(1.3, Math.max(.8, Math.hypot(P[0] - A[0], P[1] - A[1]) / len(A)));
    if (tool && mode === 'swing') {
      /* Beim Schwingen halten beide Hände den Stiel unten zusammen. Die Hände wandern auf einem Kreis um die Brust:
         ausgeholt hinten auf Schulterhöhe (nicht vor dem Gesicht), getroffen vorne unten. */
      const be = (50 + (ang - 65) * 220 / 175) * RAD, u = (-45 + ang) * RAD, R = (len(n) + len(f)) / 2 * .95;
      /* Mitte des Kreises: hinten/oben nah an der nahen Schulter (am Kopf vorbei, nicht übers Gesicht),
         vorne an der fernen Schulter, damit die Hände vor dem Körper sind und auch der ferne Arm zu sehen ist */
      const fw = Math.max(0, Math.cos(be)), cx = n[0] + (f[0] - n[0]) * (.2 + .8 * fw), C = [cx, (n[1] + f[1]) / 2];
      const Rb = R * (1 - .4 * Math.max(0, -Math.sin(be))), P = [C[0] + Math.cos(be) * Rb, C[1] + Math.sin(be) * Rb], Q = [P[0] + Math.cos(u) * th * .12, P[1] + Math.sin(u) * th * .12];
      a2 = aim(f, P[0], P[1]); s2 = reach(f, P);
      a1 = aim(n, Q[0], Q[1]); s1 = reach(n, Q);
    } else if (tool) {
      /* Geschultert (stehen und laufen): ferner Arm hält den Stiel an der Schulter, der nahe hängt bzw. pendelt vorn */
      const dirArm = (-45 + ang + 60) * RAD;
      a2 = aim(f, f[0] + Math.cos(dirArm), f[1] + Math.sin(dirArm));
    }
    /* Arme gleiten beim Wechsel; das Werkzeug bleibt dabei in der Hand */
    if (from && k < 1) { const m = (p, q) => p + (q - p) * k; a1 = m(from.a1, a1); a2 = m(from.a2, a2); s1 = m(from.s1 || 1, s1); s2 = m(from.s2 || 1, s2); }
    if (tool) { const [hx, hy] = handAt(f, a2); toolAt = [f[0] + (hx - f[0]) * s2, f[1] + (hy - f[1]) * s2]; }
    /* Arm drehen und entlang seiner Richtung strecken */
    const arm = (img, A, deg, st) => { const r = Math.atan2(A[3] - A[1], A[2] - A[0]);
      g.save(); g.translate(A[0], A[1]); g.rotate(deg * RAD + r); g.scale(st, 1); g.rotate(-r); g.drawImage(img, -A[0], -A[1]); g.restore(); };
    const swap = from && k < 1 && from.tool !== tool;
    if (swap && from.tool && from.toolAt) drawTool(from.tool, from.ang, from.toolAt[0], from.toolAt[1], 1 - k);
    /* Reihenfolge: Werkzeug (wenn hinten), ferner Arm (beim Schwingen erst nach dem Werkzeug), Rumpf, Werkzeug (wenn vorn), naher Arm immer ganz vorn */
    if (tool && behind) drawTool(tool, ang, toolAt[0], toolAt[1], swap ? k : 1);
    /* Beim Schwingen liegt auch der ferne Arm vor dem Körper, sonst verschwindet er hinter dem Rumpf */
    const farFront = tool && mode === 'swing';
    if (!farFront) arm(set.arm2, f, a2, s2);
    g.drawImage(src, -lm, 0);
    if (old) { g.globalAlpha = 1 - k; g.drawImage(old.src, -old.lm, 0); g.globalAlpha = 1; }
    /* Werkzeug vorn: erst der Stiel, dann beide Hände darüber */
    if (tool && !behind) drawTool(tool, ang, toolAt[0], toolAt[1], swap ? k : 1);
    if (farFront) arm(set.arm2, f, a2, s2);
    arm(set.arm1, n, a1, s1);
  } else {
    /* ohne Arm-Teile wie in 6.5: Werkzeug an fester Hand, wandert beim Ausholen zur Schulter */
    const kk = Math.min(1, Math.max(0, -ang / 110));
    if (tool) toolAt = [W * (HAND[0] - kk * .4), H * (HAND[1] - kk * .32)];
    if (tool && behind) drawTool(tool, ang, toolAt[0], toolAt[1], 1);
    g.drawImage(src, -lm, 0);
    if (old) { g.globalAlpha = 1 - k; g.drawImage(old.src, -old.lm, 0); g.globalAlpha = 1; }
    if (tool && !behind) drawTool(tool, ang, toolAt[0], toolAt[1], 1);
  }
  if (who && typeof who === 'object') FIGST.get(who).last = {bob, tilt, sx, sy, ang, tool, src, lm, a1, a2, s1, s2, toolAt};
  g.imageSmoothingEnabled = false;
  g.restore();
}
/* 6.13 Fertig gemalte Bewegungsbögen (Scenario, GPT-Workflow, tools/sprites.py), je Streifen n Bilder.
   w/h Größe eines Bildes, fx/fy Fußpunkt im Bild. Maßstab wie das Figurbild (170 px = FIG_H).
   fig_spieler_figur: ein Bogen für alles (gleiche Größe, Kleidung, Ansicht): 0-3 Stehen (Atmen),
   4-7 Loslaufen (rückwärts = Anhalten), 8-15 Laufzyklus. */
const SPRITES = {fig_spieler_figur: {n: 16, w: 100, h: 176, fx: 53, fy: 175}, fig_spieler_hacke: {n: 8, w: 202, h: 203, fx: 93, fy: 200}};
for (const k in SPRITES) { const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=11'; STIL[k] = im; }
function figFrame(k, i, x, y, dir, sc) {
  const im = STIL[k], m = SPRITES[k];
  if (!im || !im.ok) return false;
  const s = FIG_H * sc / FIG_PX; i = Math.max(0, Math.min(m.n - 1, i | 0));
  g.save(); g.translate(Math.round(x), Math.round(y)); if (dir < 0) g.scale(-1, 1);
  g.imageSmoothingEnabled = true;
  g.drawImage(im, i * m.w, 0, m.w, m.h, -m.fx * s, -m.fy * s, m.w * s, m.h * s);
  g.imageSmoothingEnabled = false; g.restore();
  return true;
}
function figSprite(k, x, y, dir, sc, ph) {
  const m = SPRITES[k];
  return figFrame(k, Math.floor((((ph % 1) + 1) % 1) * m.n), x, y, dir, sc);
}
/* Stehen <-> Laufen mit dem Figurbogen. Zustand je Figur in SPRST:
   idle: nur Bild 0 (die gemalten Atem-Bilder 1-3 wackelten sichtbar); start: 4-7 einmal, dann run: 8-15 im Takt der Schritte; stop: 7-4 rückwärts, dann idle. */
const SPRST = new WeakMap(), FIGUR = 'fig_spieler_figur', IDLE_SEQ = [0], IDLE_T = .22, TRANS_T = 0;   // Übergangsbilder aus: wirkten wie verzögertes Reagieren
function figBodySprite(k, x, y, dir, sc, ph, who) {
  if (!STIL[FIGUR] || !STIL[FIGUR].ok) return false;
  const run = k === 'p_run', key = who && typeof who === 'object' ? who : null;
  let st = key && SPRST.get(key);
  if (key && !st) SPRST.set(key, st = {mode: run ? 'run' : 'idle', t0: clock, off: 0});
  if (!st) return figFrame(FIGUR, run ? 8 + Math.floor(ph * 8) % 8 : IDLE_SEQ[Math.floor(clock / IDLE_T) % IDLE_SEQ.length], x, y, dir, sc);
  if (run && (st.mode === 'idle' || st.mode === 'stop')) { st.mode = 'start'; st.t0 = clock; }
  if (!run && (st.mode === 'run' || st.mode === 'start')) { st.mode = 'stop'; st.t0 = clock; }
  const t = clock - st.t0;
  if (st.mode === 'start' && t >= 4 * TRANS_T) { st.mode = 'run'; st.off = -ph; }
  if (st.mode === 'stop' && t >= 4 * TRANS_T) { st.mode = 'idle'; st.t0 = clock; }
  let i;
  if (st.mode === 'start') i = 4 + Math.floor(t / TRANS_T);
  else if (st.mode === 'stop') i = 7 - Math.floor(t / TRANS_T);
  else if (st.mode === 'run') i = 8 + Math.floor((((ph + st.off) % 1) + 1) % 1 * 8) % 8;
  else i = IDLE_SEQ[Math.floor((clock - st.t0) / IDLE_T) % IDLE_SEQ.length];
  return figFrame(FIGUR, i, x, y, dir, sc);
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
  /* Spieler steht, läuft (ohne Werkzeug) und hackt mit den Scenario-Bildern; Axt, Stehen und Laufen mit Hacke wie bisher */
  if (k === 'p_run' || k === 'p_idle') { if (figBodySprite(k, x, y, dir, sc, ph, who)) return true; }
  if (k === 'p_pick' && figSprite('fig_spieler_hacke', x, y, dir, sc, ph)) return true;
  figDraw(figSet(k === 'trader' ? 'haendler' : 'spieler', 0), x, y, dir, sc, m[0], ph, m[2], k === 'trader' ? 3 : 0, who);
  return true;
}
/* Haken für drawPawnLook (bewohner.js): Bewohner mit Aussehen look */
function figPawnLook(k, f, x, y, dir, sc, look, who) {
  const m = FIG_MODE[k];
  if (!m || !figOk()) return false;
  figShadow(x, y, sc);
  const ph = (((f || 0) / m[1]) % 1 + 1) % 1;
  figDraw(figSet('bew' + (lookOf(look) % 4 + 1), lookOf(look)), x, y, dir, sc, m[0], ph, m[2], look | 0, who);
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
