/* Schatzinsel – 6.9 Schatten und Bodenübergänge im Dorf, damit Häuser und Dinge nicht aufgeklebt wirken.
   Licht kommt für alles von links oben. Jedes Ding bekommt
   1) einen weichen Kontaktschatten am Fuß und 2) einen Schlagschatten: sein Umriss, flach gedrückt und nach rechts gekippt.
   Gebäude bekommen dazu 3) einen Fleck aus Erde und plattem Gras darunter, 4) Grasbüschel vor der Unterkante
   und 5) einen leichten grünen Schimmer unten an der Wand (Licht, das die Wiese zurückwirft).
   Schatten sind warm (dunkles Olivgrün) statt blaugrau. Alle Schlagschatten kommen erst auf eine eigene Ebene und
   werden dann zusammen auf die Wiese gelegt: so werden Überlappungen nicht doppelt dunkel und nichts liegt auf den Dächern.
   Zum Vergleich mit vorher: Adresse mit ?schatten=aus aufrufen. */
const SCHATTEN = !/[?&]schatten=aus/.test(location.search);
const SH_RGB = '34,42,14', SH_ALPHA = .3, SH_TILT = .65, SH_FLAT = .42;

/* ---------- Schattenebene ---------- */
let shCv = null, shx = null;
function shStart() {
  if (!shCv) { shCv = document.createElement('canvas'); shx = shCv.getContext('2d'); }
  if (shCv.width !== cv.width || shCv.height !== cv.height) { shCv.width = cv.width; shCv.height = cv.height; }
  shx.setTransform(1, 0, 0, 1, 0, 0); shx.clearRect(0, 0, shCv.width, shCv.height); shx.setTransform(dpr, 0, 0, dpr, 0, 0);
  shx.imageSmoothingEnabled = false;
}
function shEnd() {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = SH_ALPHA; g.drawImage(shCv, 0, 0); g.restore();
}
/* Umriss eines Bildes in Schattenfarbe; nach oben (weiter weg vom Fuß) etwas heller */
const SIL = {};
function silhouette(key, img, sx, sy, sw, sh) {
  if (SIL[key]) return SIL[key];
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const x = c.getContext('2d'); x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const gr = x.createLinearGradient(0, 0, 0, sh);
  gr.addColorStop(0, `rgba(${SH_RGB},.55)`); gr.addColorStop(.6, `rgba(${SH_RGB},.9)`); gr.addColorStop(1, `rgb(${SH_RGB})`);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = gr; x.fillRect(0, 0, sw, sh);
  return (SIL[key] = c);
}
/* Schlagschatten: Bild (dx, dy, dw, dh) steht mit dem Fuß auf Höhe fy; der Schatten kippt um diese Linie */
function shTilt(fy) { shx.save(); shx.translate(0, fy); shx.transform(1, 0, -SH_TILT, SH_FLAT, 0, 0); }
function castSil(sil, dx, dy, dw, dh, fy, flip) {
  shTilt(fy);
  if (flip) { shx.translate(dx + dw, 0); shx.scale(-1, 1); shx.drawImage(sil, 0, dy - fy, dw, dh); }
  else shx.drawImage(sil, dx, dy - fy, dw, dh);
  shx.restore();
}
function castSpr(k, f, dx, dy, dw, dh, fy, flip) {
  if (!artReady) return;
  const a = ATLAS[k], sx = a[0] + (f % a[4]) * a[2];
  castSil(silhouette(k + ':' + f, ART, sx, a[1], a[2], a[3]), dx, dy, dw, dh, fy, flip);
}
/* Schlagschatten für selbst gezeichnete Dinge: Vieleck, Punkte als [x, Höhe über dem Fuß] */
function castPoly(fy, pts) {
  shTilt(fy); shx.fillStyle = `rgb(${SH_RGB})`; shx.beginPath();
  pts.forEach(([x, h], i) => i ? shx.lineTo(x, -h) : shx.moveTo(x, -h)); shx.closePath(); shx.fill(); shx.restore();
}
/* Kontaktschatten: weiches, dunkles Oval direkt am Fuß (direkt auf die Wiese, dunkler als der Schlagschatten) */
function contact(cx, cy, rx, ry, a) {
  g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(${SH_RGB},${a})`); gr.addColorStop(.5, `rgba(${SH_RGB},${(a * .7).toFixed(3)})`); gr.addColorStop(1, `rgba(${SH_RGB},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
}

/* ---------- Erdfleck unter Gebäuden ---------- */
function blob(x, cx, cy, rx, ry, rgb, a) {
  x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
  const gr = x.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(.6, `rgba(${rgb},${(a * .75).toFixed(3)})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = gr; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
}
const PATCH = {};
function patchCanvas(v) {
  if (PATCH[v]) return PATCH[v];
  const W = 200, H = 70, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = rng(v * 7919 + 11);
  blob(x, 100, 36, 98, 32, '196,186,104', .38);              /* plattgetretenes, helleres Gras außen */
  for (let i = 0; i < 9; i++) blob(x, 100 + (r() - .5) * 110, 37 + (r() - .5) * 14, 24 + r() * 28, 9 + r() * 6, '132,98,54', .4 + r() * .2);
  for (let i = 0; i < 16; i++) {                               /* Steinchen und Erdkrümel */
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    x.fillStyle = r() < .55 ? '#d8ccaa' : '#6b5134';
    x.fillRect(Math.round(100 + Math.cos(a) * d * 80), Math.round(36 + Math.sin(a) * d * 24), r() < .4 ? 3 : 2, 2);
  }
  return (PATCH[v] = c);
}
function patch(cx, cy, hw, v) { const h = hw * .36; g.drawImage(patchCanvas(v % 3), cx - hw, cy - h * .42, hw * 2, h); }

/* ---------- Grasbüschel vor der Unterkante ---------- */
const TUFT = [];
const GRASS_COLS = ['#5c802e', '#799d3f', '#97b44a', '#aabd4c', '#c4d060'];
function tuftCanvas(v) {
  if (TUFT[v]) return TUFT[v];
  const c = document.createElement('canvas'); c.width = 16; c.height = 12;
  const x = c.getContext('2d'), r = rng(v * 131 + 5), n = 4 + (v % 3);
  for (let i = 0; i < n; i++) {
    const bx = 3 + i * (10 / n) + r() * 2, h = 5 + r() * 6, lean = (bx - 8) * .35 + (r() - .5) * 2;
    for (let t = 0; t < h; t++) { x.fillStyle = GRASS_COLS[Math.min(4, Math.floor(t / h * 5))]; x.fillRect(Math.round(bx + lean * t / h), 11 - t, 1, 1); }
  }
  return (TUFT[v] = c);
}
function tuft(x, y, sc, v) { const s = 2 * sc; g.drawImage(tuftCanvas(v % 6), Math.round(x - 8 * s), Math.round(y - 11 * s), Math.round(16 * s), Math.round(12 * s)); }
/* n Büschel über die Breite 2*hw verteilt, Mitte (Tür) frei lassen */
function tufts(cx, cy, hw, n, sc, seed, door) {
  for (let i = 0; i < n; i++) {
    let f = -1 + 2 * (i + .5 + (hash(seed, i) - .5) * .5) / n;
    if (door && Math.abs(f) < .3) f = f < 0 ? -.35 : .35;
    tuft(cx + f * hw, cy + hash(i, seed) * 4 * sc, sc * (.85 + hash(seed + 1, i) * .3), Math.floor(hash(i + 7, seed) * 6));
  }
}

/* ---------- Gebäude als Bild in festem Rahmen (für Umriss und grünen Schimmer unten) ---------- */
/* Rahmen 192 x 240, Fuß bei (96, 216), doppelte Auflösung. Ein Gebäude steht sonst im Rahmen 128 x 192 mit Fuß bei (64, 172). */
const FR_K = 2, FR_W = 192, FR_H = 240, FR_X = 96, FR_Y = 216;
const liveDraw = b => b.draw && !(b.neu && stilOk(b.neu)) && (b.draw === drawField || b.draw === drawWell);  /* bewegt sich, nicht zwischenspeichern */
const flatB = b => b.draw === drawField;
const FRAMES = new Map();
function bFrame(b) {
  if (FRAMES.has(b)) return FRAMES.get(b);
  if (!artReady || (b.neu && NEU && !STIL[b.neu].ok)) return null;
  const c = document.createElement('canvas'); c.width = FR_W * FR_K; c.height = FR_H * FR_K;
  const x = c.getContext('2d'), fx = FR_X * FR_K, fy = FR_Y * FR_K;
  x.imageSmoothingEnabled = false;
  const dx = fx - 64 * FR_K, dy = fy - 172 * FR_K, dw = 128 * FR_K, dh = 192 * FR_K;
  if (b.neu && stilOk(b.neu)) { x.imageSmoothingEnabled = true; stilHouse(x, dx, dy, dw, dh, b.neu); }
  else if (b.draw) b.draw(x, fx, fy, FR_K);
  else x.drawImage(b.tint ? sprCanvas(b.spr, b.tint) : sprCanvas(b.spr), dx, dy, dw, dh);
  const sil = silhouette('b:' + b.n, c, 0, 0, c.width, c.height);
  const foot = b.neu && stilOk(b.neu) ? footLine(x, c) : null;
  if (foot) gebShimmer(x, foot);                                /* 6.4: Iso-Gebäude, Schimmer und Übergang entlang der Fußlinie */
  else if (!liveDraw(b)) {                                      /* grüner Schimmer an den untersten Pixeln */
    const gr = x.createLinearGradient(0, fy - 30 * FR_K, 0, fy);
    gr.addColorStop(0, 'rgba(140,190,70,0)'); gr.addColorStop(1, 'rgba(140,190,70,.38)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = gr; x.fillRect(0, fy - 30 * FR_K, c.width, 30 * FR_K + 20);
  }
  const f = {c, sil, foot, ao: foot && footAO(foot, c.width, c.height)}; FRAMES.set(b, f); return f;
}
/* Gebäude zeichnen mit grünem Schimmer (wird von bspr benutzt). false = nicht möglich, normal zeichnen. */
function bsprLit(b, dx, dy, dw) {
  if (!SCHATTEN || liveDraw(b)) return false;
  const f = bFrame(b); if (!f) return false;
  const s = dw / 128 / FR_K, cx = dx + dw / 2, fy = dy + dw / 128 * 172;
  g.drawImage(f.c, cx - FR_X * FR_K * s, fy - FR_Y * FR_K * s, f.c.width * s, f.c.height * s);
  return true;
}
function castB(b, cx, cy, sc) {
  const f = bFrame(b); if (!f || flatB(b)) return;
  const s = sc / FR_K; castSil(f.sil, cx - FR_X * FR_K * s, cy - FR_Y * FR_K * s, f.c.width * s, f.c.height * s, cy);
}

/* ---------- Boden-Durchgang: vor allen Dingen, direkt nach der Wiese ---------- */
function drawGroundShade(items) {
  if (!SCHATTEN) return;
  const sc = TS / 64;
  /* 1. Erdflecken unter Gebäuden */
  for (const it of items) if (it.o) objPatch(it.o, sc);
  /* 2. Schlagschatten auf eigene Ebene */
  shStart();
  for (const it of items) {
    if (it.o) objCast(it.o, sc);
    else if (it.deco) decoCast(it, sc);
    else if (it.zier) dekoCast(it, sc);
    else if (it.fund) { const [cx, cy] = vC(it.fund.x, it.fund.y), s = sc * (it.fund.big ? 1.05 : .8), y = cy - TS * .18; castPoly(y, [[cx - 22 * s, 0], [cx - 22 * s, 30 * s], [cx + 22 * s, 30 * s], [cx + 22 * s, 0]]); }
  }
  shEnd();
  /* 3. Kontaktschatten */
  for (const it of items) {
    if (it.o) objContact(it.o, sc);
    else if (it.deco) decoContact(it, sc);
    else if (it.zier) contact(it.x * TS - cam.ix, it.y * TS - cam.iy - sc * 6, 30 * sc, 7 * sc, .4);
    else if (it.folk) { const [px, py] = vC(it.w.fx, it.w.fy); contact(px, py - TS * .08 - sc * 2, 21 * sc * .9, 6.5 * sc * .9, .42); }
    else if (it.fund) { const [cx, cy] = vC(it.fund.x, it.fund.y), s = sc * (it.fund.big ? 1.05 : .8); contact(cx, cy - TS * .18, 30 * s, 6 * s, .45); }
    else if (it.me) { const [px, py] = vC(VP.fx, VP.fy); contact(px, py - TS * .08 - sc * 2, 21 * sc, 6.5 * sc, .42); }
  }
}
function onScreen(cx, cy) { return !(cx < -TS * 4 || cx > vw + TS * 4 || cy < -TS || cy > vh + TS * 4); }
const siteOf = o => VP.act && (VP.act.type === 'build' || VP.act.type === 'abriss') && VP.act.o.id === o.id ? VP.act : null;
const plotSc = (o, sc) => o.k === 'plot' ? sc * bscale(o) : sc;   /* große Gebäude (1.18) */
function objPatch(o, sc) {
  sc = plotSc(o, sc);
  const [cx, cy] = objFoot(o); if (!onScreen(cx, cy)) return;
  if (gebPatch(o, cx, cy, sc)) return;
  const v = o.x * 5 + o.y;
  if (o.k === 'trader') patch(cx, cy, 82 * sc, v);
  else if (o.k === 'mine') patch(cx + 4 * sc, cy, 68 * sc, v);
  else if (o.k === 'castle') { if (gebPatch(o, cx, cy, sc)) return; if (S.castle || (VP.act && VP.act.castle)) patch(cx, cy + 4 * sc, 140 * sc, v); }
  else if (o.k === 'tent' || o.k === 'plot') {
    const a = siteOf(o), k = builtAt(o), b = a ? a.b : k ? bdef(k) : null;
    if (b ? !flatB(b) : o.k === 'tent') patch(cx, cy, (b ? 70 : 58) * sc, v);
  }
}
function objCast(o, sc) {
  sc = plotSc(o, sc);
  const [cx, cy] = objFoot(o); if (!onScreen(cx, cy)) return;
  if (o.k === 'tree') {
    if (!treeUp(o.x + ',' + o.y)) return natStumpOk() ? natCast(stumpArt(o.v), cx, cy + 2 * sc, sc, cy, o.v) : castSpr(o.v ? 'stump3' : 'stump', 0, cx - 96 * sc, cy - 236 * sc, 192 * sc, 256 * sc, cy);
    if (stilOk('baum')) { const k = baumArt(o.x, o.y), im = STIL[k], h = BAUM_H[k] * sc, w = h * im.width / im.height; return castSil(silhouette(k, im, 0, 0, im.width, im.height), cx - w / 2, cy - h + 6 * sc, w, h, cy, o.v); }
    return castSpr(o.v ? 'tree2' : 'tree1', 0, cx - 96 * sc, cy - 236 * sc, 192 * sc, 256 * sc, cy);
  }
  if (o.k === 'trader') return stilOk('haendler') ? castB(TRADER, cx, cy, sc * 1.25) : castSpr('y_house3', 0, cx - 80 * sc, cy - 215 * sc, 160 * sc, 240 * sc, cy);
  if (o.k === 'mine') {
    if (gebMineCast(cx, cy, sc)) return;
    if (stilOk('goldfels')) { const [gx, gy] = goldFelsAt(cx, cy, sc); natCast('goldfels', gx, gy, sc, cy - 6 * sc); }
    else { const s = sc * 1.05; castSpr('gold', 0, cx - 74 * sc, cy - 108 * sc, 128 * s, 128 * s, cy - 6 * sc); }
    const ex = cx + 14 * sc, ew = 31 * sc; return castPoly(cy, [[ex - ew, 0], [ex - ew, 18 * sc], [ex - ew * .6, 34 * sc], [ex, 40 * sc], [ex + ew * .6, 34 * sc], [ex + ew, 18 * sc], [ex + ew, 0]]);
  }
  if (o.k === 'castle') {
    if (gebCastleCast(cx, cy, sc)) return;
    const n = S.castle || 0, k = CASTLE_K * sc;
    if (n >= 4) castSpr('b_castle', 0, cx - 160 * k, cy - 238 * k, 320 * k, 256 * k, cy + 8 * sc);
    else if (n >= 1) castPoly(cy, [[cx - 104 * sc, 0], [cx - 104 * sc, (n >= 3 ? 100 : n >= 2 ? 60 : 26) * sc], [cx + 104 * sc, (n >= 3 ? 100 : n >= 2 ? 60 : 26) * sc], [cx + 104 * sc, 0]]);
    return;
  }
  if (o.k === 'chest') return castPoly(cy, [[cx - 22 * sc, 0], [cx - 22 * sc, 34 * sc], [cx + 22 * sc, 34 * sc], [cx + 22 * sc, 0]]);
  if (o.k === 'tent' || o.k === 'plot') {
    if (siteOf(o)) return;
    const k = builtAt(o);
    if (k) return castB(bdef(k), cx, cy, sc);
    if (o.k === 'tent') stilOk('zelt') ? castB(TENT, cx, cy, sc) : castPoly(cy, [[cx - 52 * sc, 0], [cx, 60 * sc], [cx + 52 * sc, 0]]);
  }
}
function objContact(o, sc) {
  sc = plotSc(o, sc);
  const [cx, cy] = objFoot(o); if (!onScreen(cx, cy)) return;
  if (gebContact(o, cx, cy, sc)) return;
  if (o.k === 'tree') return treeUp(o.x + ',' + o.y) ? contact(cx, cy - 3 * sc, 34 * sc, 9 * sc, .5) : contact(cx, cy - 18 * sc, 22 * sc, 6 * sc, .4);
  if (o.k === 'trader') { contact(cx, cy - 2 * sc, 70 * sc, 10 * sc, .55); return contact(cx + TS * 1.05, cy + TS * .1 - 2 * sc, 21 * sc, 6.5 * sc, .42); }
  if (o.k === 'mine') return contact(cx + 2 * sc, cy - 4 * sc, 60 * sc, 9 * sc, .5);
  if (o.k === 'castle') { if (gebContact(o, cx, cy, sc)) return; if (S.castle || (VP.act && VP.act.castle)) contact(cx, cy + 4 * sc, 118 * sc, 12 * sc, .5); return; }
  if (o.k === 'chest') return contact(cx, cy, 30 * sc, 6 * sc, .5);
  if (o.k === 'tent' || o.k === 'plot') {
    const a = siteOf(o), k = builtAt(o), b = a ? a.b : k ? bdef(k) : null;
    if (b) { if (!flatB(b)) contact(cx, cy - 2 * sc, 58 * sc, 9 * sc, .55); }
    else if (o.k === 'tent') contact(cx, cy - 1 * sc, 50 * sc, 7 * sc, .5);
  }
}
function decoCast(it, sc) {
  const sx = it.x * TS - cam.ix, sy = it.y * TS - cam.iy; if (!onScreen(sx, sy)) return;
  if (natDecoCast(it, sx, sy, sc)) return;
  if (it.deco === 'sheep') castSpr('sheep', 0, sx - 64 * sc, sy - 84 * sc, 128 * sc, 128 * sc, sy, it.x % 2 > 1);
  else if (it.deco === 'bush') castSpr('bush', 0, sx - 64 * sc, sy - 90 * sc, 128 * sc, 128 * sc, sy - 12 * sc);
  else castSpr('rock', 0, sx - 32 * sc, sy - 48 * sc, 64 * sc, 64 * sc, sy + 3 * sc);
}
function decoContact(it, sc) {
  const sx = it.x * TS - cam.ix, sy = it.y * TS - cam.iy; if (!onScreen(sx, sy)) return;
  if (it.deco === 'sheep') contact(sx, sy - 1 * sc, 22 * sc, 5 * sc, .42);
  else if (it.deco === 'bush') contact(sx, sy - 13 * sc, 32 * sc, 7 * sc, .45);
  else contact(sx, sy + 2 * sc, 20 * sc, 5 * sc, .45);
}

/* ---------- Grasbüschel: nach dem Ding zeichnen, damit sie davor stehen ---------- */
function objTufts(o) {
  if (!SCHATTEN) return;
  const [cx, cy] = objFoot(o), sc = osc(o); if (!onScreen(cx, cy)) return;
  const seed = o.x * 13 + o.y * 7;
  if (gebTufts(o, cx, cy, sc, seed)) return;
  if (o.k === 'tree') { if (treeUp(o.x + ',' + o.y)) tufts(cx, cy + 2 * sc, 30 * sc, 2, sc, seed, true); return; }
  if (o.k === 'trader') return tufts(cx, cy + 3 * sc, 64 * sc, 4, sc, seed, true);
  if (o.k === 'mine') return tufts(cx - 10 * sc, cy + 3 * sc, 56 * sc, 3, sc, seed, false);
  if (o.k === 'castle') { if ((S.castle || 0) >= 1) tufts(cx, cy + 6 * sc, 108 * sc, 6, sc, seed, true); return; }
  if (o.k === 'tent' || o.k === 'plot') {
    if (siteOf(o)) return;
    const k = builtAt(o);
    if (k) { if (!flatB(bdef(k))) tufts(cx, cy + 3 * sc, 54 * sc, 4, sc, seed, true); }
    else if (o.k === 'tent') tufts(cx, cy + 3 * sc, 50 * sc, 3, sc, seed, true);
  }
}
