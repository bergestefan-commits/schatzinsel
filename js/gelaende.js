/* Schatzinsel – 6.2 Neues Gelände im Scenario-Stil: Wasser, Sandstrand, runde Uferkante mit Schaum, Felsen im Wasser, Wolken.
   Bilder in grafik/stil: wasser.png und sand.png (nahtlose Kacheln), fels1-3.png, wolke1-3.png (freigestellt).
   Fehlt ein Bild, nimmt das Spiel Ersatz (Farbe oder altes Tiny-Swords-Bild). Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach stil.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const GELAENDE = ['wasser', 'sand', 'fels1', 'fels2', 'fels3', 'wolke1', 'wolke2', 'wolke3'];
for (const k of GELAENDE) {
  const im = new Image(); im.onload = () => { im.ok = true; if (k === 'sand') islandCv = null; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
const neuesUfer = () => NEU && stilOk('gras');
const GP = 64;                       /* Pixel pro Kachel im vorbereiteten Insel-Bild */
const G_GRAS = .5, G_SAND = .14;     /* Schwellen im weichen Landfeld: Wiese bis zur Kachelkante, Sand ein Viertel ins Wasser */
let islandCv = null, foamCv = null, islandTiles = null;

/* Weiches Landfeld: Land = 1, Wasser = 0 in der Kachelmitte, dazwischen sanft überblendet, plus etwas Rauschen.
   So werden aus den eckigen Kacheln runde Ufer, und die Wiese endet trotzdem ungefähr an der Kachelkante. */
function landField(rad) {
  const w = VW + 2, h = VH + 2, L = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const wt = rad ? Math.max(0, 1 - Math.hypot(dx, dy) / (rad + 1)) : 1;
      s += wt * (vland(x - 1 + dx, y - 1 + dy) ? 1 : 0); n += wt;
    }
    L[y * w + x] = s / n;
  }
  return (px, py) => {
    const u = px / GP - .5 + 1, v = py / GP - .5 + 1, i = Math.floor(u), j = Math.floor(v);
    let fx = u - i, fy = v - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const at = (a, b) => (a < 0 || b < 0 || a >= w || b >= h) ? 0 : L[b * w + a];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}
/* sanftes Rauschen für eine natürliche Uferlinie */
function wobble(px, py) {
  const u = px / 40, v = py / 40, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (hash(i, j) * (1 - sx) + hash(i + 1, j) * sx) * (1 - sy) + (hash(i, j + 1) * (1 - sx) + hash(i + 1, j + 1) * sx) * sy - .5;
}
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function maskCanvas(W, H, fn) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  for (let py = 0, o = 0; py < H; py++) for (let px = 0; px < W; px++, o += 4) {
    const [r, gg, b, a] = fn(px, py); d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a;
  }
  x.putImageData(im, 0, 0);
  return c;
}
/* Ersatz-Sand, solange sand.png fehlt: warmes Gelb mit feinem Korn */
let sandFallback = null;
function sandTex() {
  if (stilOk('sand')) return STIL.sand;
  if (sandFallback) return sandFallback;
  return (sandFallback = maskCanvas(128, 128, (x, y) => { const n = hash(x, y * 7 + 3) * 22 - 11; return [236 + n, 214 + n, 158 + n * .8, 255]; }));
}

/* Die ganze Insel einmal vorbereiten: heller Flachwasser-Schein, Sand, Wiese mit Kante. Dazu ein Bild nur mit dem Schaum. */
function buildIsland() {
  if (!artReady || !stilOk('gras')) return null;
  const W = VW * GP, H = VH * GP, near = landField(0), wide = landField(2);
  /* Masken in halber Auflösung rechnen (viermal schneller, wichtig fürs iPad) und weich hochskalieren */
  const R = 2, w2 = W / R, h2 = H / R, F = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) F[y * w2 + x] = near(x * R, y * R) + wobble(x * R, y * R) * .09;
  const f = (px, py) => F[clamp(Math.round(py / R), 0, h2 - 1) * w2 + clamp(Math.round(px / R), 0, w2 - 1)];
  const half = fn => { const m = maskCanvas(w2, h2, (x, y) => fn(x * R, y * R)), c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'); cx.imageSmoothingEnabled = true; cx.drawImage(m, 0, 0, W, H); return c; };
  /* Masken: Sand, Wiese, Flachwasser (weit), Schaum */
  const sandM = half((px, py) => [0, 0, 0, 255 * sstep(G_SAND - .02, G_SAND + .02, f(px, py))]);
  const grasM = half((px, py) => [0, 0, 0, 255 * sstep(G_GRAS - .015, G_GRAS + .015, f(px, py))]);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  /* Flachwasser: heller Schein rund um die Insel */
  x.drawImage(half((px, py) => { const v = wide(px, py); return [150, 232, 222, 150 * sstep(.04, .5, v) * (1 - sstep(G_SAND - .03, G_SAND, f(px, py)))]; }), 0, 0);
  /* Sand */
  const sl = document.createElement('canvas'); sl.width = W; sl.height = H;
  const s = sl.getContext('2d'), st = sandTex();
  s.fillStyle = s.createPattern(st, 'repeat');
  if (st !== sandFallback) s.fillStyle.setTransform(new DOMMatrix().scale(GP * 3 / st.width));
  s.fillRect(0, 0, W, H);
  /* nasser Sand am Wasser dunkler, Schatten unter der Wiesenkante */
  s.drawImage(half((px, py) => {
    const v = f(px, py), wet = 1 - sstep(G_SAND, G_SAND + .07, v), lip = sstep(G_GRAS - .09, G_GRAS, f(px, py - 7)) * (1 - sstep(G_GRAS - .01, G_GRAS + .01, v));
    return wet > lip ? [160, 125, 80, 60 * wet] : [90, 80, 30, 55 * lip];
  }), 0, 0);
  s.globalCompositeOperation = 'destination-in'; s.drawImage(sandM, 0, 0);
  x.drawImage(sl, 0, 0);
  /* Wiese mit dem Gras aus 6.1, unten am Ufer eine kleine Grasböschung */
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const q = gl.getContext('2d');
  q.fillStyle = q.createPattern(STIL.gras, 'repeat'); q.fillRect(0, 0, W, H);
  q.drawImage(half((px, py) => {
    const edge = 1 - sstep(G_GRAS, G_GRAS + .1, f(px, py)), bottom = f(px, py + 10) < G_GRAS ? 1 : 0;
    return bottom ? [70, 100, 30, 120 * edge] : [255, 250, 190, 50 * edge];
  }), 0, 0);
  q.globalCompositeOperation = 'destination-in'; q.drawImage(grasM, 0, 0);
  x.drawImage(gl, 0, 0);
  /* Schaum: weißer Saum knapp vor dem Sand, innen kräftig, nach außen weich */
  foamCv = half((px, py) => {
    const v = f(px, py), a = sstep(G_SAND - .1, G_SAND - .02, v) * (1 - sstep(G_SAND - .005, G_SAND + .02, v));
    return [255, 255, 255, 250 * a * (.75 + wobble(px * 3, py * 3) * .5)];
  });
  /* welche Kacheln überhaupt etwas zeigen */
  islandTiles = new Uint8Array(VW * VH);
  for (let ty = 0; ty < VH; ty++) for (let tx = 0; tx < VW; tx++) {
    let m = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (vland(tx + dx, ty + dy)) m = 1;
    islandTiles[ty * VW + tx] = m;
  }
  return (islandCv = c);
}

/* Meer: nahtlose Wasserkachel, die langsam treibt, darüber eine zweite, schwächere in Gegenrichtung zum Glitzern */
let waterPat = null;
function drawWater() {
  const neu = neuesUfer() && stilOk('wasser');
  g.fillStyle = neu ? '#52aeb3' : '#47aba9'; g.fillRect(0, 0, vw, vh);
  if (!neu) return;
  const im = STIL.wasser;
  if (!waterPat) waterPat = g.createPattern(im, 'repeat');
  const sc = TS * 6 / im.width, ox = Math.round(-cam.ix), oy = Math.round(-cam.iy);
  g.save(); g.imageSmoothingEnabled = true;
  waterPat.setTransform(new DOMMatrix().translate(ox + Math.sin(clock * .2) * TS * .3, oy + clock * TS * .05).scale(sc));
  g.globalAlpha = .62; g.fillStyle = waterPat; g.fillRect(0, 0, vw, vh);
  g.globalAlpha = .18;
  waterPat.setTransform(new DOMMatrix().translate(ox - clock * TS * .08, oy + Math.cos(clock * .25) * TS * .3).scale(sc * 1.37));
  g.fillRect(0, 0, vw, vh);
  g.restore();
}
/* Insel und Schaum Kachel für Kachel zeichnen (wie die Wiese in 6.8, damit Safari nichts verzerrt). Gibt false zurück, wenn der alte Stil gilt. */
function drawIsland(x0, x1, y0, y1) {
  if (!neuesUfer()) return false;
  const c = islandCv || buildIsland();
  if (!c) return false;
  const wave = .55 + Math.sin(clock * 1.3) * .35;
  g.save(); g.imageSmoothingEnabled = true;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!islandTiles[y * VW + x]) continue;
    const dx = Math.round(x * TS - cam.ix), dy = Math.round(y * TS - cam.iy);
    g.globalAlpha = wave; g.drawImage(foamCv, x * GP, y * GP, GP, GP, dx, dy, TS, TS);
    g.globalAlpha = 1; g.drawImage(c, x * GP, y * GP, GP, GP, dx, dy, TS, TS);
  }
  g.restore();
  return true;
}
/* Felsen im Wasser: wippen leicht, Wellenring außen herum */
function drawWaterRocks() {
  const imgs = [STIL.fels1, STIL.fels2, STIL.fels3].filter(im => im.ok);
  if (!neuesUfer() || !imgs.length) {
    for (const [x, y] of VWROCK) spr('wrock', Math.floor(clock * 6 + x), x * TS - cam.ix, y * TS - cam.iy, TS, TS);
    return;
  }
  g.save(); g.imageSmoothingEnabled = true;
  VWROCK.forEach(([x, y], i) => {
    const im = imgs[i % imgs.length], cx = x * TS - cam.ix + TS / 2, cy = y * TS - cam.iy + TS * .72;
    const w = TS * (.95 + hash(i, 9) * .35), h = w * im.height / im.width, t = clock * 1.4 + i;
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = TS * .05;
    for (const k of [0, .5]) {
      const p = (t * .25 + k) % 1;
      g.globalAlpha = 1 - p; g.beginPath(); g.ellipse(cx, cy, w * (.5 + p * .3), w * (.16 + p * .1), 0, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
    g.drawImage(im, Math.round(cx - w / 2), Math.round(cy - h + w * .12 + Math.sin(t) * TS * .02), Math.round(w), Math.round(h));
  });
  g.restore();
}
/* Wolke über dem Nebel. Gibt false zurück, wenn noch keine neuen Wolken da sind. */
function drawCloud(big, ox, oy, sc, drift, seed) {
  const imgs = [STIL.wolke1, STIL.wolke2, STIL.wolke3].filter(im => im.ok);
  if (!neuesUfer() || !imgs.length) return false;
  const im = imgs[Math.floor(seed * imgs.length) % imgs.length], w = (big ? 250 : 140) * sc, h = w * im.height / im.width;
  g.save(); g.imageSmoothingEnabled = true;
  g.drawImage(im, ox * TS - cam.ix - w / 2 + drift, oy * TS - cam.iy - h / 2, w, h);
  g.restore();
  return true;
}
