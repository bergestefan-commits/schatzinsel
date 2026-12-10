/* Schatzinsel – Taler-Tafel (2.13). Zeigt, wofür Taler hereinkommen und wofür sie ausgegeben werden:
   ein Tag mit Balken pro Sorte (Verkäufe, Gehälter, Bauen, Werkzeug, Essen …) und die letzten 7 Tage als Balkenpaare.
   Öffnen: auf die Taler oben tippen oder Menü → Taler-Tafel. Tage sind Kalendertage (wie die Spielzeit pro Tag).
   Gespeichert: S.konto = {'2026-12-10': {verkauf: 120, gehalt: 40, …}} nur für die letzten 7 Tage. Alte Spielstände starten leer.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const KONTO = {
  verkauf: {n: 'Verkäufe', in: true},
  handel: {n: 'Händlergehilfen', in: true},
  funde: {n: 'Funde', in: true},
  gehalt: {n: 'Gehälter'},
  bauen: {n: 'Bauen'},
  werkzeug: {n: 'Werkzeug'},
  essen: {n: 'Essen'},
  material: {n: 'Material'},
  schule: {n: 'Schule'}
};
const KONTO_TAGE = 7;
const tagVor = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
/* Taler buchen: n immer positiv, die Sorte sagt, ob rein oder raus */
function buche(k, n) {
  if (!S || !n || n < 0 || !KONTO[k]) return;
  const t = today(), kt = S.konto || (S.konto = {});
  if (!kt[t]) { kt[t] = {}; const keep = new Set(Array.from({length: KONTO_TAGE}, (_, i) => tagVor(i))); for (const d in kt) if (!keep.has(d)) delete kt[d]; }
  kt[t][k] = (kt[t][k] || 0) + n;
}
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
  openPanel(`<h2>Taler-Tafel</h2><p>Wofür bekommst du Taler, und wofür gibst du sie aus?</p>
    <h3>${name}</h3>${tag}
    <h3>Die letzten 7 Tage</h3><p class="leg"><i class="rein"></i>bekommen <i class="raus"></i>ausgegeben · Tippe auf einen Tag.</p>
    <div class="woche">${woche}</div>
    <p>In 7 Tagen: <b class="rein-t">+${wr}</b> und <b class="raus-t">−${wa}</b> Taler.</p>`);
}
