/* Schatzinsel – 3.9 Herstellen: Werkstätten machen aus Funden teure Ware.
   Eisenhütte: Eisenerz + Kohle -> Eisen. Schmiede (mit Schmied): Eisen + Kohle -> Werkzeug. Goldschmiede: Gold (+ Edelstein) -> Schmuck.
   Die Zutaten kommen aus Lager oder Kiste, nie aus dem Rucksack. Die fertige Ware kommt dorthin zurück und kann verkauft werden.
   Gespeichert: S.schmuck (was der Goldschmied gerade macht). Wird als normales Skript geladen (nach burg.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
Object.assign(ITEMS, {
  barren:   {n: 'Eisen',       p: 24,  c: '#aab4c2', ware: true},
  werkzeug: {n: 'Werkzeug',    p: 100, c: '#8c96a6', ware: true},
  kette:    {n: 'Goldkette',   p: 90,  c: '#ffcc33', ware: true},
  ring:     {n: 'Ring',        p: 90,  c: '#ffb347', ware: true},
  diaring:  {n: 'Diamantring', p: 180, c: '#9ff3ff', ware: true},
  krone:    {n: 'Krone',       p: 360, c: '#ffd84d', ware: true}
});
/* z = Zutaten pro Stück; 'edel' = ein Rubin, Saphir oder Smaragd */
const REZEPT = {
  barren: {z: {eisen: 2, kohle: 1}}, werkzeug: {z: {barren: 2, kohle: 1}},
  kette: {z: {gold: 3}}, ring: {z: {gold: 1, edel: 1}}, diaring: {z: {gold: 1, diamant: 1}}, krone: {z: {gold: 5, edel: 2}, meister: true}
};
const SCHMUCK = ['kette', 'ring', 'diaring', 'krone'], EDEL = ['rubin', 'saphir', 'smaragd'];

Object.assign(BUILDINGS, {
  goldschmiede: {n: 'Goldschmiede', d: 'Ein Goldschmied macht hier aus Gold und Edelsteinen Schmuck.', spr: 'b_house1', tint: 'rgba(150,80,190,.4)', label: 'Goldschmiede', art: 'eine', size: [2, 1], stage: 5, once: true, cost: {holz: 40, stein: 40, ziegel: 30, taler: 600}},
  eisenhuette: {n: 'Eisenhütte', d: 'Ein Hüttenmann macht hier aus Eisenerz und Kohle Eisen.', spr: 'b_house3', tint: 'rgba(60,60,70,.5)', label: 'Eisenhütte', art: 'eine', size: [2, 1], stage: 5, once: true, cost: {holz: 40, stein: 40, ziegel: 30, taler: 500}}
});
/* make = stellt Ware her (nur, wenn die Zutaten da sind). from = ab welcher Stufe, für Gebäude, die es schon früher gibt. */
Object.assign(JOBS, {
  huette:  {n: 'Hüttenmann', d: 'Arbeitet in der Eisenhütte. Macht aus 2 Eisenerz und 1 Kohle 1 Eisen.', pay: 8, every: 60, at: 'eisenhuette', make: true},
  schmied: {n: 'Schmied', d: 'Arbeitet in der Schmiede. Macht aus 2 Eisen und 1 Kohle 1 Werkzeug.', pay: 8, every: 60, at: 'schmiede', from: 5, make: true},
  gold:    {n: 'Goldschmied', d: 'Arbeitet in der Goldschmiede. Macht Schmuck aus Gold und Edelsteinen.', pay: 8, every: 60, at: 'goldschmiede', make: true}
});
for (const k of ['barren', 'werkzeug', ...SCHMUCK]) RINGS[k] = {c: ITEMS[k].c, t: {barren: 'Nächstes Eisen', werkzeug: 'Nächstes Werkzeug', kette: 'Nächste Goldkette', ring: 'Nächster Ring', diaring: 'Nächster Diamantring', krone: 'Nächste Krone'}[k]};
STAGEXTRA[5].push('Goldschmiede und Eisenhütte: Aus Funden wird teure Ware');
WAREN.eisenwaren = {n: 'Eisen und Werkzeug', k: ['barren', 'werkzeug'], an: true, keep: 0};
WAREN.schmuck = {n: 'Schmuck', k: SCHMUCK, an: true, keep: 0};

const schmuckWahl = () => SCHMUCK.includes(S.schmuck) ? S.schmuck : 'ring';
const produktVon = f => f.job === 'huette' ? 'barren' : f.job === 'schmied' ? 'werkzeug' : schmuckWahl();
const vorrat = k => (S.chest[k] || 0) + (S.store[k] || 0);
/* Was bräuchte ein Stück k, und ist alles da? {k, nimm: {ding: n}, fehlt: [Text]} */
function rezeptPlan(k) {
  const nimm = {}, fehlt = [];
  for (const [m, n] of Object.entries(REZEPT[k].z)) {
    if (m === 'edel') {   /* immer von der Sorte nehmen, von der am meisten da ist */
      const da = EDEL.map(e => [e, vorrat(e)]);
      for (let i = 0; i < n; i++) {
        da.sort((a, b) => b[1] - a[1]);
        if (!da[0][1]) { fehlt.push((n - i) + ' Edelstein (Rubin, Saphir oder Smaragd)'); break; }
        nimm[da[0][0]] = (nimm[da[0][0]] || 0) + 1; da[0][1]--;
      }
    } else { nimm[m] = n; if (vorrat(m) < n) fehlt.push((n - vorrat(m)) + ' ' + ITEMS[m].n); }
  }
  return {k, nimm, fehlt};
}
/* Was verhindert die Arbeit? '' = nichts */
function werkFehlt(f) {
  const k = produktVon(f);
  if (REZEPT[k].meister && !f.skill) return 'Eine Krone schafft nur ein Meister. Schicke ' + f.n + ' in die Schule.';
  const p = rezeptPlan(k);
  return p.fehlt.length ? 'Dir fehlt: ' + p.fehlt.join(', ') + '.' : '';
}
/* Eine Runde ist fertig: Zutaten nehmen (erst aus der Kiste, dann aus dem Lager), Ware ablegen */
function werkMachen(f) {
  const p = rezeptPlan(produktVon(f));
  for (const [m, n] of Object.entries(p.nimm)) {
    let rest = n;
    for (const box of [S.chest, S.store]) { const t = Math.min(rest, box[m] || 0); if (t) { box[m] -= t; rest -= t; if (!box[m]) delete box[m]; } }
    zaehle(m, 'v', n);
  }
  FUND[f.id] = p.k; put(p.k, 1); S.stats.made = (S.stats.made || 0) + 1;
}
/* So viel lassen die Händlergehilfen liegen: Zutaten für ein Stück pro Handwerker */
function reserviert() {
  const out = {};
  for (const f of S.folk) {
    if (!working(f) || !JOBS[f.job].make) continue;
    const k = produktVon(f);
    if (REZEPT[k].meister && !f.skill) continue;
    const p = rezeptPlan(k);
    for (const [m, n] of Object.entries(p.nimm)) out[m] = (out[m] || 0) + n;
  }
  return out;
}

/* ---------- Fenster ---------- */
function zutaten(k) {
  return Object.entries(REZEPT[k].z).map(([m, n]) => {
    const da = m === 'edel' ? EDEL.reduce((s, e) => s + vorrat(e), 0) : vorrat(m);
    return `<span style="color:${da >= n ? '#2b6e35' : '#b3342a'}">${n} ${m === 'edel' ? 'Edelstein' : ITEMS[m].n}</span>`;
  }).join(' + ');
}
function werkStand(job) {
  const f = S.folk.find(x => x.job === job);
  if (!f) return `<p>Hier arbeitet noch niemand. Gib einem Bewohner den Beruf ${JOBS[job].n}!</p>`;
  if (!working(f)) return `<p>${esc(f.n)} arbeitet gerade nicht.</p>`;
  const fehlt = werkFehlt(f);
  return `<p>Hier arbeitet ${esc(f.n)}. ${fehlt || 'Ein Stück etwa alle ' + Math.round(workTime(f)) + ' Sekunden.'}</p>`;
}
function openHuette() {
  openPanel(`<h2>Eisenhütte</h2>${werkStand('huette')}
    <div class="row">${itemSvg('barren')}<span class="nm"><b>Eisen</b><small>${zutaten('barren')}</small><small>Da: ${vorrat('barren')} Eisen</small></span><span class="pr">je ${ITEMS.barren.p} Taler</span></div>${abrissKnopfVon('eisenhuette')}`);
}
function openGoldschmiede() {
  const cur = schmuckWahl();
  const rows = SCHMUCK.map(k => `<div class="row">${itemSvg(k)}<span class="nm"><b>${ITEMS[k].n}</b><small>${zutaten(k)}${REZEPT[k].meister ? ' · nur Meister' : ''}</small></span><span class="pr">je ${ITEMS[k].p} Taler</span>
    <button class="btn small${cur === k ? '' : ' soft'}" data-act="schmuck:${k}">${cur === k ? '✓ Macht das' : 'Machen'}</button></div>`).join('');
  openPanel(`<h2>Goldschmiede</h2>${werkStand('gold')}<p>Was soll gemacht werden?</p>${rows}${abrissKnopfVon('goldschmiede')}`);
}
/* Zusatz im Fenster der Schmiede (erst nach der Burg) */
function schmiedInfo() {
  if (stageOf() < JOBS.schmied.from) return '';
  return `<h3>Werkzeug</h3>${werkStand('schmied')}<div class="row">${itemSvg('werkzeug')}<span class="nm"><b>Werkzeug</b><small>${zutaten('werkzeug')}</small><small>Da: ${vorrat('werkzeug')}</small></span><span class="pr">je ${ITEMS.werkzeug.p} Taler</span></div>`;
}
OPEN.eisenhuette = () => openHuette();
OPEN.goldschmiede = () => openGoldschmiede();
function werkAct(a) {
  if (!a.startsWith('schmuck:')) return false;
  const k = a.slice(8);
  if (SCHMUCK.includes(k)) { S.schmuck = k; for (const f of S.folk) if (f.job === 'gold') delete WT[f.id]; dirty = true; openGoldschmiede(); }
  return true;
}
