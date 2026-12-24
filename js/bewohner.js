/* Schatzinsel – Bewohner: Wenn ein Haus fertig ist, kommt jemand mit dem Boot und zieht ein (höchstens 8 bis zur Burg).
   Moritz kann jedem Bewohner einen eigenen Namen geben. Bewohner laufen in der Nähe ihres Hauses herum.
   Gespeichert wird S.folk = [{id, n: Name, look: Farbe, home: Bauplatz-Id}]. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const FOLK_MAX = 8;                       /* bis zur Burg, danach FOLK_MAX_BURG (burg.js) */
const folkMax = () => castleDone() ? FOLK_MAX_BURG : FOLK_MAX;
const fullText = () => castleDone() ? 'Mehr als ' + FOLK_MAX_BURG + ' Bewohner passen nicht auf die Insel.' : 'Mehr als ' + FOLK_MAX + ' Bewohner ziehen erst ein, wenn du eine Burg hast.';
const BEDS = {haus: 1, steinhaus: 2};     /* so viele Bewohner passen in ein Haus */
const ARRIVE_WAIT = PREVIEW ? 4 : 12;     /* Sekunden im Dorf, bis das nächste Boot kommt */
const NAMES = ['Lotte', 'Paul', 'Mia', 'Jonas', 'Ida', 'Emil', 'Greta', 'Anton', 'Frieda', 'Karl', 'Lina', 'Oskar', 'Marta', 'Fritz',
  'Hanna', 'Theo', 'Ella', 'Bruno', 'Rosa', 'Kuno', 'Wilma', 'Ole', 'Tilda', 'Benno', 'Nele', 'Jakob', 'Lene', 'Hugo'];
/* Hemdfarben: das Blau der Figur wird umgefärbt (Grad auf dem Farbkreis) */
const LOOKS = [135, -105, 55, 105, -165, 170, 25, -60];
let FW = {}, BOAT = null, NEWCOMER = null, arriveT = 0;

const bedsAll = () => Object.values(S.build).reduce((a, k) => a + (BEDS[k] || 0), 0) + (castleDone() ? CASTLE_BEDS : 0);
const beds = () => Math.min(folkMax(), bedsAll());
const livesIn = id => S.folk.filter(f => f.home === id);
function freeHome() { for (const id in S.build) if (BEDS[S.build[id]] && livesIn(id).length < BEDS[S.build[id]]) return id; return castleDone() && livesIn('burg').length < CASTLE_BEDS ? 'burg' : null; }
const homeName = id => id === 'zelt' ? 'einem Zelt' : id === 'burg' ? 'deiner Burg' : BUILDINGS[S.build[id]] ? 'deinem ' + BUILDINGS[S.build[id]].n : 'deinem Haus';
function door(id) {
  const o = VOBJ.find(v => v.id === id);
  if (o) for (const [a, b] of [[o.x, o.y + 1], [o.x + 1, o.y], [o.x - 1, o.y], [o.x, o.y - 1]]) if (vwalk(a, b)) return [a, b];
  return [VSTART.x, VSTART.y];
}
const walker = (x, y) => ({x, y, fx: x, fy: y, path: [], dir: 1, walk: 0, wait: Math.random() * 3});
function resetFolk() {
  FW = {}; BOAT = null; NEWCOMER = null; arriveT = 0;
  for (const f of S.folk) FW[f.id] = walker(...door(f.home));
}
/* Anlegestelle: Strand im Süden beim Dorf, möglichst in der Mitte. Nur Spalten ohne neues Land darunter (1.34), sonst führe das Boot darüber. */
function landing() {
  let best = null;
  for (let x = 4; x <= 11; x++) for (let y = VH - 2; y > 0; y--) {
    if (!vland(x, y)) continue;
    if (y < OLDVH && vwalk(x, y) && vpath(vbfs(), x, y) && (!best || Math.abs(x - 8.5) < Math.abs(best[0] - 8.5))) best = [x, y];
    break;
  }
  return best || [VSTART.x, VSTART.y];
}
function suggestName() {
  const used = new Set([...S.folk.map(f => f.n.toLowerCase()), ...(ME ? [ME.name.toLowerCase()] : []), ...(NEWCOMER ? [NEWCOMER.n.toLowerCase()] : [])]);
  const free = NAMES.filter(n => !used.has(n.toLowerCase()));
  const list = free.length ? free : NAMES;
  return list[(Math.random() * list.length) | 0];
}

/* ---------- Ablauf: Boot kommt, Bewohner zieht ein, läuft herum ---------- */
function stepFolk(dt) {
  if (inMine() || picking) return;
  const calm = $('#panel').hidden;
  if (BOAT) {
    if (BOAT.out) { BOAT.y += dt * 1.6; if (BOAT.y > VH + 3) BOAT = null; }
    else if (BOAT.y > BOAT.ty) BOAT.y = Math.max(BOAT.ty, BOAT.y - dt * 1.6);
    else if (calm) { if (!NEWCOMER) NEWCOMER = {id: newId(), n: suggestName(), look: S.folk.length % LOOKS.length, home: freeHome()}; openWelcome(); }
  } else if (calm && !VP.act && !buildMode && !festOn() && S.folk.length < beds() && freeHome()) {
    arriveT += dt;
    if (arriveT > ARRIVE_WAIT) {
      arriveT = 0; const [lx, ly] = landing();
      BOAT = {x: lx + .5, y: ly + 11, ty: ly + 1.25, lx, ly};
      toast('Ein Boot kommt! Jemand möchte bei dir wohnen.');
    }
  }
  for (const f of S.folk) {
    const w = FW[f.id]; if (!w) continue;
    if (w.path.length) { const sd = w.path[0][0] - w.fx; if (Math.abs(sd) > .01) w.dir = Math.sign(sd); stepWalker(w, dt, w.job ? 2.4 : 1.8); }
    else if (festOn() ? (w.warte = null, festWalk(f, w)) : warteSteht(f, w, dt) || doWork(f, w, dt)) continue;
    else if ((w.wait -= dt) < 0) { w.wait = 2 + Math.random() * 5; wander(f, w); }
  }
}
/* Ein paar Schritte in der Nähe des eigenen Hauses */
function wander(f, w) {
  const [hx, hy] = door(f.home), prev = vbfs(w);
  for (let i = 0; i < 8; i++) {
    const x = hx + ((Math.random() * 7) | 0) - 3, y = hy + ((Math.random() * 5) | 0) - 2;
    const p = vwalk(x, y) && vpath(prev, x, y);
    if (p && p.length) { w.path = p.slice(0, 6); return; }
  }
}

/* ---------- Begrüßung und Name ---------- */
function openWelcome() {
  const f = NEWCOMER;
  openPanel(`<h2>Ein Boot ist da!</h2>
    <div class="row">${folkImg(f.look, 80)}<span class="nm">„Hallo! Ich heiße <b>${esc(f.n)}</b>. Darf ich in ${esc(homeName(f.home))} wohnen?“</span></div>
    <p>Du kannst einen anderen Namen aussuchen:</p>
    <div class="newwho"><input id="folkName" value="${esc(f.n)}" maxlength="14" autocomplete="off" autocapitalize="words"><button class="btn small soft" data-act="folkidee">Neuer Vorschlag</button></div>
    <button class="btn wide" data-act="folkok">Willkommen!</button>`);
}
function welcome() {
  const f = NEWCOMER; if (!f) return;
  const inp = $('#folkName'), n = cleanName(inp ? inp.value : '').slice(0, 14);
  f.n = n || f.n; NEWCOMER = null;
  if (!f.home || (!S.build[f.home] && f.home !== 'burg')) f.home = freeHome() || 'zelt';
  if (f.home === 'zelt' && !S.camp) S.camp = campPlatz();
  S.folk.push(f); S.stats.folk = (S.stats.folk || 0) + 1;
  const w = FW[f.id] = walker(BOAT ? BOAT.lx : VSTART.x, BOAT ? BOAT.ly : VSTART.y);
  const [hx, hy] = door(f.home); w.path = vpath(vbfs(w), hx, hy) || []; w.wait = 3;
  if (BOAT) BOAT.out = true;
  $('#panel').hidden = true; confetti();
  toast(f.n + ' wohnt jetzt bei dir! Gib ' + f.n + ' unter „Bewohner“ einen Beruf.');
  rebuildObjs(); dirty = true; checkTasks(); hud();
}
function openFolk(f) {
  openPanel(`<h2>${esc(f.n)}</h2>
    <div class="row">${folkImg(f.look, 80)}<span class="nm">„Ich wohne in ${esc(homeName(f.home))}. ${f.learn ? 'Ich lerne gerade in der Schule.' : ''}${JOBS[f.job] ? 'Ich bin ' + JOBS[f.job].n + (f.skill ? ' und schon Meister' : '') + '.' + (f.pause ? ' Ich mache Pause, bis ich Gehalt bekomme.' : '') : 'Hast du Arbeit für mich?'}${missing(f).length ? ' ' + missing(f).map(q => q.k === 'essen' ? 'Ich habe Hunger!' : q.k === 'spass' ? 'Ich möchte spielen!' : q.k === 'schule' ? 'Ich möchte etwas lernen!' : q.k === 'dach' ? 'Ich möchte wieder in einem Haus wohnen!' : '').join(' ') : ''}“</span></div>
    <p>${needsHtml(f)}</p>
    ${JOBS[f.job] && JOBS[f.job].make && working(f) && werkFehlt(f) ? '<p>' + werkFehlt(f) + '</p>' : ''}
    ${vorratHtml(f)}
    ${wzHtml(f)}
    <button class="btn small" data-act="folklist">Alle Bewohner und Berufe</button>
    <h3>Name ändern</h3>
    <div class="newwho"><input id="folkName" value="${esc(f.n)}" maxlength="14" autocomplete="off" autocapitalize="words"><button class="btn small" data-act="folkname:${esc(f.id)}">Speichern</button></div>`);
}
function houseText(id) {
  const names = livesIn(id).map(f => f.n);
  if (names.length) return 'Hier ' + (names.length > 1 ? 'wohnen ' + names.join(' und ') : 'wohnt ' + names[0]) + '.';
  return S.folk.length >= folkMax() ? fullText() : 'Ein schönes Haus! Bald zieht hier jemand ein.';
}
/* Knöpfe in den Fenstern; gibt true zurück, wenn der Knopf hierher gehört */
function folkAct(a) {
  if (a === 'folkok') { welcome(); return true; }
  if (a === 'folkidee') { if (NEWCOMER) { NEWCOMER.n = suggestName(); openWelcome(); } return true; }
  if (a.startsWith('folkname:')) {
    const f = S.folk.find(x => x.id === a.slice(9)), n = cleanName($('#folkName').value).slice(0, 14);
    if (f && n) { f.n = n; dirty = true; toast('Neuer Name: ' + n + '!'); openFolk(f); }
    return true;
  }
  return false;
}

/* ---------- Tippen und Zeichnen ---------- */
function folkAt(sx, sy) {
  for (const f of S.folk) {
    const w = FW[f.id]; if (!w || w.hidden) continue;
    const [px, py] = vC(w.fx + warteOrt(f, w).dx, w.fy);
    if (Math.abs(sx - px) < TS * .42 && sy > py - TS * 1.05 && sy < py + TS * .1) return f;
  }
  return null;
}
/* Figuren in anderen Hemdfarben: der Streifen mit den Figuren wird einmal pro Farbe umgefärbt */
const LOOKCV = {}, LOOK_Y0 = 1292, LOOK_H = 318;
function lookCanvas(look) {
  if (LOOKCV[look]) return LOOKCV[look];
  const c = document.createElement('canvas'); c.width = 2048; c.height = LOOK_H;
  const x = c.getContext('2d'); x.drawImage(ART, 0, LOOK_Y0, 2048, LOOK_H, 0, 0, 2048, LOOK_H);
  try {
    const d = x.getImageData(0, 0, 2048, LOOK_H), p = d.data, shift = LOOKS[look % LOOKS.length];
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
      if (dd < .12 || mx !== b) continue;
      let s = dd / (1 - Math.abs(2 * l - 1)); if (s < .2 || l > .75) continue; s = Math.min(1, s * 1.7);
      let h = 60 * ((r - gg) / dd + 4); if (h < 190 || h > 250) continue;
      h = (h + shift + 360) % 360;
      const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
      const [a1, a2, a3] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
      p[i] = (a1 + m) * 255; p[i + 1] = (a2 + m) * 255; p[i + 2] = (a3 + m) * 255;
    }
    x.putImageData(d, 0, 0);
  } catch (e) {}
  return (LOOKCV[look] = c);
}
function drawPawnLook(k, f, x, y, dir, sc, look) {
  if (figPawnLook(k, f, x, y, dir, sc, look)) return;   /* 6.5: neue Figuren (figuren.js) */
  if (!artReady) return;
  const a = ATLAS[k], w = 128 * sc, h = 104 * sc, sx = a[0] + (((f | 0) % a[4]) + a[4]) % a[4] * a[2];
  const dx = Math.round(x - w / 2), dy = Math.round(y - 95 * sc);
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(x, y - sc * 2, 20 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill(); }
  const src = lookCanvas(look);
  if (dir < 0) { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(src, sx, a[1] - LOOK_Y0, a[2], a[3], 0, 0, w, h); g.restore(); }
  else g.drawImage(src, sx, a[1] - LOOK_Y0, a[2], a[3], dx, dy, w, h);
}
const folkUrls = {};
function folkImg(look, w) {
  const neu = figFolkImg(look, w); if (neu) return neu;   /* 6.5 */
  if (!artReady) return '';
  if (!folkUrls[look]) {
    const a = ATLAS.p_idle, c = document.createElement('canvas'); c.width = 80; c.height = 80;
    c.getContext('2d').drawImage(lookCanvas(look), a[0] + 24, a[1] - LOOK_Y0 + 15, 80, 80, 0, 0, 80, 80);
    folkUrls[look] = c.toDataURL();
  }
  return `<img src="${folkUrls[look]}" width="${w}" alt="" style="image-rendering:pixelated;flex:none">`;
}
function drawFolk(f, w, sc) {
  const [px, py] = vC(w.fx + warteOrt(f, w).dx, w.fy), walking = w.path.length > 0, s = sc * .9;
  if (w.ph === 'chop' && w.t > 0 && !walking) drawPawnLook('p_axe', clock * 9 + f.look, px, py - TS * .08, w.dir, s, f.look);
  else if (w.ph === 'atwork' && f.job === 'bauer' && !walking) drawPawnLook(figOk() && STIL.fig_sense.ok ? 'p_sense' : 'p_pick', clock * (figOk() && STIL.fig_sense.ok ? 3.6 : 6) + f.look, px, py - TS * .08, w.dir, s, f.look);
  else drawPawnLook(walking ? 'p_run' : 'p_idle', walking ? w.walk * 12 : clock * 8 + f.look, px, py - TS * .08, w.dir, s, f.look);
  drawCarry(f, w, px, py, s);
  g.font = `600 ${Math.round(TS * .2)}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(30,18,8,.7)'; g.strokeText(f.n, px, py - TS * 1.05);
  g.fillStyle = '#fff'; g.fillText(f.n, px, py - TS * 1.05);
  if (f.skill) { const tw = g.measureText(f.n).width; g.fillStyle = '#ffcc33'; g.strokeText('★', px - tw / 2 - TS * .14, py - TS * 1.05); g.fillText('★', px - tw / 2 - TS * .14, py - TS * 1.05); }
  drawWzZeichen(f, px, py);   /* 2.9 */
  drawNeedBubble(f, px, py, s);
  drawWarteBlase(f, w, px, py);
  const l = !festOn() && lieferung(f);
  if (l) drawRing(px, py - TS * 1.34, TS * .15, l);   /* 2.25 */
}
/* Kleines Segelboot (selbst gezeichnet), auf dem Hinweg mit dem neuen Bewohner an Bord */
function drawBoat(sc) {
  const cx = BOAT.x * TS - cam.ix, cy = BOAT.y * TS - cam.iy + Math.sin(clock * 2.5) * 2 * sc;
  g.lineJoin = 'round'; g.lineWidth = 2.5 * sc; g.strokeStyle = INK;
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx, cy + 2 * sc, 40 * sc, 7 * sc, 0, 0, Math.PI * 2); g.fill();
  if (gebBoat(cx, cy, sc, BOAT.out ? null : () => drawPawnLook('p_idle', clock * 8, cx + 6 * sc, cy - 10 * sc, -1, sc * .62, S.folk.length % LOOKS.length))) return;
  if (!BOAT.out) drawPawnLook('p_idle', clock * 8, cx + 8 * sc, cy - 10 * sc, -1, sc * .8, S.folk.length % LOOKS.length);
  g.fillStyle = '#8a5a34'; g.beginPath(); g.moveTo(cx - 36 * sc, cy - 16 * sc); g.lineTo(cx + 36 * sc, cy - 16 * sc); g.lineTo(cx + 24 * sc, cy); g.lineTo(cx - 24 * sc, cy); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#6e4426'; g.fillRect(cx - 30 * sc, cy - 12 * sc, 60 * sc, 3 * sc);
  g.fillStyle = '#5b3a22'; g.fillRect(cx - 14 * sc, cy - 70 * sc, 4 * sc, 56 * sc); g.strokeRect(cx - 14 * sc, cy - 70 * sc, 4 * sc, 56 * sc);
  g.fillStyle = '#fbf3e2'; g.beginPath(); g.moveTo(cx - 9 * sc, cy - 68 * sc); g.lineTo(cx - 9 * sc, cy - 22 * sc); g.lineTo(cx - 44 * sc, cy - 22 * sc); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#c8412e'; g.beginPath(); g.moveTo(cx - 12 * sc, cy - 70 * sc); g.lineTo(cx + 4 * sc, cy - 76 * sc); g.lineTo(cx - 12 * sc, cy - 80 * sc); g.fill();
}
