/* Schatzinsel – Bild zusammensetzen, Spielschleife und Start. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
function draw() {
  g.clearRect(0, 0, vw, vh);
  if (inMine()) { if (HANDY.matches) { g.fillStyle = '#1a2032'; g.fillRect(0, 0, vw, vh); } drawMine(); } else drawVillage();
  for (const p of parts) {
    g.globalAlpha = clamp(p.life * 2, 0, 1); g.fillStyle = p.c;
    if (p.scr) g.fillRect(vw / 2 + p.x * 40, vh * .5 + p.y * 40, 8, 8);
    else if (p.vil) { if (!inMine()) g.fillRect(p.x * TS - cam.ix, p.y * TS - cam.iy, p.s * TS, p.s * TS); }
    else if (inMine()) g.fillRect(p.x * T - cam.x, p.y * T - cam.y, p.s * T, p.s * T);
  }
  g.globalAlpha = 1;
  g.font = `700 ${Math.round(clamp(T * .38, 16, 22))}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const p of pops) {
    if (!!p.iso === inMine()) continue;
    const x = p.iso ? p.sx - cam.ix : p.x * T - cam.x, y = p.iso ? p.sy - cam.iy : p.y * T - cam.y;
    g.globalAlpha = clamp(p.life, 0, 1);
    g.lineWidth = 4; g.strokeStyle = 'rgba(30,18,8,.85)'; g.strokeText(p.text, x, y);
    g.fillStyle = p.c; g.fillText(p.text, x, y);
  }
  g.globalAlpha = 1;
  if (inMine()) drawOverlay();
  const dusk = asleep() ? 1 : clamp((DAY.played - (DAY_LIMIT - DUSK)) / DUSK, 0, 1);
  if (dusk > 0) {
    g.fillStyle = `rgba(255,120,40,${(.14 * Math.sin(dusk * Math.PI)).toFixed(3)})`; g.fillRect(0, 0, vw, vh);
    g.fillStyle = `rgba(16,18,58,${(dusk * .55).toFixed(3)})`; g.fillRect(0, 0, vw, vh);
    if (dusk > .7) { g.fillStyle = `rgba(255,255,230,${((dusk - .7) * 3).toFixed(3)})`; for (let i = 0; i < 40; i++) g.fillRect(hash(i, 1) * vw, hash(1, i) * vh * .5, 2, 2); }
  }
}

let last = performance.now(), hudT = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
  if (picking || !S) { requestAnimationFrame(frame); return; }
  if (zoomMine !== inMine()) resize();   /* 4.19: Dorf und Mine haben ihren eigenen Zoom */
  if ($('#panel').hidden) S.time += dt;
  if (asleep()) { if (DAY.date !== today()) wakeUp(); }
  else {
    if (DAY.date !== today()) { DAY = {date: today(), played: 0}; warned = 0; }
    DAY.played += dt;
    const left = DAY_LIMIT - DAY.played;
    if (left < DUSK && warned < 1) { warned = 1; toast('Die Sonne geht unter. Bald werden alle müde.'); }
    if (left < 60 && warned < 2) { warned = 2; toast('Noch eine Minute, dann ist Schlafenszeit.'); }
    if (left <= 0) openSleep();
  }
  update(dt); draw();
  hudT += dt; if (hudT > .3) { hudT = 0; hud(); }
  if ((dirty && clock - lastSave > 1) || clock - lastSave > 15) save();
  requestAnimationFrame(frame);
}

let looping = false;
function startLoop() { if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); } }
/* Start: Spieler laden (alter Spielstand wird Moritz), dann fragen, wer spielt */
/* Neue Version da? Die App vom Home-Bildschirm bleibt oft tagelang offen und lädt Änderungen sonst nicht.
   version.txt wird ohne Zwischenspeicher geholt; weicht sie ab, wird gespeichert und neu geladen (höchstens einmal pro Version). */
const VERSION = (document.querySelector('meta[name="schatzinsel-version"]') || {}).content || '?';
async function neueVersion() {
  try {
    const r = await fetch('version.txt?' + Date.now(), {cache: 'no-store'}); if (!r.ok) return;
    const v = (await r.text()).trim();
    if (!/^\w+$/.test(v) || v === VERSION || sessionStorage.getItem('schatzinsel-neu') === v) return;
    sessionStorage.setItem('schatzinsel-neu', v);
    if (ME && S && !picking) save();
    location.replace(location.pathname + '?v=' + v);
  } catch (e) {}
}
resize(); loadPlayers(); takeOldSave(); openPicker(); neueVersion();
const away = () => { if (ME && S && !picking) { save(); wolkeSchnell(); } sperren(); };
/* Spieler mit PIN: Wird die App verlassen oder das iPad gesperrt, ist die PIN beim Zurückkommen wieder nötig */
function sperren() { if (ME && ME.pin && frei === ME.id) { frei = null; if (!picking) { pause(); openPlayerPin(ME); } } }
addEventListener('pagehide', away);
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else { neueVersion(); if (SESSION) wolkeAbgleich(); } });
