/* Schatzinsel – Zeichnen: die Mine (Seitenansicht). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ========== MINE (Seitenansicht) ========== */
/* Erd- und Steinblöcke werden beim Start als kleine Pixelbilder gemalt (eigene Zeichnung im Tiny-Swords-Stil). */
const INK = '#161c2e';
const PAL = {
  dirt: ['#966842', '#764e32', '#b68858'],
  b1: ['#8f7458', '#6e5842', '#ad9274'], b2: ['#669d9d', '#506a69', '#8cc3c4'], b3: ['#58879a', '#41647a', '#7aa9bb'],
  b4: ['#4c6380', '#36475f', '#6a84a2'], b5: ['#3f4769', '#2c3350', '#5b6489'],
  b6: ['#4a3d6b', '#352a50', '#685a8c'], b7: ['#5a3448', '#402433', '#7a4d63'], b8: ['#2d4652', '#1f323b', '#456472']
};
const TUNC = ['#30282f', '#2c2a32', '#292a36', '#262536', '#221f33', '#211c30', '#241a24', '#17222a'];
const TEX = {};
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))); return 'rgb(' + c.join(',') + ')'; };
function pxBlob(x, cx, cy, r, base, dark, light, out) {
  for (let yy = -r - 1; yy <= r + 1; yy++) for (let xx = -r - 1; xx <= r + 1; xx++) {
    const q = (xx / (r + .5)) ** 2 + (yy / (r * .8 + .5)) ** 2;
    if (q <= 1) x.fillStyle = xx + yy < -r * .6 ? light : xx + yy > r * .7 ? dark : base;
    else if (q <= 1.55 && out) x.fillStyle = INK; else continue;
    x.fillRect(cx + xx, cy + yy, 1, 1);
  }
}
function makeTex() {
  const mk = f => { const c = document.createElement('canvas'); c.width = c.height = 32; f(c.getContext('2d')); return c; };
  for (const k in PAL) TEX[k] = [0, 1, 2, 3, 4, 5, 6, 7].map(v => mk(x => {
    const r = rng(k.charCodeAt(0) * 97 + k.charCodeAt(k.length - 1) * 31 + v * 7919), [b, d, l] = PAL[k];
    x.fillStyle = b; x.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 7; i++) { x.fillStyle = d; x.fillRect((r() * 30) | 0, (r() * 31) | 0, 1 + ((r() * 2) | 0), 1); }
    for (let i = 0; i < 4; i++) { x.fillStyle = l; x.fillRect((r() * 31) | 0, (r() * 31) | 0, 1, 1); }
    const n = (r() * 3) | 0;
    for (let i = 0; i < n; i++) pxBlob(x, 5 + ((r() * 22) | 0), 5 + ((r() * 22) | 0), 1 + ((r() * 3) | 0), d, shade(d, -.25), b, true);
  }));
  for (const k in {...ITEMS, ...MATORE}) TEX['o_' + k] = [0, 1].map(v => mk(x => {
    const r = rng(k.length * 131 + v * 17 + k.charCodeAt(1)), c = (ITEMS[k] || MATORE[k]).c;
    for (const [ox, oy] of [[10, 11], [21, 15], [13, 22]]) pxBlob(x, ox + ((r() * 4) | 0) - 2, oy + ((r() * 4) | 0) - 2, 3 + ((r() * 2) | 0), c, shade(c, -.35), shade(c, .6), true);
  }));
  TEX.tun = TUNC.map((c, i) => mk(x => {
    x.fillStyle = c; x.fillRect(0, 0, 32, 32); x.fillStyle = shade(c, .08);
    for (let yy = 2; yy < 32; yy += 8) for (let xx = (yy / 8 | 0) % 2 * 6; xx < 32; xx += 12) x.fillRect(xx, yy, 7, 3);
  }));
}
makeTex();
function tex(t, x, y) { const a = TEX[t]; return a[(hash(x * 7 + 3, y * 13 + 5) * a.length) | 0]; }
function blit(c, px, py) { g.drawImage(c, Math.floor(px), Math.floor(py), Math.ceil(T) + 1, Math.ceil(T) + 1); }

function drawSky() {
  if (mineSky()) return;   /* 6.6: neuer Himmel (minestil.js) */
  const hz = SURF * T - cam.y;
  const sky = g.createLinearGradient(0, hz - vh, 0, hz);
  sky.addColorStop(0, '#78c8e1'); sky.addColorStop(1, '#bee8e6');
  g.fillStyle = sky; g.fillRect(0, 0, vw, Math.max(0, hz + 2));
  const sc = T / 64;
  for (let i = 0; i < 6; i++) {
    const k = i % 2 ? 'cloud4' : 'cloud1', a = ATLAS[k], span = W * T * .5 + vw;
    const cx0 = ((i * 523 + clock * 8 - cam.x * .3) % span + span) % span - a[2] * sc, cy0 = hz - (6.2 + (i % 3) * 1.4) * T;
    spr(k, 0, cx0, cy0, a[2] * sc * .8, a[3] * sc * .8);
  }
  for (const [col, amp, par, off] of [['#a3cf7e', 1.6, .35, 0], ['#80ac5e', 1, .55, 90]]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 2);
    for (let sx = 0; sx <= vw + 20; sx += 20) g.lineTo(sx, hz - T * (amp + .7 * Math.sin((sx + cam.x * par + off) / 170) + .4 * Math.sin((sx + cam.x * par) / 61)));
    g.lineTo(vw, hz + 2); g.fill();
  }
}
/* Bäume oben auf der Mine (nur Schmuck) */
const MTREES = [[8, 0], [11, 1], [22, 0], [27, 1], [33, 0], [40, 1], [47, 0], [55, 1], [62, 0], [70, 1], [78, 0]];
function drawSurface() {
  const sc = T / 64, base = SURF * T - cam.y;
  for (const [x, v] of MTREES) {
    const cx = x * T + T / 2 - cam.x; if (cx < -T * 3 || cx > vw + T * 3) continue;
    if (stilOk('baum')) stilTree(cx, base - 20 * sc, sc, x, v, baumArt(x, 0));
    else spr(v ? 'tree2' : 'tree1', Math.floor(clock * 7 + x), cx - 96 * sc, base - 236 * sc, 192 * sc, 256 * sc);
  }
}
function drawTile(x, y) {
  const t = tile[idx(x, y)], px = x * T - cam.x, py = y * T - cam.y, b = band(y), d = y - SURF;
  if (t === AIR) return;
  if (t !== WATER && NEU && mineTile(x, y, t, px, py)) { mineTileOre(x, y, px, py); return; }   /* 6.6: neue Mine (minestil.js) */
  if (t === WATER) {
    g.fillStyle = y === SURF ? '#5cbfbd' : '#47aba9'; g.fillRect(px, py, T + 1, T + 1);
    if (y === SURF) { g.fillStyle = 'rgba(255,255,255,.65)'; for (let i = 0; i < 3; i++) g.fillRect(px + ((i * T / 3 + clock * 12) % T), py + 4 + Math.sin(clock * 2 + x + i) * 2, T / 6, 3); }
    return;
  }
  if (t === ROCK) { g.fillStyle = '#1e1c2a'; g.fillRect(px, py, T + 1, T + 1); return; }
  if (t === TUN) {
    blit(TEX.tun[d < 3 ? 0 : b - 1], px, py);
    const k = T * .09;
    g.fillStyle = INK;
    if (solid(tl(x, y - 1)) && tl(x, y - 1) !== WATER) g.fillRect(px, py, T + 1, k);
    if (solid(tl(x, y + 1))) g.fillRect(px, py + T - k, T + 1, k);
    if (solid(tl(x - 1, y))) g.fillRect(px, py, k, T + 1);
    if (solid(tl(x + 1, y))) g.fillRect(px + T - k, py, k, T + 1);
    if (tl(x, y - 1) === TUN || tl(x, y + 1) === TUN) {
      const lw = T * .08;
      g.fillStyle = '#9b6a3c'; g.fillRect(px + T * .22, py, lw, T + 1); g.fillRect(px + T * .7, py, lw, T + 1);
      for (let i = 0; i < 3; i++) { const ry = py + T * (.16 + i * .33); g.fillStyle = '#b5824a'; g.fillRect(px + T * .22, ry, T * .56, T * .07); g.fillStyle = INK; g.fillRect(px + T * .22, ry + T * .07, T * .56, T * .025); }
    }
    return;
  }
  blit(tex(t === STONE ? 'b' + b : 'dirt', x, y), px, py);
  if (t === GRASS) {
    const sand = x < SEA + 2 || x >= W - SEA - 2;
    g.fillStyle = sand ? '#e8cf8f' : '#80ac5e'; g.fillRect(px, py, T + 1, T * .28);
    g.fillStyle = sand ? '#f4e2ae' : '#9bb94e'; g.fillRect(px, py, T + 1, T * .08);
    g.fillStyle = INK; g.fillRect(px, py + T * .28, T + 1, T * .05);
    if (!sand) { g.fillStyle = '#9bb94e'; for (let i = 0; i < 3; i++) g.fillRect(px + T * (.12 + i * .3 + hash(x, i) * .1), py - T * .07, T * .06, T * .08); }
  }
  if (t === STONE && b > tiefe()) { g.fillStyle = 'rgba(10,12,30,.28)'; g.fillRect(px, py, T + 1, T + 1); }
  mineTileOre(x, y, px, py);
}
function mineTileOre(x, y, px, py) {
  const o = ore[idx(x, y)];
  if (o) {
    const exposed = !solid(tl(x - 1, y)) || !solid(tl(x + 1, y)) || !solid(tl(x, y - 1)) || !solid(tl(x, y + 1));
    const sensed = Math.abs(x - P.x) + Math.abs(y - P.y) <= (S.lantern ? 4 : 2);
    if (exposed || sensed) drawOre(px, py, o, x, y, !exposed);
  }
}
function drawOre(px, py, k, x, y, hint) {
  if (hint) g.globalAlpha = .6;
  if (!(NEU && mineOre(px, py, k, x, y))) blit(tex('o_' + k, x, y), px, py);
  g.globalAlpha = 1;
  if (hint || k === 'diamant' || k === 'gold') {
    const a = Math.abs(Math.sin(clock * 3 + x * 1.7 + y)), sx = px + T * (.3 + hash(x, y + 9) * .4), sy = py + T * (.3 + hash(x + 9, y) * .4), r = T * .2 * a;
    g.fillStyle = 'rgba(255,255,255,' + (.4 + .6 * a) + ')';
    g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r * .25, sy - r * .25); g.lineTo(sx + r, sy); g.lineTo(sx + r * .25, sy + r * .25); g.lineTo(sx, sy + r); g.lineTo(sx - r * .25, sy + r * .25); g.lineTo(sx - r, sy); g.lineTo(sx - r * .25, sy - r * .25); g.closePath(); g.fill();
  }
}
/* Förderturm: hier geht es zurück ins Dorf */
function drawHut() {
  if (mineHut()) return;   /* 6.6: Hütte mit Förderturm (minestil.js) */
  const base = SURF * T - cam.y, x0 = HUT.x0 * T - cam.x, w = (HUT.x1 - HUT.x0 + 1) * T, cx = x0 + w / 2, h = T * 2.9, lw = T * .14;
  const beam = (ax, ay, bx, by, wd) => { g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = wd + T * .09; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.strokeStyle = '#9b6a3c'; g.lineWidth = wd; g.stroke(); };
  beam(x0 + T * .1, base, cx - T * .18, base - h, lw); beam(x0 + w - T * .1, base, cx + T * .18, base - h, lw);
  beam(x0 + T * .3, base - h * .42, x0 + w - T * .3, base - h * .42, lw * .8); beam(x0 + T * .55, base - h * .75, x0 + w - T * .55, base - h * .75, lw * .7);
  beam(x0 + T * .35, base - h * .42, x0 + w - T * .5, base - h * .75, lw * .55);
  g.fillStyle = '#b5824a'; g.strokeStyle = INK; g.lineWidth = T * .07;
  g.beginPath(); g.arc(cx, base - h, T * .38, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = INK; circle(cx, base - h, T * .1);
  g.lineWidth = T * .04; g.beginPath(); g.moveTo(cx + T * .3, base - h); g.lineTo(cx + T * .3, base - T * .5); g.stroke();
  g.fillStyle = '#7a4a26'; g.fillRect(cx + T * .18, base - T * .55, T * .24, T * .22);
  plank(cx, base - h - T * .75, 'Zum Dorf', T * .3);
}
function drawPlayer() {
  const walking = P.path.length > 0, sc = T * 1.2 / 75, px = P.fx * T + T / 2 - cam.x, py = P.fy * T + T - cam.y - T * .06;
  if (P.act && P.act.type === 'dig') drawPawn('p_pick', P.act.t / P.act.dur * 6, px, py, P.dir, sc);
  else drawPawn(walking ? 'p_run_pick' : 'p_idle_pick', walking ? P.walk * 12 : clock * 8, px, py, P.dir, sc);
  if (P.act && P.act.type === 'dig') {
    const p = P.act.t / P.act.dur, ax = P.act.x * T - cam.x, ay = P.act.y * T - cam.y;
    g.strokeStyle = 'rgba(22,28,46,.85)'; g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < Math.ceil(p * 4); i++) { const a = i * 1.7; g.moveTo(ax + T / 2, ay + T / 2); g.lineTo(ax + T / 2 + Math.cos(a) * T * .42, ay + T / 2 + Math.sin(a) * T * .42); }
    g.stroke();
  }
}
function drawOverlay() {
  g.font = `600 ${Math.round(clamp(T * .3, 13, 17))}px Fredoka, system-ui`; g.textAlign = 'left'; g.textBaseline = 'middle';
  for (let b = 1; b <= (S.spreng ? 8 : S.pick >= 4 ? 6 : 5); b++) {   /* 1.28: Ebene 6 als Hinweis auf die Sprengladung */
    const sy = BANDROW[b] * T - cam.y; if (sy < -T || sy > vh + T) continue;
    if (b > 1) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([8, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, sy); g.lineTo(vw, sy); g.stroke(); g.setLineDash([]); }
    const locked = b > tiefe(), txt = 'Ebene ' + b + (!locked ? '' : b > 5 && !S.spreng ? ' · hier hilft nur eine Sprengladung' : ' · braucht ' + PICKS[Math.min(b, 5) - 1]);
    const tw = g.measureText(txt).width;
    g.fillStyle = locked ? 'rgba(40,20,10,.8)' : 'rgba(251,243,226,.85)'; rrect(12, sy + 8, tw + 20, T * .5, 10);
    g.fillStyle = locked ? '#ffd9a0' : '#2a1d12'; g.fillText(txt, 22, sy + 8 + T * .25);
  }
  const lo = S.lo * T - cam.x, hi = (S.hi + 1) * T - cam.x, fog = 'rgba(26,32,50,.88)';
  if (lo > 0) { g.fillStyle = fog; g.fillRect(0, 0, lo - T * 2, vh); const gr = g.createLinearGradient(lo - T * 2, 0, lo, 0); gr.addColorStop(0, fog); gr.addColorStop(1, 'rgba(26,32,50,0)'); g.fillStyle = gr; g.fillRect(lo - T * 2, 0, T * 2, vh); }
  if (hi < vw) { g.fillStyle = fog; g.fillRect(hi + T * 2, 0, vw - hi, vh); const gr = g.createLinearGradient(hi, 0, hi + T * 2, 0); gr.addColorStop(0, 'rgba(26,32,50,0)'); gr.addColorStop(1, fog); g.fillStyle = gr; g.fillRect(hi, 0, T * 2, vh); }
}
function drawMine() {
  drawSky();
  drawSurface();
  const x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.ceil((cam.x + vw) / T));
  const y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.ceil((cam.y + vh) / T));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) drawTile(x, y);
  drawEinsturz();   /* 1.25: neue Schätze im Geröll funkeln */
  drawSpreng();     /* 1.28: Sprengladung mit Lunte */
  drawSelten();     /* 1.27: Kreuz der Schatzkarte */
  drawHut();
  drawMineFolk();
  drawPlayer();
}
