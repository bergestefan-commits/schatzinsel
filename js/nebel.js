/* Schatzinsel – Nebel und kleine Funde (1.15). Am Anfang ist nur der Platz um Zelt, Händler und Mine frei, der Rest der Insel liegt im Nebel.
   Wo die Figur hinläuft, lichtet er sich. Im Nebel liegen kleine Kisten mit Talern oder Baumaterial.
   Gespeichert: S.fog = {w, h, d} (erforschte Felder als Hex-Zeichen, je 4 Felder), S.funde = [Nummern der gefundenen Kisten].
   Alte Spielstände bekommen S.fog = 'alt': dann ist die alte, kleine Insel frei und nur das neue Land liegt im Nebel.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const FOG_R = 3.2;                                   /* so weit sieht die Figur in den Nebel */
const FOG_START = [[8, 8, 3.6], [4.5, 5, 3.2], [12, 4, 3.2]];   /* Zelt, Händler, Mine */
const FUNDE = [
  {x: 23, y: 6, k: 'taler', n: 15}, {x: 27, y: 8, k: 'holz', n: 10}, {x: 19, y: 10, k: 'taler', n: 10}, {x: 27, y: 12, k: 'stein', n: 10},
  {x: 16, y: 14, k: 'taler', n: 20}, {x: 22, y: 17, k: 'ziegel', n: 5}, {x: 28, y: 16, k: 'taler', n: 40, big: true},
  /* 1.34: Kisten auf dem neuen Land. Immer hinten anhängen (S.funde merkt sich die Nummern) */
  {x: 36, y: 6, k: 'taler', n: 20}, {x: 34, y: 18, k: 'ziegel', n: 10}, {x: 11, y: 19, k: 'holz', n: 15}, {x: 30, y: 21, k: 'taler', n: 50, big: true}
];
let FOG = new Uint8Array(VW * VH), fogVer = 0, fogDrawn = -1, landN = 0, seenN = 0, fogClear = false;
const seen = (x, y) => x >= 0 && y >= 0 && x < VW && y < VH && FOG[y * VW + x] === 1;
function countFog() {
  landN = 0; seenN = 0;
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if (vland(x, y)) { landN++; if (FOG[y * VW + x]) seenN++; }
}
const explored = () => landN ? seenN / landN : 1;
/* Fast alles erforscht: dann verschwindet der Nebel ganz (auch über dem Meer) */
const FOG_DONE = .97;
function fogCheckDone() { fogClear = explored() >= FOG_DONE; if (fogClear && FOG.some(v => !v)) { FOG.fill(1); seenN = landN; fogVer++; } }
function revealAt(cx, cy, r) {
  let n = 0;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    if (x < 0 || y < 0 || x >= VW || y >= VH || FOG[y * VW + x] || (x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
    FOG[y * VW + x] = 1; n++; if (vland(x, y)) seenN++;
  }
  return n;
}
function fogSave() {
  let d = '';
  for (let i = 0; i < VW * VH; i += 4) d += (FOG[i] | FOG[i + 1] << 1 | FOG[i + 2] << 2 | FOG[i + 3] << 3).toString(16);
  S.fog = {w: VW, h: VH, d};
}
/* Nach dem Laden: Nebel aus dem Spielstand holen (auch wenn die Karte später einmal anders groß wird) */
function fogLoad() {
  FOG = new Uint8Array(VW * VH); fogVer++;
  const f = S.fog;
  if (f === 'alt') { for (let y = 0; y < OLDVH; y++) for (let x = 0; x < OLDVW; x++) FOG[y * VW + x] = 1; }
  else if (f && f.d) {
    /* 1.34: Spielstand von der kleineren Karte: das neue Land liegt im Nebel, auch wenn dort vorher aufgedecktes Meer war */
    const klein = f.w === VW115 && f.h === VH115;
    for (let i = 0; i < f.w * f.h; i++) {
      const x = i % f.w, y = (i / f.w) | 0;
      if (x < VW && y < VH && !(klein && vland(x, y) && !vland115(x, y)) && (parseInt(f.d[i >> 2], 16) >> (i & 3)) & 1) FOG[y * VW + x] = 1;
    }
  } else for (const [x, y, r] of FOG_START) revealAt(x, y, r);
  const gewachsen = f === 'alt' || (f && f.w === VW115 && f.h === VH115);
  revealAt(VP.x, VP.y, FOG_R);
  countFog(); fogCheckDone(); fogSave();
  if (gewachsen) setTimeout(() => { if (S && !picking) toast('Deine Insel ist größer geworden! Lauf in den Nebel und schau, was du findest.'); }, 2500);
}
/* Bei jedem Schritt der Figur im Dorf */
function fogStep() {
  if (revealAt(VP.x, VP.y, FOG_R)) {
    fogVer++; fogCheckDone(); fogSave(); dirty = true; checkTasks();
    if (fogClear) toast('Der Nebel ist weg! Du kennst jetzt die ganze Insel.');
  }
  const i = FUNDE.findIndex(f => f.x === VP.x && f.y === VP.y);
  if (i >= 0 && !S.funde.includes(i)) takeFund(i);
}
function takeFund(i) {
  const f = FUNDE[i], [cx, cy] = vC(f.x, f.y);
  let got = f.n, what;
  if (f.k === 'taler') { S.money += got; buche('funde', got); what = 'Taler'; }
  else {
    const m = MATBUY[f.k], room = f.k === 'ziegel' ? Infinity : matCap() - m.get();
    got = Math.max(0, Math.min(got, room)); what = m.n;
    if (!got) return toast('In der Kiste ist ' + m.n + '. Du hast keinen Platz mehr. Baue ein Lager!');
    m.add(got); zaehle(f.k, 'g', got); if (f.k === 'holz') S.stats.wood += got;
  }
  S.funde.push(i); dirty = true;
  ipop(cx, cy - TS * 1.1, '+' + got + ' ' + what, f.k === 'taler' ? '#ffcc33' : MATBUY[f.k].c);
  for (let k = 0; k < 14; k++) parts.push({vil: true, x: f.x + .5, y: f.y + .7, vx: (Math.random() - .5) * 4, vy: -2 - Math.random() * 3, c: k % 2 ? '#ffcc33' : '#fff6c8', life: .7 + Math.random() * .4, s: .08});
  toast(f.big ? 'Eine große Schatztruhe! ' + got + ' Taler!' : S.funde.length === 1 ? 'Eine Kiste im Nebel! Darin: ' + got + ' ' + what + '.' : got + ' ' + what + ' gefunden!');
  checkTasks(); hud();
}
/* Kleine Kisten zeichnen (werden in drawVillage mit den anderen Dingen nach y sortiert) */
function drawFund(f, sc) {
  const [cx, cy] = vC(f.x, f.y), s = sc * (f.big ? 1.05 : .8), y = cy - TS * .18;
  const w = 22 * s, h = 16 * s;
  if (!gebChest(f.big ? 'truhe' : 'kiste', cx, y, s)) {
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(cx, y, w * 1.2, 5 * s, 0, 0, Math.PI * 2); g.fill(); }
  g.lineJoin = 'round'; g.lineWidth = 2.5 * s; g.strokeStyle = INK;
  g.fillStyle = '#7d4f2a'; g.fillRect(cx - w, y - h * 1.6, w * 2, h * 1.6); g.strokeRect(cx - w, y - h * 1.6, w * 2, h * 1.6);
  g.fillStyle = '#a0683a'; g.beginPath(); g.moveTo(cx - w, y - h * 1.6); g.quadraticCurveTo(cx, y - h * 2.6, cx + w, y - h * 1.6); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f0c35a'; g.fillRect(cx - w, y - h * 1.05, w * 2, 4 * s); g.fillRect(cx - 4 * s, y - h * 1.75, 8 * s, 9 * s); g.strokeRect(cx - 4 * s, y - h * 1.75, 8 * s, 9 * s);
  }
  /* Funkeln, damit man die Kiste sieht */
  for (let k = 0; k < 3; k++) {
    const t = (clock * .8 + k / 3 + f.x * .13) % 1, a = Math.sin(t * Math.PI);
    const sx = cx + (hash(f.x + k, f.y) - .5) * w * 2.6, sy = y - h * 1.2 - hash(f.y, f.x + k) * h * 2.2, r = (3 + 4 * a) * sc;
    g.fillStyle = `rgba(255,250,200,${a.toFixed(2)})`;
    g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r * .3, sy); g.lineTo(sx, sy + r); g.lineTo(sx - r * .3, sy); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(sx - r, sy); g.lineTo(sx, sy + r * .3); g.lineTo(sx + r, sy); g.lineTo(sx, sy - r * .3); g.closePath(); g.fill();
  }
}
/* Nebel zeichnen: ein Pixel pro Feld, weich vergrößert, darüber langsam ziehende Wolken (Tiny Swords) */
const FOGM = 40, fogCv = document.createElement('canvas');   /* 4.19: breiter Rand, damit auch ganz herausgezoomt keine Kante im Nebel entsteht */
function fogImage() {
  if (fogDrawn === fogVer) return;
  fogDrawn = fogVer;
  const w = VW + FOGM * 2, h = VH + FOGM * 2; fogCv.width = w; fogCv.height = h;
  const x = fogCv.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const tx = clamp(xx - FOGM, 0, VW - 1), ty = clamp(y - FOGM, 0, VH - 1), o = (y * w + xx) * 4;
    im.data[o] = 226; im.data[o + 1] = 236; im.data[o + 2] = 240; im.data[o + 3] = FOG[ty * VW + tx] ? 0 : 248;
  }
  x.putImageData(im, 0, 0);
}
function drawFog() {
  fogImage();
  if (fogClear) return;
  const sc = TS / 64;
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(fogCv, -FOGM * TS - cam.ix, -FOGM * TS - cam.iy, fogCv.width * TS, fogCv.height * TS);
  g.restore();
  /* Wolken nur dort, wo ringsum Nebel ist */
  const x0 = Math.floor(cam.ix / TS) - 3, x1 = Math.ceil((cam.ix + vw) / TS) + 3, y0 = Math.floor(cam.iy / TS) - 2, y1 = Math.ceil((cam.iy + vh) / TS) + 2;
  for (let y = y0 - (y0 % 3 + 3) % 3; y <= y1; y += 3) for (let x = x0 - (x0 % 4 + 4) % 4; x <= x1; x += 4) {
    const ox = x + (y % 6 ? 2 : 0) + Math.round(hash(x, y) * 2) - 1, oy = y;
    let clear = false;
    for (let dy = -1; dy <= 1 && !clear; dy++) for (let dx = -2; dx <= 2; dx++) { const a = clamp(ox + dx, 0, VW - 1), b = clamp(oy + dy, 0, VH - 1); if (FOG[b * VW + a]) { clear = true; break; } }
    if (clear) continue;
    const drift = Math.sin(clock * .25 + hash(oy, ox) * 6) * TS * .35, big = hash(ox, oy + 7) > .45;
    g.globalAlpha = .9;
    if (drawCloud(big, ox, oy, sc, drift, hash(ox + 3, oy))) continue;
    if (big) spr('cloud1', 0, ox * TS - cam.ix - 124 * sc * 1.3 + drift, oy * TS - cam.iy - 40 * sc * 1.3, 248 * sc * 1.3, 79 * sc * 1.3);
    else spr('cloud4', 0, ox * TS - cam.ix - 53 * sc * 1.6 + drift, oy * TS - cam.iy - 28 * sc * 1.6, 106 * sc * 1.6, 57 * sc * 1.6);
  }
  g.globalAlpha = 1;
}
