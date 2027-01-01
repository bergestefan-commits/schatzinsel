/* Schatzinsel – Zeichnen: Figuren und das Dorf (Insel von oben). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ---------- Figuren (Pawn aus Tiny Swords) ---------- */
/* Ein Pawn-Bild ist 128x104 groß, die Füße stehen bei y=95. */
function drawPawn(k, f, x, y, dir, sc) {
  if (figPawn(k, f, x, y, dir, sc)) return;   /* 6.5: neue Figuren (figuren.js) */
  const w = 128 * sc, h = 104 * sc;
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(x, y - sc * 2, 20 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill(); }
  spr(k, f, Math.round(x - w / 2), Math.round(y - 95 * sc), Math.round(w), Math.round(h), dir < 0);
}

/* ========== DORF (Insel von oben) ========== */
function autoTile(x, y) {
  const n = vland(x, y - 1), s = vland(x, y + 1), w = vland(x - 1, y), e = vland(x + 1, y);
  const cx = !w && !e ? 3 : !w ? 0 : !e ? 2 : 1, cy = !n && !s ? 3 : !n ? 0 : !s ? 2 : 1;
  return [cx, cy];
}
function drawGround() {
  const a = ATLAS.grass, ff = Math.floor(clock * 8);
  const x0 = Math.max(0, Math.floor(cam.ix / TS) - 1), x1 = Math.min(VW - 1, Math.ceil((cam.ix + vw) / TS) + 1);
  const y0 = Math.max(0, Math.floor(cam.iy / TS) - 1), y1 = Math.min(VH - 1, Math.ceil((cam.iy + vh) / TS) + 1);
  if (drawIsland(x0, x1, y0, y1)) return;   /* 6.2: neues Ufer mit Sand und Schaum */
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!vland(x, y)) continue;
    let edge = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!vland(x + dx, y + dy)) edge = true;
    if (edge) spr('foam', ff + ((hash(x, y) * 8) | 0), Math.round(x * TS - TS - cam.ix), Math.round(y * TS - TS - cam.iy), TS * 3, TS * 3);
  }
  const gc = stilGround();
  /* Kachel für Kachel zeichnen, genau wie die Objekte (gleiche Rundung). Ein großer Ausschnitt über den Bildrand hinaus
     wird von Safari verzerrt, dann lief die Wiese schneller als Häuser und Bäume (6.8). */
  if (gc) {
    g.imageSmoothingEnabled = true;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!vland(x, y)) continue;
      g.drawImage(gc, x * 64, y * 64, 64, 64, Math.round(x * TS - cam.ix), Math.round(y * TS - cam.iy), TS, TS);
    }
    g.imageSmoothingEnabled = false; return;
  }
  if (!artReady) { g.fillStyle = '#9bb94e'; }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!vland(x, y)) continue;
    const sx = Math.round(x * TS - cam.ix), sy = Math.round(y * TS - cam.iy);
    if (!artReady) { g.fillRect(sx, sy, TS, TS); continue; }
    const [cx, cy] = autoTile(x, y);
    g.drawImage(ART, a[0] + cx * 64, a[1] + cy * 64, 64, 64, sx, sy, TS, TS);
  }
}
function drawTent(cx, cy, sc) {
  if (stilOk('zelt')) return bspr(TENT, cx - 64 * sc, cy - 172 * sc, 128 * sc, 192 * sc);
  const w = 52 * sc, h = 50 * sc;
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(cx, cy, w * .65, 8 * sc, 0, 0, Math.PI * 2); g.fill(); }
  g.lineJoin = 'round'; g.lineWidth = 3 * sc; g.strokeStyle = '#161c2e';
  g.fillStyle = '#e8cf8f'; g.beginPath(); g.moveTo(cx - w, cy); g.lineTo(cx, cy - h); g.lineTo(cx + w, cy); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#c9a35c'; g.beginPath(); g.moveTo(cx, cy - h); g.lineTo(cx + w, cy); g.lineTo(cx + w * .45, cy); g.closePath(); g.fill();
  g.fillStyle = '#3d2a1d'; g.beginPath(); g.moveTo(cx - w * .28, cy); g.lineTo(cx, cy - h * .55); g.lineTo(cx + w * .28, cy); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#c8412e'; g.lineWidth = 4 * sc; g.beginPath(); g.moveTo(cx, cy - h - 10 * sc); g.lineTo(cx, cy - h + 2 * sc); g.stroke();
  g.fillStyle = '#c8412e'; g.beginPath(); g.moveTo(cx, cy - h - 10 * sc); g.lineTo(cx + 14 * sc, cy - h - 6 * sc); g.lineTo(cx, cy - h - 2 * sc); g.fill();
}
function drawMineDoor(cx, cy, sc) {
  if (gebMine(cx, cy, sc)) return;
  if (stilOk('goldfels')) natDraw('goldfels', ...goldFelsAt(cx, cy, sc), sc);
  else spr('gold', 0, cx - 74 * sc, cy - 108 * sc, 128 * sc * 1.05, 128 * sc * 1.05);
  const ew = 30 * sc, eh = 40 * sc, ex = cx + 14 * sc;
  g.lineWidth = 3 * sc; g.strokeStyle = '#161c2e';
  g.fillStyle = '#7d766f'; g.beginPath(); g.ellipse(ex, cy - eh * .45, ew * 1.05, eh * .75, 0, Math.PI, 0); g.lineTo(ex + ew * 1.05, cy); g.lineTo(ex - ew * 1.05, cy); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1b130d'; g.beginPath(); g.moveTo(ex - ew * .6, cy); g.lineTo(ex - ew * .6, cy - eh * .6); g.quadraticCurveTo(ex, cy - eh * 1.05, ex + ew * .6, cy - eh * .6); g.lineTo(ex + ew * .6, cy); g.closePath(); g.fill();
  g.fillStyle = '#9b6a3c';
  for (const [x, y, w, h] of [[ex - ew * .7, cy - eh * .75, 6 * sc, eh * .75], [ex + ew * .7 - 6 * sc, cy - eh * .75, 6 * sc, eh * .75], [ex - ew * .8, cy - eh * .8, ew * 1.6, 6 * sc]]) { g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
}
function drawPlot(o, cx, cy, sc) {
  if (gebPlot(o, cx, cy, sc)) return;
  const w = o.w * TS * .44, h = TS * .32;
  g.strokeStyle = '#7a4a26'; g.lineWidth = 2.5 * sc; g.setLineDash([7 * sc, 5 * sc]);
  g.strokeRect(cx - w, cy - h * 1.6, w * 2, h * 1.5); g.setLineDash([]);
  g.fillStyle = '#7a4a26'; for (const [x, y] of [[cx - w, cy - h * 1.6], [cx + w, cy - h * 1.6], [cx - w, cy - h * .1], [cx + w, cy - h * .1]]) g.fillRect(x - 3 * sc, y - 10 * sc, 6 * sc, 12 * sc);
  g.fillRect(cx - 3 * sc, cy - TS * 1.3, 6 * sc, TS * 1.05);
  g.fillStyle = '#c8412e'; g.beginPath(); g.moveTo(cx + 3 * sc, cy - TS * 1.3); g.lineTo(cx + TS * .4, cy - TS * 1.18); g.lineTo(cx + 3 * sc, cy - TS * 1.06); g.fill();
}
/* Baustelle: das Haus wächst von unten nach oben, davor ein Holzgerüst */
function drawSite(b, cx, cy, sc, f) {
  if (gebSite(b, cx, cy, sc, f)) return;
  const x = cx - 64 * sc, y = cy - 172 * sc, w = 128 * sc, h = 192 * sc, top = cy - 150 * sc * f;
  g.save(); g.beginPath(); g.rect(x - 4, top, w + 8, h); g.clip(); bspr(b, x, y, w, h); g.restore();
  const hh = 150 * sc, l = cx - 50 * sc, r = cx + 50 * sc;
  g.lineWidth = 2 * sc; g.strokeStyle = INK; g.fillStyle = '#9b6a3c';
  for (const px of [l, cx, r]) { g.fillRect(px - 3 * sc, cy - hh, 6 * sc, hh); g.strokeRect(px - 3 * sc, cy - hh, 6 * sc, hh); }
  for (let i = 1; i <= 3; i++) { const py = cy - hh * i / 3.2; g.fillRect(l - 6 * sc, py, r - l + 12 * sc, 5 * sc); g.strokeRect(l - 6 * sc, py, r - l + 12 * sc, 5 * sc); }
}
/* 1.20: Bauplätze als Raute (Iso), passend zu den Gebäuden und ihrem Erdfleck. Fläche sx, sy, W, H auf dem Bildschirm;
   vordere Ecke unten in der Mitte (dort steht das Gebäude), Höhe gut halb so groß wie die Breite. */
function isoDia(sx, sy, W, H, m = 0) {
  const cx = sx + W / 2, fy = sy + H - TS * .06, dw = W / 2 - m, dh = Math.min(W * .55, H * .95) - m * 1.1, my = fy - m * .55 - dh / 2;
  g.beginPath(); g.moveTo(cx - dw, my); g.lineTo(cx, my + dh / 2); g.lineTo(cx + dw, my); g.lineTo(cx, my - dh / 2); g.closePath();
  return [cx, my];
}
function drawSpots() {
  if (!buildMode) return;
  const p = .5 + .25 * Math.sin(clock * 4);
  g.lineWidth = 2; g.setLineDash([6, 4]);
  for (const k of okSpots) {
    const [x, y] = k.split(',').map(Number);
    isoDia(x * TS - cam.ix, y * TS - cam.iy, TS, TS, 3);
    g.fillStyle = `rgba(255,255,230,${(p * .45).toFixed(3)})`; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
  }
  g.setLineDash([]);
  /* 1.20: Umriss mit der ganzen Fläche des Gebäudes. Grün = passt (der ausgesuchte Platz, oder unter der Maus), rot = etwas im Weg */
  const u = curGhost();
  if (u) drawGhost(u, true);
}
const curGhost = () => !buildMode ? null : site && site.want ? {x: site.x, y: site.y, w: site.w, h: site.h || 1, ok: true} : ghost && clock < ghost.until ? ghost : null;
/* fill = auf dem Boden mit Fläche; sonst nur Umriss und Kreuz gestrichelt über Bäumen und Häusern, damit man auch sieht, was im Weg ist */
function drawGhost(u, fill) {
  const fade = u.until && u.until !== Infinity ? Math.min(1, (u.until - clock) / .4) : 1;
  g.globalAlpha = fade * (fill ? 1 : .8);
  const [mx, my] = isoDia(u.x * TS - cam.ix, (u.y - u.h + 1) * TS - cam.iy, u.w * TS, u.h * TS, 1);
  if (fill) { g.fillStyle = u.ok ? 'rgba(110,220,110,.42)' : 'rgba(235,70,60,.38)'; g.fill(); }
  else g.setLineDash([8, 6]);
  g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = u.ok ? '#2fae3c' : '#d8342a'; g.stroke();
  if (!u.ok) {   /* rotes Kreuz in der Mitte */
    const r = TS * .16;
    g.beginPath(); g.moveTo(mx - r, my - r * .55); g.lineTo(mx + r, my + r * .55); g.moveTo(mx + r, my - r * .55); g.lineTo(mx - r, my + r * .55); g.stroke();
  }
  g.setLineDash([]); g.globalAlpha = 1;
}
function drawVObj(o) {
  const [cx, cy] = objFoot(o), sc = osc(o);
  if (cx < -TS * 3 || cx > vw + TS * 3 || cy < -TS || cy > vh + TS * 4) return;
  if (o.k === 'tree') {
    const up = treeUp(o.x + ',' + o.y);
    if (!up) return natStumpOk() ? natDraw(stumpArt(o.v), cx, cy + 2 * sc, sc, o.v) : spr(o.v ? 'stump3' : 'stump', 0, cx - 96 * sc, cy - 236 * sc, 192 * sc, 256 * sc);
    if (stilOk('baum')) return stilTree(cx, cy, sc, o.x * 3 + o.y, o.v, baumArt(o.x, o.y));
    return spr(o.v ? 'tree2' : 'tree1', Math.floor(clock * 7 + o.x * 3 + o.y), cx - 96 * sc, cy - 236 * sc, 192 * sc, 256 * sc);
  }
  if (o.k === 'trader') {
    if (stilOk('haendler')) bspr(TRADER, cx - 80 * sc, cy - 215 * sc, 160 * sc, 240 * sc);
    else spr('y_house3', 0, cx - 64 * sc * 1.25, cy - 172 * sc * 1.25, 128 * sc * 1.25, 192 * sc * 1.25);
    plank(cx, cy - TS * 3.4, 'Händler', TS * .26);
    drawPawn('trader', Math.floor(clock * 8), cx + TS * 1.05, cy + TS * .1, -1, sc);
    return;
  }
  if (o.k === 'tent' || o.k === 'plot') {
    const a = VP.act && VP.act.type === 'build' && VP.act.o.id === o.id ? VP.act : null, k = builtAt(o);
    if (a) return drawSite(a.b, cx, cy, sc, a.t / a.dur);
    if (VP.act && VP.act.type === 'abriss' && VP.act.o.id === o.id) return drawSite(VP.act.b, cx, cy, sc, 1 - VP.act.t / VP.act.dur);   /* 1.16 */
    if (k) {
      bspr(bdef(k), cx - 64 * sc, cy - 172 * sc, 128 * sc, 192 * sc);
      if (BUILDINGS[k] && BUILDINGS[k].label) plank(cx, labelY(k, cy, sc), BUILDINGS[k].label, TS * .22);
      if (k === 'lager') plank(cx, labelY(k, cy, sc), 'Lager', TS * .22);
      if (k === 'schmiede') { plank(cx, labelY(k, cy, sc), 'Schmiede', TS * .22); if (Math.sin(clock * 5) > .6) { g.fillStyle = '#ffb347'; circle(cx - TS * .45 + Math.random() * 6, cy - TS * .5 - Math.random() * 10, 2.5 * sc); } }
      if (k === 'ziegelei') {
        plank(cx, labelY(k, cy, sc), 'Ziegelei', TS * .22);
        if (S.kiln.q) for (let i = 0; i < 4; i++) { const t = (clock * .5 + i / 4) % 1; g.fillStyle = `rgba(230,230,230,${(.6 * (1 - t)).toFixed(2)})`; circle(cx + TS * .55 + Math.sin(t * 6 + i) * 6 * sc, cy - TS * 2.2 - t * TS * 1.2, (5 + t * 10) * sc); }
      }
      return;
    }
    if (o.want) { g.save(); g.globalAlpha = .6; bspr(BUILDINGS[o.want], cx - 64 * sc, cy - 172 * sc, 128 * sc, 192 * sc); g.restore(); return; }   /* hier soll es hin */
    if (o.id === 'zelt') { drawTent(cx, cy, sc); plank(cx, cy - TS * 1.7, 'Zelt', TS * .22); return; }
    return o.k === 'tent' ? drawTent(cx, cy, sc) : drawPlot(o, cx, cy, sc);
  }
  if (o.k === 'chest') { drawChest(cx, cy, sc); plank(cx, cy - TS * .98, 'Kiste', TS * .2); return; }
  if (o.k === 'mine') { drawMineDoor(cx, cy, sc); plank(cx, cy - TS * 1.95, 'Mine', TS * .26); return; }
  if (o.k === 'castle') drawCastle(o, cx, cy, sc);
}
function drawVillage() {
  drawWater();
  const sc = TS / 64;
  drawGround(); drawWaterRocks();
  const items = VOBJ.map(o => ({o, d: o.y + 1}));
  for (const [k, x, y] of VDECO) if (!dekoWeicht(x, y)) items.push({deco: k, x, y, d: y + .5});
  for (const f of S.folk) { const w = FW[f.id]; if (w && !w.hidden) items.push({folk: f, w, d: w.fy + .98}); }
  if (BOAT) items.push({boat: true, d: BOAT.y});
  FUNDE.forEach((f, i) => { if (!S.funde.includes(i)) items.push({fund: f, d: f.y + .6}); });
  items.push({me: true, d: VP.fy + (VP.act && VP.act.type === 'tree' ? 1.01 : .99)});   /* 6.20.2: beim Fällen vor dem Baum, sonst verdecken Äste die Axt */
  items.push(...dekoItems(), ...hafenItems());
  items.sort((a, b) => a.d - b.d);
  drawGroundShade(items); drawSpots();
  for (const it of items) {
    if (it.o) { drawVObj(it.o); objTufts(it.o); continue; }
    if (it.folk) { drawFolk(it.folk, it.w, sc); continue; }
    if (it.zier) { drawDeko(it, sc); continue; }
    if (it.hafen) { drawHafen(sc); continue; }   /* 5.6 */
    if (it.boat) { drawBoat(sc); continue; }
    if (it.fund) { drawFund(it.fund, sc); continue; }
    if (it.deco) {
      const sx = it.x * TS - cam.ix, sy = it.y * TS - cam.iy;
      if (natDeco(it, sx, sy, sc)) continue;
      if (it.deco === 'sheep') spr('sheep', Math.floor(clock * 6 + it.x), sx - 64 * sc, sy - 84 * sc, 128 * sc, 128 * sc, it.x % 2 > 1);
      else if (it.deco === 'bush') spr('bush', Math.floor(clock * 6 + it.y), sx - 64 * sc, sy - 90 * sc, 128 * sc, 128 * sc);
      else spr('rock', 0, sx - 32 * sc, sy - 48 * sc, 64 * sc, 64 * sc);
      continue;
    }
    const [px, py] = vC(VP.fx, VP.fy), walking = VP.path.length > 0;
    if (VP.act) drawPawn(!figOk() ? 'p_axe' : VP.act.type === 'tree' ? 'p_chop' : VP.act.type === 'build' ? 'p_hammer' : 'p_axe', VP.act.type === 'build' || VP.act.type === 'abriss' ? VP.act.t * 9 : VP.act.t / VP.act.dur * (VP.act.type === 'tree' && figOk() ? 6 : 12), px, py - TS * .08, VP.dir, sc);
    else drawPawn(walking ? 'p_run' : 'p_idle', walking ? VP.walk * 12 : clock * 8, px, py - TS * .08, VP.dir, sc);
  }
  { const u = curGhost(); if (u && !u.ok) drawGhost(u, false); }
  drawFog();
  if (shipOn()) drawShip(sc);   /* 3.10: liegt südlich der Insel und soll auch im Nebel zu sehen sein */
  drawHausRinge(sc);   /* 2.25 */
}
