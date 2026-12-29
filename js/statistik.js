/* Schatzinsel – Taler-Tafel (2.13) und Dinge-Tafel (2.16).
   Taler-Tafel: wofür Taler hereinkommen und wofür sie ausgegeben werden, ein Tag mit Balken pro Sorte und die letzten 7 Tage als Balkenpaare.
   Dinge-Tafel: für Holz, Stein, Lehm, Ziegel, Essen und jeden Schatz, was gesammelt, gekauft, verbraucht und verkauft wurde.
   Öffnen: auf die Taler oben tippen oder Menü → Taler-Tafel; oben umschalten zwischen Taler und Dinge. Tage sind Kalendertage (wie die Spielzeit pro Tag).
   Gespeichert: S.konto = {'2026-12-10': {verkauf: 120, gehalt: 40, …}} und S.waren = {'2026-12-10': {holz: {g: 12, v: 8}, …}},
   beide nur für die letzten 7 Tage. Alte Spielstände starten leer.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const KONTO = {
  verkauf: {n: 'Verkäufe', in: true},
  handel: {n: 'Händlergehilfen', in: true},
  funde: {n: 'Funde', in: true},
  bestellung: {n: 'Bestellungen', in: true},
  gehalt: {n: 'Gehälter'},
  bauen: {n: 'Bauen'},
  werkzeug: {n: 'Werkzeug'},
  essen: {n: 'Essen'},
  material: {n: 'Material'},
  schule: {n: 'Schule'}
};
const KONTO_TAGE = 7;
const tagVor = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
/* Heutiges Fach in einem Tagesbuch (S.konto oder S.waren); beim ersten Eintrag eines neuen Tages fliegen Tage älter als 7 Tage raus */
function heute(name) {
  const t = today(), b = S[name] || (S[name] = {});
  if (!b[t]) { b[t] = {}; const keep = new Set(Array.from({length: KONTO_TAGE}, (_, i) => tagVor(i))); for (const d in b) if (!keep.has(d)) delete b[d]; }
  return b[t];
}
/* Taler buchen: n immer positiv, die Sorte sagt, ob rein oder raus */
function buche(k, n) {
  if (!S || !n || n < 0 || !KONTO[k]) return;
  const d = heute('konto'); d[k] = (d[k] || 0) + n;
}
/* 2.16: Dinge zählen. art: g = gesammelt (selbst, von Bewohnern, gefunden, gebrannt), k = gekauft, v = verbraucht, h = verkauft (an den Händler) */
const DART = {g: {n: 'gesammelt', in: true}, k: {n: 'gekauft', in: true}, v: {n: 'verbraucht'}, h: {n: 'verkauft'}};
function zaehle(k, art, n) {
  if (!S || !n || n < 0 || !DART[art] || !dingInfo(k)) return;
  const d = heute('waren'), e = d[k] || (d[k] = {}); e[art] = (e[art] || 0) + n;
}
/* Name, Farbe und Bildchen eines Dings: Material (Holz, Stein, Lehm, Ziegel, Essen) oder Schatz aus der Mine */
const DMAT = ['holz', 'bretter', 'stein', 'lehm', 'ziegel', 'essen', 'getreide', 'mehl'];
const dingInfo = k => ITEMS[k] ? {n: ITEMS[k].n, c: ITEMS[k].c, gem: true} : k === 'essen' ? {n: 'Essen', c: MATBUY.essen.c} : k === 'getreide' ? {n: 'Getreide', c: '#e6c34a'} : MATBUY[k] ? {n: MATBUY[k].n, c: MATBUY[k].c} : MATORE[k] ? {n: MATORE[k].n, c: MATORE[k].c} : null;
const dingRein = e => (e.g || 0) + (e.k || 0), dingRaus = e => (e.v || 0) + (e.h || 0);
const tagSumme = (d, rein) => Object.keys(d || {}).filter(k => KONTO[k] && !!KONTO[k].in === rein).reduce((s, k) => s + d[k], 0);
const WTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], WTAGL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const tagName = i => { if (!i) return 'Heute'; if (i === 1) return 'Gestern'; const d = new Date(); d.setDate(d.getDate() - i); return WTAG[d.getDay()]; };
let tafelTag = 0;
function openTafel(i) {
  tafelTag = i || 0;
  const kt = S.konto || {}, d = kt[tagVor(tafelTag)] || {};
  const rein = tagSumme(d, true), raus = tagSumme(d, false), max = Math.max(1, ...Object.values(d));
  const bars = inn => Object.keys(KONTO).filter(k => !!KONTO[k].in === inn && d[k]).map(k =>
    `<div class="tb"><span class="tbn">${KONTO[k].n}</span><span class="tbb"><i class="${inn ? 'rein' : 'raus'}" style="width:${Math.max(3, d[k] / max * 100)}%"></i></span><b>${inn ? '+' : '−'}${d[k]}</b></div>`).join('');
  const diff = rein - raus;
  const name = tafelTag ? (tafelTag === 1 ? 'Gestern' : 'Am ' + WTAGL[(new Date(Date.now() - tafelTag * 864e5)).getDay()]) : 'Heute';
  const tag = rein || raus ? `<h3>Bekommen</h3>${bars(true) || '<p class="leer">Nichts.</p>'}<h3>Ausgegeben</h3>${bars(false) || '<p class="leer">Nichts.</p>'}
    <p class="tsum">${diff >= 0 ? `${name} <b class="rein-t">${diff} Taler mehr</b> bekommen als ausgegeben.` : `${name} <b class="raus-t">${-diff} Taler mehr</b> ausgegeben als bekommen.`}</p>`
    : `<p class="leer">${name} sind noch keine Taler gekommen oder gegangen.</p>`;
  /* Woche: pro Tag ein grüner und ein roter Balken, ältester Tag links */
  const tage = Array.from({length: KONTO_TAGE}, (_, j) => KONTO_TAGE - 1 - j);
  const wmax = Math.max(1, ...tage.map(j => Math.max(tagSumme(kt[tagVor(j)], true), tagSumme(kt[tagVor(j)], false))));
  const woche = tage.map(j => { const t = kt[tagVor(j)], r = tagSumme(t, true), a = tagSumme(t, false);
    return `<button class="wt${j === tafelTag ? ' an' : ''}" data-act="tafel:${j}"><span class="wb"><i class="rein" style="height:${r / wmax * 100}%"></i><i class="raus" style="height:${a / wmax * 100}%"></i></span><small>${tagName(j)}</small></button>`; }).join('');
  const wr = tage.reduce((s, j) => s + tagSumme(kt[tagVor(j)], true), 0), wa = tage.reduce((s, j) => s + tagSumme(kt[tagVor(j)], false), 0);
  openPanel(`${tafelKopf('taler')}<h2>Taler-Tafel</h2><p>Wofür bekommst du Taler, und wofür gibst du sie aus?</p>
    <h3>${name}</h3>${tag}
    <h3>Die letzten 7 Tage</h3><p class="leg"><i class="rein"></i>bekommen <i class="raus"></i>ausgegeben · Tippe auf einen Tag.</p>
    <div class="woche">${woche}</div>
    <p>In 7 Tagen: <b class="rein-t">+${wr}</b> und <b class="raus-t">−${wa}</b> Taler.</p>`);
}

/* Umschalter oben: Taler oder Dinge */
const tafelKopf = an => `<div class="tkopf"><button class="btn small${an === 'taler' ? ' an' : ' soft'}" data-act="tafel:${tafelTag}">Taler</button><button class="btn small${an === 'dinge' ? ' an' : ' soft'}" data-act="dinge:${tafelTag}">Dinge</button></div>`;

/* 2.16 Dinge-Tafel: ein Tag (oder alle 7 Tage zusammen) als Liste, pro Ding eine Zeile mit gesammelt, gekauft, verbraucht, verkauft */
function openDinge(i) {
  const woche = i === 'w';
  if (!woche) tafelTag = i || 0;
  const wb = S.waren || {}, tage = Array.from({length: KONTO_TAGE}, (_, j) => KONTO_TAGE - 1 - j);
  /* Zahlen des gewählten Tages, oder alle 7 Tage zusammengezählt */
  const d = {};
  for (const j of woche ? tage : [tafelTag]) for (const [k, e] of Object.entries(wb[tagVor(j)] || {})) {
    const z = d[k] || (d[k] = {}); for (const a in e) z[a] = (z[a] || 0) + e[a];
  }
  const keys = [...DMAT, ...Object.keys(ITEMS)].filter(k => d[k] && (dingRein(d[k]) || dingRaus(d[k])));
  const zahl = (e, a) => e[a] ? `<b class="${DART[a].in ? 'rein-t' : 'raus-t'}">${DART[a].in ? '+' : '−'}${e[a]}</b>` : '<span class="leer">·</span>';
  const name = woche ? 'Alle 7 Tage zusammen' : tafelTag ? (tafelTag === 1 ? 'Gestern' : 'Am ' + WTAGL[(new Date(Date.now() - tafelTag * 864e5)).getDay()]) : 'Heute';
  const liste = keys.length ? `<div class="dt"><span></span><span></span>${Object.keys(DART).map(a => `<small>${DART[a].n}</small>`).join('')}
    ${keys.map(k => { const f = dingInfo(k); return `<span>${f.gem ? itemSvg(k) : blobSvg(f.c)}</span><span class="dtn">${f.n}</span>${Object.keys(DART).map(a => zahl(d[k], a)).join('')}`; }).join('')}</div>`
    : `<p class="leer">${name} hast du noch nichts gesammelt, gekauft, verbraucht oder verkauft.</p>`;
  /* Woche: pro Tag ein grüner Balken (dazubekommen) und ein roter (weggegangen), gezählt in Stück */
  const sum = (j, f) => Object.values(wb[tagVor(j)] || {}).reduce((s, e) => s + f(e), 0);
  const wmax = Math.max(1, ...tage.map(j => Math.max(sum(j, dingRein), sum(j, dingRaus))));
  const bars = tage.map(j => `<button class="wt${!woche && j === tafelTag ? ' an' : ''}" data-act="dinge:${j}"><span class="wb"><i class="rein" style="height:${sum(j, dingRein) / wmax * 100}%"></i><i class="raus" style="height:${sum(j, dingRaus) / wmax * 100}%"></i></span><small>${tagName(j)}</small></button>`).join('');
  openPanel(`${tafelKopf('dinge')}<h2>Dinge-Tafel</h2><p>Was hast du gesammelt, gekauft, verbraucht und verkauft?</p>
    <h3>${name}</h3>${liste}
    <h3>Die letzten 7 Tage</h3><p class="leg"><i class="rein"></i>dazubekommen <i class="raus"></i>weggegangen · Tippe auf einen Tag.</p>
    <div class="woche">${bars}</div>
    <button class="btn small${woche ? ' an' : ''}" data-act="dinge:w">Alle 7 Tage zusammen</button>`);
}
