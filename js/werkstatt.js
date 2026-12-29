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
  goldschmiede: {n: 'Goldschmiede', d: 'Ein Goldschmied macht hier aus Gold und Edelsteinen Schmuck.', spr: 'b_house1', tint: 'rgba(150,80,190,.4)', label: 'Goldschmiede', art: 'eine', size: [2, 1], stage: 5, cost: {holz: 40, stein: 40, ziegel: 30, taler: 600}},
  eisenhuette: {n: 'Eisenhütte', d: 'Ein Hüttenmann macht hier aus Eisenerz und Kohle Eisen.', spr: 'b_house3', tint: 'rgba(60,60,70,.5)', label: 'Eisenhütte', art: 'eine', size: [2, 1], stage: 5, cost: {holz: 40, stein: 40, ziegel: 30, taler: 500}}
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
const produktVon = f => f.job === 'mueller' ? 'mehl' : f.job === 'baecker' ? 'essen' : f.job === 'saeger' ? 'bretter' : f.job === 'ziegler' ? 'ziegel' : f.job === 'huette' ? 'barren' : f.job === 'schmied' ? 'werkzeug' : schmuckWahl();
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
  if (f.job === 'mueller' || f.job === 'baecker') return brotFehlt(f);
  if (f.job === 'saeger') return saegeFehlt();
  if (f.job === 'ziegler') return zieglerFehlt();
  const k = produktVon(f);
  if (REZEPT[k].meister && !f.skill) return 'Eine Krone schafft nur ein Meister. Schicke ' + f.n + ' in die Schule.';
  const p = rezeptPlan(k);
  return p.fehlt.length ? 'Dir fehlt: ' + p.fehlt.join(', ') + '.' : '';
}
/* Eine Runde ist fertig: Zutaten nehmen (erst aus der Kiste, dann aus dem Lager), Ware ablegen */
function werkMachen(f) {
  if (f.job === 'mueller' || f.job === 'baecker') return brotMachen(f);
  if (f.job === 'saeger') return saegen(f);
  if (f.job === 'ziegler') return ofenFuellen(f);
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
    if (f.job === 'ziegler') out.kohle = (out.kohle || 0) + 1;
    if (!REZEPT[k]) continue;
    if (REZEPT[k].meister && !f.skill) continue;
    const p = rezeptPlan(k);
    for (const [m, n] of Object.entries(p.nimm)) out[m] = (out[m] || 0) + n;
  }
  const wz = wzReserve(); if (wz) out.werkzeug = (out.werkzeug || 0) + wz;   /* 2.9 */
  return orderReserve(out);   /* 3.10 */
}

/* ---------- 3.11 Vorräte sehen ----------
   Pro Handwerker jede Zutat: wie viel da ist, wie viel er braucht, und für wie viel es noch reicht. Nur Anzeige. */
function bedarf(f) {
  const z = (k, name, c, da, n, bleibt = 0) => ({k, name, c, da, n, bleibt});
  if (f.job === 'mueller') return [z('getreide', 'Getreide', RINGS.getreide.c, S.getreide || 0, 1)];
  if (f.job === 'baecker') return [z('mehl', 'Mehl', MATBUY.mehl.c, S.mehl || 0, 1)];
  if (f.job === 'saeger') return [z('holz', 'Holz', CHESTMAT.holz[1], S.wood, 2, HOLZ_BLEIBT)];
  if (f.job === 'ziegler') return [z('lehm', 'Lehm', CHESTMAT.lehm[1], S.clay, 2), z('kohle', ITEMS.kohle.n, ITEMS.kohle.c, vorrat('kohle'), 1)];
  return Object.entries(REZEPT[produktVon(f)].z).map(([m, n]) => m === 'edel'
    ? z('rubin', 'Edelstein', ITEMS.rubin.c, EDEL.reduce((s, e) => s + vorrat(e), 0), n)
    : z(m, ITEMS[m].n, ITEMS[m].c, vorrat(m), n));
}
function vorratHtml(f) {
  if (!JOBS[f.job] || !JOBS[f.job].make) return '';
  const b = bedarf(f), mal = Math.min(...b.map(x => Math.floor(Math.max(0, x.da - x.bleibt) / x.n)));
  const [je, was] = {mueller: [1, 'Mehl'], baecker: [BROTE, 'Brote'], saeger: [1, mal === 1 ? 'Brett' : 'Bretter'], ziegler: [2, 'Ziegel']}[f.job] || [1, 'Stück'];
  const bild = x => ITEMS[x.k] ? itemSvg(x.k, 18) : `<i class="dot" style="background:${x.c}"></i>`;
  return `<small class="vorrat">${b.map(x => `<span class="need${x.da - x.bleibt >= x.n ? '' : ' no'}">${bild(x)}${x.name}: ${x.da} da, braucht ${x.n}${x.bleibt ? ' (' + x.bleibt + ' bleiben für dich)' : ''}</span>`).join('')}<span class="reicht">${mal ? 'Reicht noch für ' + mal * je + ' ' + was + '.' : 'Gerade reicht es nicht.'}</span></small>`;
}

/* ---------- Fenster ---------- */
function zutaten(k) {
  return Object.entries(REZEPT[k].z).map(([m, n]) => {
    const da = m === 'edel' ? EDEL.reduce((s, e) => s + vorrat(e), 0) : vorrat(m);
    return `<span style="color:${da >= n ? '#2b6e35' : '#b3342a'}">${n} ${m === 'edel' ? 'Edelstein' : ITEMS[m].n}</span>`;
  }).join(' + ');
}
function werkStand(job) {
  /* bei mehreren Werkstätten: wer in der angetippten arbeitet */
  const leute = S.folk.filter(x => x.job === job);
  const f = anzahl(JOBS[job].at) > 1 ? leute.find(x => { const o = jobHome(x); return o && o.id === OFFEN; }) : leute[0];
  if (!f) return `<p>Hier arbeitet noch niemand. Gib einem Bewohner den Beruf ${JOBS[job].n}!</p>`;
  if (!working(f)) return `<p>${esc(f.n)} arbeitet gerade nicht.</p>`;
  const fehlt = werkFehlt(f);
  return `<p>Hier arbeitet ${esc(f.n)}. ${fehlt || 'Ein Stück etwa alle ' + Math.round(workTime(f)) + ' Sekunden.'}</p>${vorratHtml(f)}`;
}
function openHuette() {
  openPanel(`<h2>Eisenhütte</h2>${werkStand('huette')}
    <div class="row">${itemSvg('barren')}<span class="nm"><b>Eisen</b><small>${zutaten('barren')}</small><small>Da: ${vorrat('barren')} Eisen</small></span><span class="pr">je ${ITEMS.barren.p} Taler</span></div>${abrissKnopfVon('eisenhuette')}`);
}
function openGoldschmiede() {
  const cur = schmuckWahl();
  const rows = SCHMUCK.map(k => `<div class="row">${itemSvg(k)}<span class="nm"><b>${ITEMS[k].n}</b><small>${zutaten(k)}${REZEPT[k].meister ? ' · nur Meister' : ''}</small></span><span class="pr">je ${ITEMS[k].p} Taler</span>
    <button class="btn small${cur === k ? '' : ' soft'}" data-act="schmuck:${k}">${cur === k ? '✓ Macht das' : 'Machen'}</button></div>`).join('');
  openPanel(`<h2>Goldschmiede</h2>${werkStand('gold')}<p>Was soll gemacht werden?${anzahl('goldschmiede') > 1 ? ' Das gilt für alle Goldschmieden.' : ''}</p>${rows}${abrissKnopfVon('goldschmiede')}`);
}
/* Zusatz im Fenster der Schmiede (erst nach der Burg) */
function schmiedInfo() {
  if (stageOf() < JOBS.schmied.from) return '';
  return `<h3>Werkzeug</h3>${werkStand('schmied')}<div class="row">${itemSvg('werkzeug')}<span class="nm"><b>Werkzeug</b><small>${zutaten('werkzeug')}</small><small>Da: ${vorrat('werkzeug')}</small></span><span class="pr">je ${ITEMS.werkzeug.p} Taler</span></div><p>Mit Werkzeug arbeiten Holzfäller, Bergleute und Bauern doppelt so schnell. Gib es ihnen unter „Bewohner“.</p>`;
}
OPEN.eisenhuette = () => openHuette();
OPEN.goldschmiede = () => openGoldschmiede();
function werkAct(a) {
  if (!a.startsWith('schmuck:')) return false;
  const k = a.slice(8);
  if (SCHMUCK.includes(k)) { S.schmuck = k; for (const f of S.folk) if (f.job === 'gold') delete WT[f.id]; dirty = true; openGoldschmiede(); }
  return true;
}

/* ---------- 3.9 Brot: Bauer -> Getreide, Müller -> Mehl, Bäcker holt Wasser am Brunnen und backt 5 Brote ----------
   Getreide und Mehl zählen wie das Essen nur als Zahl (S.getreide, S.mehl). Mehl gibt es auch beim Händler. */
const BROTE = 5, MEHL_GESCHENK = 20;
BUILDINGS.muehle = {n: 'Mühle', d: 'Ein Müller mahlt hier aus Getreide Mehl für den Bäcker.', spr: 'b_house3', tint: 'rgba(235,225,200,.4)', label: 'Mühle', art: 'eine', size: [2, 1], stage: 4, cost: {holz: 40, stein: 20, taler: 150}};
BUILDINGS.baecker.d = 'Ein Bäcker backt hier aus Mehl und Wasser Brot. Er braucht einen Brunnen.';
BUILDINGS.feld.d = 'Hier wächst Korn für deinen Bauern.';
JOBS.mueller = {n: 'Müller', d: 'Arbeitet in der Mühle. Macht aus 1 Getreide 1 Mehl.', pay: 5, every: 25, at: 'muehle', make: true};
Object.assign(JOBS.baecker, {d: 'Holt Wasser am Brunnen und backt aus 1 Mehl ' + BROTE + ' Essen.', every: 25, food: BROTE, make: true});
JOBS.bauer.d = 'Arbeitet auf dem Feld. Bringt alle 25 Sekunden 1 Essen. Hast du einen Müller und einen Bäcker, bringt er Getreide für die Mühle.';
MATBUY.mehl = {n: 'Mehl', c: '#f3ead2', p: 4, d: 'Daraus backt der Bäcker ' + BROTE + ' Brote.', get: () => S.mehl || 0, add: n => { S.mehl = (S.mehl || 0) + n; }, from: 4, nocap: true};
RINGS.getreide = {c: '#e6c34a', t: 'Nächstes Getreide'};
RINGS.mehl = {c: MATBUY.mehl.c, t: 'Nächstes Mehl'};
STAGEXTRA[4].push('Mühle: Der Müller macht Mehl für den Bäcker');

const amWerk = job => S.folk.some(f => f.job === job && working(f));
/* Der Bauer bringt erst dann Getreide, wenn daraus auch Brot werden kann. Sonst würde niemand satt. */
const ketteAn = () => amWerk('mueller') && amWerk('baecker') && hasBrunnen();
function brotFehlt(f) {
  if (f.job === 'baecker') return !hasBrunnen() ? 'Für das Wasser braucht der Bäcker einen Brunnen.'
    : S.mehl ? '' : 'Dir fehlt Mehl. Ein Müller macht es, oder du kaufst es beim Händler.';
  if (S.getreide) return '';
  if (!amWerk('bauer')) return 'Dir fehlt Getreide. Gib einem Bewohner den Beruf Bauer.';
  return ketteAn() ? 'Gleich bringt der Bauer Getreide.' : 'Der Bauer bringt Getreide, sobald auch dein Bäcker arbeiten kann.';
}
function brotMachen(f) {
  if (f.job === 'mueller') { S.getreide--; zaehle('getreide', 'v', 1); S.mehl = (S.mehl || 0) + 1; zaehle('mehl', 'g', 1); FUND[f.id] = 'mehl'; dorfPop(f, '+1 Mehl'); }
  else { S.mehl--; zaehle('mehl', 'v', 1); }   /* das Brot selbst zählt stepWork als Essen */
}
function ernteGetreide(f) { S.getreide = (S.getreide || 0) + 1; zaehle('getreide', 'g', 1); dorfPop(f, '+1 Getreide'); }
/* Kleine Anzeige über dem Gebäude, in dem gerade etwas fertig wurde */
function dorfPop(f, text) {
  if (inMine()) return;
  const o = jobHome(f); if (!o) return;
  const [px, py] = objFoot(o);
  ipop(px, py - TS * 2.2, text, '#f0c35a');
}
/* Alte Spielstände mit Bäcker: einmal Mehl geschenkt, damit niemand sofort hungert */
function brotStart() {
  if (S.mehl != null) return;
  S.getreide = S.getreide || 0;
  S.mehl = S.folk.some(f => f.job === 'baecker') ? MEHL_GESCHENK : 0;
  if (S.mehl) toast('Neu: Dein Bäcker braucht jetzt Mehl und Wasser. ' + MEHL_GESCHENK + ' Mehl sind geschenkt. Baue eine Mühle!');
  dirty = true;
}
/* Zusatz im Fenster der Bäckerei */
function baeckerInfo() {
  const f = S.folk.find(x => x.job === 'baecker');
  return `<p>Mehl im Vorrat: <b>${S.mehl || 0}</b>. Aus 1 Mehl und Wasser werden ${BROTE} Essen.</p>${f && working(f) && werkFehlt(f) ? '<p>' + werkFehlt(f) + '</p>' : ''}${f ? vorratHtml(f) : ''}`;
}
function openMuehle() {
  openPanel(`<h2>Mühle</h2>${werkStand('mueller')}<p>Getreide: <b>${S.getreide || 0}</b> · Mehl: <b>${S.mehl || 0}</b></p>${abrissKnopfVon('muehle')}`);
}
OPEN.muehle = () => openMuehle();

/* ---------- 3.9 Bretter und Ziegel: Säger im Sägewerk, Ziegler in der Ziegelei ----------
   Bretter zählen wie Ziegel als Baumaterial (S.bretter). Der Ziegler füllt den Ofen, gebrannt wird wie bisher. */
const BRETT_PRICE = 6, BRETT_SELL = 4, HOLZ_BLEIBT = 20;
BUILDINGS.saegewerk = {n: 'Sägewerk', d: 'Ein Säger sägt hier aus Holz Bretter.', spr: 'b_house1', tint: 'rgba(80,140,60,.35)', label: 'Sägewerk', size: [2, 1], stage: 2, cost: {holz: 30, stein: 20, taler: 100}};
/* Häuser und zwei Werkstätten brauchen jetzt Bretter. Schon gebaute Gebäude bleiben, wie sie sind. */
Object.assign(BUILDINGS.haus, {cost: {holz: 20, bretter: 10, stein: 50, taler: 250}});
Object.assign(BUILDINGS.steinhaus, {cost: {holz: 20, bretter: 5, stein: 30, ziegel: 20, taler: 200}});
Object.assign(BUILDINGS.muehle, {cost: {bretter: 20, stein: 20, taler: 150}});
Object.assign(BUILDINGS.eisenhuette, {cost: {bretter: 20, stein: 40, ziegel: 30, taler: 500}});
Object.assign(JOBS, {
  saeger:  {n: 'Säger', d: 'Arbeitet im Sägewerk. Macht aus 2 Holz 1 Brett. ' + HOLZ_BLEIBT + ' Holz lässt er für dich liegen.', pay: 5, every: 30, at: 'saegewerk', make: true},
  ziegler: {n: 'Ziegler', d: 'Arbeitet in der Ziegelei. Legt 2 Lehm und 1 Kohle in den Ofen. Daraus werden 2 Ziegel.', pay: 5, every: 30, at: 'ziegelei', from: 3, make: true}
});
MATBUY.bretter = {n: 'Bretter', c: '#d8a860', p: BRETT_PRICE, d: 'Zum Bauen. Mit einem Sägewerk billiger.', get: () => S.bretter || 0, add: n => { S.bretter = (S.bretter || 0) + n; }};
CHESTMAT.bretter = ['Bretter', MATBUY.bretter.c]; CHESTMAT.ziegel = ['Ziegel', MATBUY.ziegel.c];
WAREN.bretter = {n: 'Bretter', k: ['bretter'], an: false, keep: 20};
WAREN.ziegel = {n: 'Ziegel', k: ['ziegel'], an: false, keep: 20};
HAVE.bretter = () => S.bretter || 0; CNAME.bretter = 'Bretter';
RINGS.bretter = {c: MATBUY.bretter.c, t: 'Nächstes Brett'};
STAGEXTRA[2].push('Sägewerk: Aus Holz werden Bretter');

function saegeFehlt() {
  if ((S.bretter || 0) >= matCap()) return 'Für mehr Bretter ist kein Platz. Baue ein Lager!';
  return S.wood >= HOLZ_BLEIBT + 2 ? '' : 'Dem Säger fehlt Holz. ' + HOLZ_BLEIBT + ' Holz lässt er für dich liegen.';
}
function saegen(f) {
  S.wood -= 2; zaehle('holz', 'v', 2); S.bretter = (S.bretter || 0) + 1; zaehle('bretter', 'g', 1); FUND[f.id] = 'bretter'; dorfPop(f, '+1 Brett');
}
function zieglerFehlt() {
  if (S.kiln.q >= ofenPlatz()) return 'Der Ofen ist voll.';
  if (S.clay < 2) return 'Dir fehlt Lehm. Er liegt in Ebene 1.';
  return vorrat('kohle') ? '' : 'Dir fehlt Kohle im Lager.';
}
function ofenFuellen(f) {
  S.clay -= 2; nimmWare('kohle', 1); zaehle('lehm', 'v', 2); zaehle('kohle', 'v', 1); S.kiln.q++; FUND[f.id] = 'ziegel';
}
function openSaege() {
  openPanel(`<h2>Sägewerk</h2>${werkStand('saeger')}<p>Aus 2 Holz wird 1 Brett. Holz: <b>${S.wood}</b> · Bretter: <b>${S.bretter || 0}</b></p>${abrissKnopfVon('saegewerk')}`);
}
OPEN.saegewerk = () => openSaege();
