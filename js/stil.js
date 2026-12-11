/* Schatzinsel – 6.1 Stil-Test: erste Bilder im neuen Grafikstil (Scenario, Seedream 5.5).
   Neu sind Gras, Baum und das Haus (Gebäude „Haus“). Alles andere bleibt Tiny Swords.
   Zum Vergleich mit dem alten Stil: Adresse mit ?stil=alt aufrufen. */
const NEU = !/[?&]stil=alt/.test(location.search);
const STIL = {};
for (const k of ['gras', 'baum', 'haus']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=2'; STIL[k] = im;
}
const stilOk = k => NEU && STIL[k].ok;
/* Grasfläche der ganzen Insel einmal vorbereiten: Form (Ränder) wie bisher, Fläche mit neuem Gras */
let grasCanvas = null;
function stilGround() {
  if (grasCanvas) return grasCanvas;
  if (!artReady || !stilOk('gras')) return null;
  const P = 64, c = document.createElement('canvas'); c.width = VW * P; c.height = VH * P;
  const x = c.getContext('2d'), a = ATLAS.grass;
  for (let ty = 0; ty < VH; ty++) for (let tx = 0; tx < VW; tx++) {
    if (!vland(tx, ty)) continue;
    const [cx, cy] = autoTile(tx, ty);
    x.drawImage(ART, a[0] + cx * 64, a[1] + cy * 64, 64, 64, tx * P, ty * P, P, P);
  }
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = x.createPattern(STIL.gras, 'repeat'); x.fillRect(0, 0, c.width, c.height);
  /* dunkle Kante unten am Ufer, damit die Insel nicht flach aussieht */
  x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(60,90,40,.35)';
  for (let ty = 0; ty < VH; ty++) for (let tx = 0; tx < VW; tx++) if (vland(tx, ty) && !vland(tx, ty + 1)) x.fillRect(tx * P + 4, ty * P + P - 14, P - 8, 4);
  return (grasCanvas = c);
}
/* Baum im neuen Stil, wiegt sich leicht im Wind. Fuß bei (cx, cy). k = Baumart (baum, tanne, apfelbaum; siehe natur.js) */
function stilTree(cx, cy, sc, seed, flip, k = 'baum') {
  const im = STIL[k], h = (k === 'baum' ? 190 : BAUM_H[k]) * sc, w = h * im.width / im.height;
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(cx, cy - 4 * sc, w * .32, 9 * sc, 0, 0, Math.PI * 2); g.fill(); }
  g.save(); g.translate(cx, cy); g.transform(1, 0, Math.sin(clock * 1.6 + seed) * .025, 1, 0, 0);
  if (flip) g.scale(-1, 1);
  g.drawImage(im, -w / 2, -h + 6 * sc, w, h); g.restore();
}
/* Haus im neuen Stil in den Rahmen der alten Gebäude (128x192, Fuß bei y=172). k = Bild, Höhe aus GEB_H (6.4, gebaeude.js) */
function stilHouse(x, dx, dy, dw, dh, k = 'haus') {
  const im = STIL[k], s = dw / 128, h = ((typeof GEB_H !== 'undefined' && GEB_H[k]) || 150) * s, w = h * im.width / im.height, fx = dx + dw / 2, fy = dy + dh * 172 / 192;
  x.drawImage(im, fx - w / 2, fy - h + 4 * s, w, h);
}
