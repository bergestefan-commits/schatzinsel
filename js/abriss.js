/* Schatzinsel – Gebäude abreißen (1.16). Gebäude antippen, im Fenster unten „Abreißen“, nachfragen, dann reißt die Figur ab.
   Zurück gibt es die Hälfte des Baumaterials, keine Taler. Dein eigenes Haus und die Burg bleiben stehen.
   Bewohner ohne Bett wohnen im Zelt (f.home = 'zelt'), bis wieder ein Haus frei ist.
   Geändert wird der Spielstand erst, wenn die Figur fertig ist.
   Gespeichert: S.camp = [x, y] Platz des Zelts, S.umzug = {ding: Anzahl} in der Kiste, was schon einmal gezählt wurde,
   S.stats.down zählt Abrisse. Alte Spielstände brauchen nichts Neues.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const CAMP = 'zelt';
const abreissbar = id => id !== 'home' && !!BUILDINGS[S.build[id]];
const zeltler = () => S.folk.filter(f => f.home === CAMP);
const aufzaehlen = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1] : a[0];
const abrissKnopf = id => abreissbar(id) ? `<p><button class="btn small soft" data-act="abriss?:${id}">Abreißen</button></p>` : '';
/* OFFEN = das angetippte Gebäude (1.35: Werkstätten gibt es mehrfach) */
let OFFEN = null;
const anzahl = k => Object.values(S.build).filter(b => b === k).length;
const abrissKnopfVon = k => abrissKnopf(S.build[OFFEN] === k ? OFFEN : Object.keys(S.build).find(id => S.build[id] === k));

/* Feld, Brunnen, Bäckerei, Fischerhütte: bisher nur ein Satz beim Antippen, jetzt ein kleines Fenster */
for (const k of ['feld', 'fischer', 'baecker', 'brunnen']) OPEN[k] = o => openGebaeude(o.id);
function openGebaeude(id) {
  const b = BUILDINGS[S.build[id]];
  openPanel(`<h2>${b.n}</h2><div class="row">${bimg(b, 56)}<span class="nm">${esc(buildText(id))}</span></div>${S.build[id] === 'baecker' ? baeckerInfo() : ''}${abrissKnopf(id)}`);
}

/* Die Hälfte vom Material, abgerundet. weg = was ohne Lager nicht mehr hineinpasst */
function abrissRueck(k) {
  const cost = BUILDINGS[k].cost, cap = k !== 'lager' && hasLager() ? Infinity : MAT_CAP;
  const have = {holz: S.wood, stein: S.stone, bretter: S.bretter || 0}, zurueck = {}, weg = {};
  for (const m of ['holz', 'bretter', 'stein', 'ziegel']) {
    const n = Math.floor((cost[m] || 0) / 2); if (!n) continue;
    const passt = m in have ? Math.max(0, Math.min(n, cap - have[m])) : n;
    if (passt) zurueck[m] = passt;
    if (n > passt) weg[m] = n - passt;
  }
  return {zurueck, weg};
}
const mengen = c => Object.keys(c).map(m => c[m] + ' ' + CNAME[m]).join(', ');

/* Was sich ändert, als kurze Sätze für die Nachfrage */
function abrissFolgen(id) {
  const k = S.build[id], out = [];
  if (BEDS[k]) {
    const l = livesIn(id);
    if (l.length) {
      const frei = Object.keys(S.build).filter(h => h !== id && BEDS[S.build[h]]).reduce((a, h) => a + Math.max(0, BEDS[S.build[h]] - livesIn(h).length), 0) +
        (castleDone() ? Math.max(0, CASTLE_BEDS - livesIn('burg').length) : 0);
      const namen = aufzaehlen(l.map(f => f.n)), ins = Math.max(0, l.length - frei);
      out.push(!ins ? namen + (l.length > 1 ? ' ziehen' : ' zieht') + ' in ein anderes Haus.'
        : ins === l.length ? namen + (l.length > 1 ? ' ziehen' : ' zieht') + ' ins Zelt, bis wieder ein Haus frei ist.'
        : 'Einer zieht in ein anderes Haus, einer ins Zelt.');
    }
  }
  if (k === 'lager') out.push(Object.keys(ITEMS).some(i => S.store[i]) ? 'Deine Schätze liegen dann in der Ertragskiste vor der Mine.' : 'Die Ertragskiste steht wieder vor der Mine.',
    'Ohne Lager passen nur noch ' + MAT_CAP + ' von jedem Material.');
  const j = Object.keys(JOBS).find(j => JOBS[j].at === k);
  if (j && jobUsed(j) > jobSlots(j) - 1) out.push('Ein ' + JOBS[j].n + ' hat dann keine Arbeit mehr.');
  if (k === 'ziegelei' && anzahl(k) === 1 && S.kiln.q) out.push('Du bekommst ' + 2 * S.kiln.q + ' Lehm und ' + S.kiln.q + ' Kohle aus dem Ofen zurück.');
  if (k === 'schule' && S.folk.some(f => f.learn)) out.push('Wer gerade lernt, hört auf. Du bekommst die Taler zurück.');
  if (k === 'brunnen') out.push('Deine Bewohner haben dann weniger Spaß.');
  if (k === 'schmiede' && anzahl(k) === 1) out.push('Dann kannst du nicht mehr schmieden.');
  return out;
}
function openAbriss(id) {
  if (!abreissbar(id)) return;
  const b = BUILDINGS[S.build[id]], {zurueck, weg} = abrissRueck(S.build[id]);
  openPanel(`<h2>${b.n} abreißen?</h2>
    <div class="row">${bimg(b, 56)}<span class="nm">Du bekommst zurück: <b>${mengen(zurueck) || 'nichts'}</b>.${Object.keys(weg).length ? `<small>Kein Platz für ${mengen(weg)}. Das geht verloren.</small>` : ''}<small>Taler gibt es nicht zurück.</small></span></div>
    ${abrissFolgen(id).map(t => `<p>${esc(t)}</p>`).join('')}
    <button class="btn wide" data-act="abriss!:${id}">Ja, abreißen</button>
    <button class="btn wide soft" data-act="start">Nein, behalten</button>`);
}
function startAbriss(id) {
  const o = VOBJ.find(v => v.id === id);
  if (!o || !abreissbar(id) || VP.act) return;
  $('#panel').hidden = true;
  if (buildMode) setBuildMode(false);
  VP.path = []; VP.pending = null;
  VP.act = {type: 'abriss', o, b: BUILDINGS[S.build[id]], t: 0, dur: BUILD_TIME, dust: 0};
}

/* In die Kiste legen, was schon einmal als gesammelt gezählt wurde (Lager weg, Kohle aus dem Ofen) */
function inKiste(k, n) {
  if (!n) return;
  S.chest[k] = (S.chest[k] || 0) + n; S.umzug = S.umzug || {}; S.umzug[k] = (S.umzug[k] || 0) + n;
}
/* Wie viel von n Sachen aus der Kiste ist neu und darf noch gezählt werden? */
function neuAusKiste(k, n) {
  const alt = Math.min(n, (S.umzug && S.umzug[k]) || 0);
  if (alt) { S.umzug[k] -= alt; if (!S.umzug[k]) delete S.umzug[k]; }
  return n - alt;
}

function finishAbriss(a) {
  const id = a.o.id, k = S.build[id];
  if (!abreissbar(id)) return;
  const {zurueck} = abrissRueck(k), bewohner = livesIn(id), [cx, cy] = objFoot(a.o), platz = [a.o.x, a.o.y];
  delete S.build[id]; delete S.spots[id];
  S.wood += zurueck.holz || 0; S.stone += zurueck.stein || 0; S.brick += zurueck.ziegel || 0; S.bretter = (S.bretter || 0) + (zurueck.bretter || 0);
  for (const m in zurueck) zaehle(m, 'g', zurueck[m]);
  if (k === 'lager') for (const i in ITEMS) if (S.store[i]) { inKiste(i, S.store[i]); delete S.store[i]; }
  if (k === 'ziegelei' && !anzahl(k)) {   /* der Ofen wird nur mit der letzten Ziegelei geleert */
    const q = S.kiln.q;
    S.clay += 2 * q; if (hasLager()) S.store.kohle = (S.store.kohle || 0) + q; else inKiste('kohle', q);
    S.kiln = {q: 0, t: 0};
  }
  if (k === 'schule') for (const f of S.folk) if (f.learn) { const n = f.fee || 20; f.learn = 0; delete f.fee; S.money += n; const d = heute('konto'); if (d.schule >= n) d.schule -= n; }
  const j = Object.keys(JOBS).find(j => JOBS[j].at === k);
  if (j) for (const f of S.folk.filter(f => f.job === j).slice(jobSlots(j))) { f.job = ''; delete WT[f.id]; }
  /* Bewohner: erst in ein freies Bett, sonst ins Zelt */
  for (const f of bewohner) f.home = CAMP;
  for (const f of bewohner) { const h = freeHome(); if (h) f.home = h; }
  if (zeltler().length && !S.camp) S.camp = campPlatz() || platz;
  S.stats.down = (S.stats.down || 0) + 1; dirty = true;
  rebuildObjs();
  for (const f of bewohner) heimgehen(f);
  ipop(cx, cy - TS * 1.5, Object.keys(zurueck).length ? '+' + mengen(zurueck) : 'Weg!', '#e0b07a');
  toast(a.b.n + ' ist abgerissen.' + (zeltler().length ? ' Baue ein Haus, dann muss niemand im Zelt wohnen.' : ''));
  checkTasks(); hud();
}
/* Freier Platz für das Zelt, möglichst nah an der Anlegestelle im Süden */
function campPlatz() {
  if (buildMode) return null;
  findSpots(1, 1);
  const [lx, ly] = landing(), d = ([x, y]) => (x - lx) ** 2 + (y - ly + 2) ** 2;
  const best = ANCH.slice().sort((a, b) => d(a) - d(b))[0];
  okSpots = new Set(); ANCH = [];
  return best || null;
}
function heimgehen(f) {
  const w = FW[f.id]; if (!w) return;
  const [hx, hy] = door(f.home);
  w.job = null; w.ph = null; w.hidden = false; w.t = 0; w.path = vpath(vbfs(w), hx, hy) || []; w.wait = 3;
}
/* Ein Haus ist fertig: Zuerst ziehen die Leute aus dem Zelt ein, erst danach kommt wieder ein Boot */
function einziehen() {
  const rein = [];
  for (const f of zeltler()) { const h = freeHome(); if (!h) break; f.home = h; rein.push(f); }
  if (!zeltler().length) delete S.camp;
  if (!rein.length) return;
  dirty = true; rebuildObjs();
  for (const f of rein) heimgehen(f);
  toast(aufzaehlen(rein.map(f => f.n)) + (rein.length > 1 ? ' ziehen' : ' zieht') + ' aus dem Zelt ins Haus.');
}

function abrissAct(a) {
  if (a.startsWith('abriss?:')) { openAbriss(a.slice(8)); return true; }
  if (a.startsWith('abriss!:')) { startAbriss(a.slice(8)); return true; }
  return false;
}
