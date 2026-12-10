/* Schatzinsel – 6.3 Neue Natur im Scenario-Stil: drei Baumarten, zwei Baumstümpfe, Busch, Fels, Goldfels, Schaf.
   Bilder in grafik/stil (freigestellt, aufbereitet mit tools/natur.py). Der Fels am Land nutzt fels1 aus 6.2.
   Fehlt ein Bild, bleibt das alte Tiny-Swords-Bild. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach gelaende.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
for (const k of ['tanne', 'apfelbaum', 'busch', 'stumpf1', 'stumpf2', 'goldfels', 'schaf']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
/* Baumart je Platz: gemischt aus Laubbaum (6.1), Tanne und Apfelbaum; fehlt ein Bild, Laubbaum */
const BAUM_H = {baum: 190, tanne: 196, apfelbaum: 176};
function baumArt(x, y) {
  const k = ['baum', 'tanne', 'apfelbaum'][((x * 7 + y * 5) % 3 + 3) % 3];
  return stilOk(k) ? k : 'baum';
}
/* Lage eines Natur-Bildes: Fuß bei (cx, cy), Höhe in Spielpixeln (bei sc = 1) */
const NAT_H = {stumpf1: 54, stumpf2: 58, busch: 62, fels1: 40, schaf: 46, goldfels: 96};
function natBox(k, cx, cy, sc) {
  const im = STIL[k], h = NAT_H[k] * sc, w = h * im.width / im.height;
  return {im, x: cx - w / 2, y: cy - h, w, h};
}
function natDraw(k, cx, cy, sc, flip) {
  const b = natBox(k, cx, cy, sc);
  if (!flip) return g.drawImage(b.im, b.x, b.y, b.w, b.h);
  g.save(); g.translate(cx, 0); g.scale(-1, 1); g.drawImage(b.im, b.x - cx, b.y, b.w, b.h); g.restore();
}
function natCast(k, cx, cy, sc, fy, flip) {
  if (!SCHATTEN) return;
  const b = natBox(k, cx, cy, sc), im = b.im;
  castSil(silhouette('n:' + k, im, 0, 0, im.width, im.height), b.x, b.y, b.w, b.h, fy, flip);
}

/* Baumstumpf (gefällter Baum) */
const stumpArt = v => v ? 'stumpf2' : 'stumpf1';
const natStumpOk = () => stilOk('stumpf1') && stilOk('stumpf2');

/* Deko im Dorf: Schaf, Busch, Fels. Gibt true zurück, wenn neu gezeichnet. */
const DECO_K = {sheep: 'schaf', bush: 'busch', rock: 'fels1'};
function natDeco(it, sx, sy, sc) {
  const k = DECO_K[it.deco]; if (!k || !stilOk(k)) return false;
  if (k === 'schaf') {
    /* Schaf grast: atmet, hüpft ab und zu kurz, schaut mal in die andere Richtung */
    const t = clock + it.x * 1.7 + it.y, hop = Math.max(0, Math.sin(t * 1.3)) ** 24 * 4 * sc, flip = (Math.floor(t / 7) + Math.round(it.x)) % 2 === 1;
    const b = natBox(k, sx, sy, sc), s = 1 + Math.sin(t * 2.2) * .015;
    g.save(); g.translate(sx, sy - hop); g.scale(flip ? -1 : 1, s); g.drawImage(b.im, -b.w / 2, -b.h, b.w, b.h); g.restore();
    return true;
  }
  if (k === 'busch') {
    const b = natBox(k, sx, sy, sc);
    g.save(); g.translate(sx, sy); g.transform(1, 0, Math.sin(clock * 1.4 + it.y * 2) * .02, 1, 0, 0); g.drawImage(b.im, -b.w / 2, -b.h, b.w, b.h); g.restore();
    return true;
  }
  natDraw(k, sx, sy + 2 * sc, sc);
  return true;
}
function natDecoCast(it, sx, sy, sc) {
  const k = DECO_K[it.deco]; if (!k || !stilOk(k)) return false;
  if (k === 'schaf') natCast(k, sx, sy, sc, sy, (Math.floor((clock + it.x * 1.7 + it.y) / 7) + Math.round(it.x)) % 2 === 1);
  else if (k === 'busch') natCast(k, sx, sy, sc, sy);
  else natCast(k, sx, sy + 2 * sc, sc, sy + 2 * sc);
  return true;
}

/* Goldfels hinter dem Mineneingang */
const goldFelsAt = (cx, cy, sc) => [cx - 16 * sc, cy + 2 * sc];
