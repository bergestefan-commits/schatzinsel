/* Schatzinsel – Kamera, Finger und Maus, Bewegung der Figuren. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ---------- Kamera und Eingabe ---------- */
/* 4.17: Am Handy liegen Ziel und Knöpfe über der Mine. So weit darf man unter die letzte Reihe schieben. */
const HANDY = matchMedia('(max-width:700px),(max-height:500px)');
const minePlatz = () => HANDY.matches ? Math.max(0, vh - Math.min($('#goal').getBoundingClientRect().top, $('#btns').getBoundingClientRect().top) / zoom) : 0;
function clampCam() {
  if (inMine()) { cam.x = clamp(cam.x, 0, W * T - vw); cam.y = clamp(cam.y, 0, Math.max(0, mineH() * T - vh + minePlatz())); }
  else {
    const ax = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi);
    cam.ix = ax(cam.ix, -TS, VW * TS - vw + TS);
    cam.iy = ax(cam.iy, -TS * 3, VH * TS - vh + TS * 1.5);
  }
}
function camTarget() {
  if (inMine()) return [P.fx * T + T / 2 - vw / 2, P.fy * T + T / 2 - vh * .48];
  return [VP.fx * TS + TS / 2 - vw / 2, VP.fy * TS + TS / 2 - vh * .52];
}
function snapCam() {
  if (!vw || !S) return;
  const [a, b] = camTarget();
  if (inMine()) { cam.x = a; cam.y = b; } else { cam.ix = a; cam.iy = b; }
  clampCam();
}
/* ---------- 4.19 Zoom ----------
   Die ganze Zeichnung wird um den Faktor zoom vergrößert: T und TS bleiben gleich, dafür ist der sichtbare Ausschnitt (vw, vh) kleiner oder größer.
   Dorf und Mine merken sich ihren Zoom getrennt, pro Gerät. */
const ZKEY = 'schatzinsel-zoom', ZMAX = 1.8;
let ZOOM = {dorf: 1, mine: 1}, zoom = 1, zoomMine = false;
try { Object.assign(ZOOM, JSON.parse(localStorage.getItem(ZKEY) || '{}')); } catch (e) {}
/* So weit heraus: im Dorf bis die ganze Insel zu sehen ist, in der Mine bis zur Hälfte */
const zoomMin = () => zoomMine ? .5 : clamp(Math.min(innerWidth / ((VW + 2) * TS), innerHeight / ((VH + 7) * TS)), .2, 1);
function setView() {
  zoomMine = !!S && inMine();
  T = Math.round(clamp(innerHeight / 13, 40, 64));
  TS = Math.round(clamp(Math.min(innerWidth / 17, innerHeight / 12), 44, 80));
  zoom = clamp(+ZOOM[zoomMine ? 'mine' : 'dorf'] || 1, zoomMin(), ZMAX);
  const d = window.devicePixelRatio || 1;
  dpr = d * zoom; vw = innerWidth / zoom; vh = innerHeight / zoom;
  const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  $('#zIn').disabled = zoom >= ZMAX - .001; $('#zOut').disabled = zoom <= zoomMin() + .001;
}
const camPos = () => inMine() ? [cam.x, cam.y] : [cam.ix, cam.iy];
function camSet(x, y) { if (inMine()) { cam.x = x; cam.y = y; } else { cam.ix = x; cam.iy = y; } clampCam(); }
/* Zoomen, sodass der Kartenpunkt (wx, wy) unter der Bildschirmstelle (px, py) liegt */
function zoomTo(z, px, py, wx, wy) {
  ZOOM[zoomMine ? 'mine' : 'dorf'] = clamp(z, zoomMin(), ZMAX); setView(); camSet(wx - px / zoom, wy - py / zoom);
}
const zoomSave = () => { try { localStorage.setItem(ZKEY, JSON.stringify(ZOOM)); } catch (e) {} };
function zoomStep(f, px = innerWidth / 2, py = innerHeight / 2) {
  if (!S) return;
  const [x, y] = camPos(), follow = cam.follow;
  zoomTo(zoom * f, px, py, x + px / zoom, y + py / zoom);
  if (follow) snapCam();
  zoomSave();
}
$('#zIn').addEventListener('click', () => zoomStep(1.35));
$('#zOut').addEventListener('click', () => zoomStep(1 / 1.35));
cv.addEventListener('wheel', e => { e.preventDefault(); zoomStep(Math.exp(-clamp(e.deltaY, -100, 100) * .002), e.clientX, e.clientY); }, {passive: false});

let down = null, pinch = null;
const finger = new Map();
const zwei = () => { const [a, b] = [...finger.values()]; return {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}; };
cv.addEventListener('pointerdown', e => {
  if (e.isPrimary) { finger.clear(); down = null; pinch = null; }   /* verlorene Finger vergessen */
  finger.set(e.pointerId, {x: e.clientX, y: e.clientY}); cv.setPointerCapture(e.pointerId);
  if (finger.size === 2 && S) {   /* zweiter Finger: zoomen statt tippen */
    const m = zwei(), [x, y] = camPos();
    pinch = {d: m.d, z: zoom, wx: x + m.x / zoom, wy: y + m.y / zoom}; down = null; cam.follow = false; return;
  }
  if (finger.size === 1) down = {id: e.pointerId, x: e.clientX, y: e.clientY, cx: camPos()[0], cy: camPos()[1], pan: false};
});
cv.addEventListener('pointermove', e => {
  const p = finger.get(e.pointerId);
  if (p) { p.x = e.clientX; p.y = e.clientY; }
  if (pinch) { if (finger.size >= 2) { const m = zwei(); zoomTo(pinch.z * m.d / pinch.d, m.x, m.y, pinch.wx, pinch.wy); } return; }
  /* 1.20: mit Maus oder Stift ohne Drücken: Umriss folgt dem Zeiger, grün oder rot */
  if (!down) { if (!finger.size && e.pointerType !== 'touch' && buildMode && !inMine() && !site) ghost = {...footAt((e.clientX / zoom + cam.ix) / TS, (e.clientY / zoom + cam.iy) / TS), until: Infinity}; return; }
  if (e.pointerId !== down.id) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (!down.pan && Math.hypot(dx, dy) > 12) { down.pan = true; cam.follow = false; }
  if (down.pan) camSet(down.cx - dx / zoom, down.cy - dy / zoom);
});
/* Nach dem Zoomen zählt der letzte Finger nicht als Tipp: erst wenn alle oben sind, geht es normal weiter */
function fingerWeg(e) {
  finger.delete(e.pointerId);
  if (pinch && !finger.size) { pinch = null; zoomSave(); }
}
cv.addEventListener('pointerup', e => { fingerWeg(e); if (down && e.pointerId === down.id) { if (!down.pan && !asleep()) (inMine() ? tapMine : tapVillage)(e.clientX / zoom, e.clientY / zoom); down = null; } });
cv.addEventListener('pointercancel', e => { fingerWeg(e); down = null; });
cv.addEventListener('pointerleave', () => { if (ghost && ghost.until === Infinity) ghost = null; });

function resize() { setView(); snapCam(); }
addEventListener('resize', resize);

/* ---------- Spielschleife ---------- */
function stepWalker(Q, dt, speed, onArrive) {
  const [nx, ny] = Q.path[0], dx = nx - Q.fx, dy = ny - Q.fy, d = Math.hypot(dx, dy), sp = speed * dt;
  Q.walk += dt;
  if (d <= sp) { Q.fx = Q.x = nx; Q.fy = Q.y = ny; Q.path.shift(); onArrive && onArrive(); }
  else { Q.fx += dx / d * sp; Q.fy += dy / d * sp; }
}
function update(dt) {
  if (!asleep()) { stepKiln(dt); stepFolk(dt); stepWork(dt); if ($('#panel').hidden) stepSchool(dt); stepFest(dt); stepStage(); stepOrders(); SHIP.t += dt; }
  if (inMine()) {
    if (P.act) { P.act.t += dt; if (P.act.t >= P.act.dur) finishAct(); }
    else if (P.path.length) {
      const dx = P.path[0][0] - P.fx; if (dx) P.dir = Math.sign(dx);
      stepWalker(P, dt, 6, () => { S.lo = Math.min(S.lo, P.x - 9); S.hi = Math.max(S.hi, P.x + 9); dirty = true; });
    } else if (P.pending) { const a = P.pending; P.pending = null; startAct(a); }
  } else {
    if (VP.act) {
      VP.act.t += dt;
      if ((VP.act.type === 'build' || VP.act.type === 'abriss') && (VP.act.dust -= dt) < 0) {
        VP.act.dust = .35; const o = VP.act.o;
        for (let i = 0; i < 5; i++) parts.push({vil: true, x: o.x + .1 + Math.random() * .8, y: o.y + .9, vx: (Math.random() - .5) * 2, vy: -1 - Math.random() * 2, c: i % 2 ? '#d9c39a' : '#a8743f', life: .5 + Math.random() * .3, s: .07});
      }
      if (VP.act.t >= VP.act.dur) finishVAct();
    }
    else if (VP.path.length) {
      const sd = VP.path[0][0] - VP.fx; if (Math.abs(sd) > .01) VP.dir = Math.sign(sd);
      stepWalker(VP, dt, 3, () => { dirty = true; fogStep(); });   /* 6.13: 3 statt 3,5, passend zu den Laufbildern */
    } else if (VP.pending) { const a = VP.pending; VP.pending = null; startVAct(a); }
  }
  if (cam.follow) {
    const [tx, ty] = camTarget(), k = 1 - Math.exp(-dt * 6);
    if (inMine()) { cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; } else { cam.ix += (tx - cam.ix) * k; cam.iy += (ty - cam.iy) * k; }
    clampCam();
  }
  if (!asleep()) stepEinsturz(dt);   /* 1.25: Einsturz in der Höhle */
  shakeCam(dt);
  for (const p of parts) { p.vy += 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const p of pops) { if (p.iso) p.sy -= dt * 40; else p.y -= dt * .9; p.life -= dt; }
  pops = pops.filter(p => p.life > 0);
}

function circle(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function rrect(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); }
function poly(pts, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill(); }
function plank(x, y, text, size) {
  g.font = `600 ${Math.round(size)}px Fredoka, system-ui`; const w = g.measureText(text).width + size * 1.2;
  g.fillStyle = '#7a4a26'; rrect(x - w / 2, y - size * .75, w, size * 1.5, 6);
  g.fillStyle = '#fbf3e2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
}
