/* Schatzinsel – Bedürfnisse (3.2), Essen (3.3) und Laune (3.4).
   Bedürfnisse: Dach (immer erfüllt, jeder hat ein Bett), Essen ab Stufe 3, Spaß ab Stufe 4 (Brunnen). Die Schule (3.5) hängt sich in NEEDS ein.
   Essen: Feld + Bauer, Fischerhütte + Fischer, Bäckerei + Bäcker. Pro Gebäude arbeitet ein Bewohner. Brot gibt es auch beim Händler.
   Am Zahltag isst jeder Bewohner EAT Essen. Wer nichts bekommt, hat Hunger bis zum nächsten Zahltag. Niemand zieht weg.
   Laune: alles erfüllt = fröhlich (arbeitet schneller), eines fehlt = zufrieden, mehr fehlt = mürrisch (arbeitet langsamer).
   Gespeichert: S.food (Vorrat), f.hungry. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const EAT = 2, FOOD_GIFT = 10;
/* Selbst gezeichnet (passend zu Tiny Swords): Feld und Brunnen. x = Zeichenfläche, (cx, cy) = Fußpunkt Mitte unten, sc = Maßstab */
function drawField(x, cx, cy, sc) {
  const w = 54 * sc, top = cy - 62 * sc;
  x.lineJoin = 'round'; x.lineWidth = 2.5 * sc; x.strokeStyle = INK;
  x.fillStyle = '#8a5a34'; x.fillRect(cx - w, top, w * 2, 56 * sc); x.strokeRect(cx - w, top, w * 2, 56 * sc);
  for (let r = 0; r < 4; r++) {
    const y = top + 10 * sc + r * 13 * sc;
    x.fillStyle = '#6e4426'; x.fillRect(cx - w + 4 * sc, y + 4 * sc, w * 2 - 8 * sc, 3 * sc);
    for (let i = 0; i < 7; i++) {
      const sx = cx - w + 10 * sc + i * 14.5 * sc, sway = Math.sin(clock * 2 + i + r) * 1.5 * sc;
      x.fillStyle = '#5f9c3a'; x.fillRect(sx - 1 * sc, y - 4 * sc, 2 * sc, 9 * sc);
      x.fillStyle = '#f0c35a'; x.beginPath(); x.ellipse(sx + sway, y - 6 * sc, 3 * sc, 5 * sc, 0, 0, Math.PI * 2); x.fill();
    }
  }
  x.fillStyle = '#b5824a';
  for (const px of [cx - w - 3 * sc, cx + w - 3 * sc]) { x.fillRect(px, top - 8 * sc, 6 * sc, 64 * sc); x.strokeRect(px, top - 8 * sc, 6 * sc, 64 * sc); }
}
function drawWell(x, cx, cy, sc) {
  x.lineJoin = 'round'; x.lineWidth = 2.5 * sc; x.strokeStyle = INK;
  x.fillStyle = 'rgba(22,28,46,.22)'; x.beginPath(); x.ellipse(cx, cy - 2 * sc, 46 * sc, 10 * sc, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#9a9a9a'; x.beginPath(); x.ellipse(cx, cy - 18 * sc, 42 * sc, 16 * sc, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillRect(cx - 42 * sc, cy - 18 * sc, 84 * sc, 12 * sc); x.beginPath(); x.ellipse(cx, cy - 6 * sc, 42 * sc, 14 * sc, 0, 0, Math.PI); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(cx - 42 * sc, cy - 18 * sc); x.lineTo(cx - 42 * sc, cy - 6 * sc); x.moveTo(cx + 42 * sc, cy - 18 * sc); x.lineTo(cx + 42 * sc, cy - 6 * sc); x.stroke();
  x.fillStyle = '#4fb8d6'; x.beginPath(); x.ellipse(cx, cy - 19 * sc, 34 * sc, 11 * sc, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7d7d85'; x.fillRect(cx - 6 * sc, cy - 52 * sc, 12 * sc, 34 * sc); x.strokeRect(cx - 6 * sc, cy - 52 * sc, 12 * sc, 34 * sc);
  x.beginPath(); x.ellipse(cx, cy - 52 * sc, 14 * sc, 5 * sc, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = 'rgba(200,240,255,.9)';
  for (let i = 0; i < 6; i++) { const t = (clock * 1.3 + i / 6) % 1, a = i / 6 * Math.PI * 2; x.beginPath(); x.arc(cx + Math.cos(a) * 22 * sc * t, cy - 58 * sc + 40 * sc * t * t - 14 * sc * t, 2.5 * sc, 0, Math.PI * 2); x.fill(); }
}
Object.assign(BUILDINGS, {
  feld: {n: 'Feld', d: 'Hier wächst Korn. Ein Bauer macht daraus Essen.', draw: drawField, size: [2, 2], stage: 3, cost: {holz: 20, stein: 10, taler: 60}},
  fischer: {n: 'Fischerhütte', d: 'Ein Fischer fängt hier Fische fürs Dorf.', spr: 'b_house1', tint: 'rgba(40,120,210,.35)', label: 'Fischer', art: 'eine', stage: 3, cost: {holz: 30, stein: 10, taler: 60}},
  baecker: {n: 'Bäckerei', d: 'Ein Bäcker backt hier viel Brot. Das macht am meisten satt.', spr: 'b_house3', tint: 'rgba(235,165,40,.4)', label: 'Bäckerei', art: 'eine', size: [2, 1], stage: 4, cost: {holz: 20, stein: 30, ziegel: 20, taler: 200}},
  brunnen: {n: 'Brunnen', d: 'Hier spielen deine Bewohner. Das macht allen Spaß!', draw: drawWell, stage: 4, once: true, cost: {stein: 40, ziegel: 10, taler: 150}}
});
Object.assign(JOBS, {
  bauer: {n: 'Bauer', d: 'Arbeitet auf dem Feld. Bringt alle 25 Sekunden 1 Essen.', pay: 4, every: 25, food: 1, at: 'feld'},
  fischer: {n: 'Fischer', d: 'Arbeitet in der Fischerhütte. Bringt alle 20 Sekunden 1 Essen.', pay: 4, every: 20, food: 1, at: 'fischer'},
  baecker: {n: 'Bäcker', d: 'Arbeitet in der Bäckerei. Bringt alle 15 Sekunden 1 Essen.', pay: 6, every: 15, food: 1, at: 'baecker'}
});
MATBUY.essen = {n: 'Brot', c: '#d9a05b', p: 2, d: 'Macht deine Bewohner satt. Selbst machen ist billiger.', get: () => S.food, add: n => { S.food += n; }, from: 3, nocap: true};
const einB = k => (BUILDINGS[k].art || 'ein') + ' ' + BUILDINGS[k].n;
const hasBrunnen = () => Object.values(S.build).includes('brunnen');
/* Wie viele Bewohner können einen Beruf haben? Berufe mit Gebäude: einer pro Gebäude */
const jobSlots = k => JOBS[k].at ? Object.values(S.build).filter(b => b === JOBS[k].at).length : Infinity;
const jobUsed = k => S.folk.filter(f => f.job === k).length;
const jobShown = k => !JOBS[k].at || stageOf() >= (JOBS[k].from || BUILDINGS[JOBS[k].at].stage || 1);

/* ---------- Bedürfnisse und Laune ---------- */
const NEEDS = [
  {k: 'dach', n: 'Dach', from: 1, ok: f => f.home !== 'zelt', no: 'Wohnt im Zelt. Baue ein Haus!'},
  {k: 'essen', n: 'Essen', from: 3, ok: f => !f.hungry, no: 'Hat Hunger'},
  {k: 'spass', n: 'Spaß', from: 4, ok: () => hasBrunnen(), no: 'Möchte spielen. Baue einen Brunnen!'}
];
const needsOf = f => NEEDS.filter(q => stageOf() >= q.from);
const missing = f => needsOf(f).filter(q => !q.ok(f));
/* Laune: [Farbe, Wort, Tempo] – Tempo < 1 heißt schneller */
function laune(f) {
  const m = missing(f).length;
  return m === 0 ? ['#3d9a4a', 'Fröhlich', .8] : m === 1 ? ['#c9a35c', 'Zufrieden', 1] : ['#d0702e', 'Mürrisch', 1.4];
}
const pace = f => laune(f)[2] * (typeof skillPace === 'function' ? skillPace(f) : 1);

/* Am Zahltag: jeder isst EAT Essen, solange Vorrat da ist */
function feed() {
  if (stageOf() < 3 || !S.folk.length) return '';
  const hungry = [];
  let ate = 0;
  for (const f of S.folk) {
    if (S.food >= EAT) { S.food -= EAT; ate += EAT; zaehle('essen', 'v', EAT); f.hungry = false; }
    else { f.hungry = true; hungry.push(f.n); }
  }
  S.stats.ate = (S.stats.ate || 0) + ate;
  return hungry.length ? 'Nicht genug Essen! ' + hungry.join(' und ') + (hungry.length > 1 ? ' haben' : ' hat') + ' Hunger. ' : 'Alle essen sich satt. ';
}
function foodPop(f, j) {
  if (inMine()) return;
  const o = jobHome(f); if (!o) return;
  const [px, py] = objFoot(o);
  ipop(px, py - TS * 2.2, '+' + j.food + ' Essen', '#f0c35a');
}
/* Das Gebäude, in dem ein Bewohner arbeitet (der zweite Bauer auf dem zweiten Feld usw.) */
function jobHome(f) {
  const j = JOBS[f.job]; if (!j || !j.at) return null;
  const list = VOBJ.filter(o => builtAt(o) === j.at), i = S.folk.filter(x => x.job === f.job).indexOf(f);
  return list[Math.max(0, i) % Math.max(1, list.length)] || null;
}
/* Kleine Bilder für Bedürfnisse: im Dorf über dem Kopf und in den Fenstern */
function needIcon(x, k, cx, cy, s) {
  x.lineJoin = 'round'; x.lineWidth = 1.6 * s; x.strokeStyle = INK;
  if (k === 'essen') {
    x.fillStyle = '#d9a05b'; x.beginPath(); x.ellipse(cx, cy, 7 * s, 4.5 * s, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); for (const d of [-3, 0, 3]) { x.moveTo(cx + d * s - 1 * s, cy - 3 * s); x.lineTo(cx + d * s + 1 * s, cy + 1 * s); } x.stroke();
  } else if (k === 'spass') {
    x.fillStyle = '#e0284f'; x.beginPath(); x.arc(cx, cy, 6 * s, 0, Math.PI * 2); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.fillRect(cx - 6 * s, cy - 1.2 * s, 12 * s, 2.4 * s);
  } else if (k === 'schule') {
    x.fillStyle = '#2f6fe4'; x.fillRect(cx - 7 * s, cy - 5 * s, 14 * s, 10 * s); x.strokeRect(cx - 7 * s, cy - 5 * s, 14 * s, 10 * s);
    x.fillStyle = '#fff'; x.fillRect(cx - 5 * s, cy - 3 * s, 4 * s, 6 * s); x.fillRect(cx + 1 * s, cy - 3 * s, 4 * s, 6 * s);
  } else {
    x.fillStyle = '#c8412e'; x.beginPath(); x.moveTo(cx - 7 * s, cy); x.lineTo(cx, cy - 6 * s); x.lineTo(cx + 7 * s, cy); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#e8cf8f'; x.fillRect(cx - 5 * s, cy, 10 * s, 6 * s); x.strokeRect(cx - 5 * s, cy, 10 * s, 6 * s);
  }
}
const needUrls = {};
function needImg(k, ok) {
  const key = k + ok;
  if (!needUrls[key]) {
    const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d');
    needIcon(x, k, 20, 20, 2.2);
    if (!ok) { x.strokeStyle = '#b3342a'; x.lineWidth = 4; x.beginPath(); x.moveTo(6, 34); x.lineTo(34, 6); x.stroke(); }
    needUrls[key] = c.toDataURL();
  }
  return `<img src="${needUrls[key]}" width="22" height="22" alt="" style="vertical-align:middle${ok ? '' : ';opacity:.85'}">`;
}
const needsHtml = f => needsOf(f).map(q => `<span class="need${q.ok(f) ? '' : ' no'}">${needImg(q.k, q.ok(f))}${q.n}</span>`).join('');
/* Sprechblase über dem Kopf, wenn etwas fehlt */
function drawNeedBubble(f, px, py, sc) {
  const m = missing(f); if (!m.length) return;
  const bx = px + TS * .5, by = py - TS * 1.25 + Math.sin(clock * 3 + f.look) * 2;
  g.lineWidth = 2; g.strokeStyle = INK; g.fillStyle = '#fff';
  g.beginPath(); g.arc(bx, by, 13 * sc, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(bx - 8 * sc, by + 9 * sc); g.lineTo(bx - 14 * sc, by + 17 * sc); g.lineTo(bx - 2 * sc, by + 12 * sc); g.fill();
  needIcon(g, m[0].k, bx, by, sc * 1.05);
}

/* ---------- Stufen ---------- */
STAGES[2].note = 'Deine Bewohner brauchen jetzt Essen. Hier sind ' + FOOD_GIFT + ' Essen geschenkt. Baue ein Feld oder eine Fischerhütte!';
STAGES[3].note = 'Deine Bewohner möchten jetzt auch Spaß haben. Baue einen Brunnen!';
STAGEXTRA[3].push('Bewohner brauchen Essen', 'Berufe: Bauer und Fischer', 'Brot beim Händler');
STAGEXTRA[4].push('Bewohner möchten Spaß haben', 'Beruf: Bäcker');
STAGES[3].need.push(
  {t: 'Ein Bewohner macht Essen', ok: () => S.folk.some(f => JOBS[f.job] && JOBS[f.job].food)},
  {t: 'Niemand hat Hunger', ok: () => S.folk.every(f => !f.hungry)});
STAGEHOOK[3] = () => { S.food += FOOD_GIFT; zaehle('essen', 'g', FOOD_GIFT); };
