/* Schatzinsel – 2.27 Bewohner-Übersicht: eine kleine Karte pro Bewohner, nach Berufsgruppen gegliedert.
   Alle Einstellungen (Beruf, Werkzeug, Mine, Auftrag, Name) stehen im Fenster des Bewohners, das sich beim Antippen öffnet
   (auch beim Antippen der Figur im Dorf). Gespeichert wird nichts Neues; zugeklappte Gruppen gelten nur bis zum Neuladen.
   Wird als normales Skript geladen (nach werkzeug.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const GRUPPEN = [
  {k: 'frei', n: 'Ohne Beruf', jobs: ['']},
  {k: 'natur', n: 'Wald und Mine', jobs: ['holz', 'berg']},
  {k: 'essen', n: 'Essen', jobs: ['bauer', 'fischer', 'mueller', 'baecker']},
  {k: 'werk', n: 'Werkstätten', jobs: ['saeger', 'ziegler', 'huette', 'schmied', 'gold']},
  {k: 'handel', n: 'Handel', jobs: ['handel']}
];
const GRP_ZU = new Set();   /* zugeklappte Gruppen */
let listeOben = 0;          /* so weit war die Liste gescrollt, als jemand angetippt wurde */

const gruppeVon = f => (GRUPPEN.find(q => q.jobs.includes(JOBS[f.job] ? f.job : '')) || GRUPPEN[3]).k;
/* Braucht der Bewohner den Spieler? Kurzer Text, '' = alles gut. Wünsche (Schule, Spaß) zählen nicht. */
function brauchtDich(f) {
  if (f.learn) return f.home === CAMP ? 'Wohnt im Zelt' : '';
  if (!JOBS[f.job]) return 'Gib mir Arbeit!';
  if (f.pause) return 'Kein Gehalt';
  if (f.hungry && stageOf() >= 3) return 'Hat Hunger';
  if (f.home === CAMP) return 'Wohnt im Zelt';
  return warteGrund(f);
}
/* Was macht er gerade? Beruf, bei Bergleuten auch Suche oder Ebene */
const berufText = f => !JOBS[f.job] ? 'noch kein Beruf'
  : JOBS[f.job].n + (bergSuch(f) ? ' · sucht ' + SUCH[f.such].n : bergLvl(f) ? ' · Ebene ' + bergLvl(f) : '');
function folkKarte(f) {
  const bad = brauchtDich(f), l = lieferung(f);
  const unten = bad ? `<small class="bad">${bad}</small>`
    : l ? `<small><span class="lbar"><i style="width:${Math.round(l.p * 100)}%;background:${RINGS[l.art].c}"></i></span>${f.learn ? 'Lernt' : RINGS[l.art].t}</small>` : '';
  return `<button class="ft${bad ? ' warn' : ''}" data-act="folk:${esc(f.id)}">${folkImg(f.look, 52)}<span>${esc(f.n)}${f.skill ? ' ★' : ''}${wzHat(f) ? ' ' + itemSvg('werkzeug', 16) : ''}<small>${berufText(f)}</small>${unten}</span><i>›</i></button>`;
}
function folkMood(f) {
  if (JOBS[f.job] && f.pause) return ['#b3342a', 'Macht Pause: kein Gehalt bekommen'];
  const [c, w] = laune(f), m = missing(f);
  const what = w === 'Fröhlich' ? (JOBS[f.job] ? 'arbeitet schneller' : 'wartet auf Arbeit') : w === 'Mürrisch' ? 'arbeitet langsamer' : 'arbeitet normal';
  return [c, w + ': ' + what + (m.length ? '. ' + m.map(q => q.no).join(' ') : '')];
}
/* top = an diese Stelle scrollen; ohne Angabe bleibt eine schon offene Liste, wo sie ist */
function openFolkList(top) {
  const karte = $('#panel .card');
  if (typeof top !== 'number') top = !$('#panel').hidden && $('#folkList') ? karte.scrollTop : 0;
  const left = Math.max(0, Math.ceil((PAYDAY - S.payT) / 60)), w = wages(), zelt = zeltler().length;
  const gruppen = GRUPPEN.map(q => {
    const leute = S.folk.filter(f => gruppeVon(f) === q.k); if (!leute.length) return '';
    const n = leute.filter(brauchtDich).length, zu = GRP_ZU.has(q.k);
    return `<button class="fgrp" data-act="grp:${q.k}" aria-expanded="${!zu}">${zu ? '▸' : '▾'} ${q.n} <small>${leute.length}</small>${n ? `<em>${n} ${n > 1 ? 'brauchen' : 'braucht'} dich</em>` : ''}</button>` +
      (zu ? '' : `<div class="fgrid">${leute.map(folkKarte).join('')}</div>`);
  }).join('');
  openPanel(`<h2>Bewohner</h2><div class="fchips"><span><b>${S.folk.length}</b> Bewohner</span>${w ? `<span>Gehalt <b>${w}</b> Taler</span><span>Zahltag in <b>${left > 1 ? left + ' Minuten' : 'weniger als 1 Minute'}</b></span>` : ''}${stageOf() >= 3 ? `<span${S.food < S.folk.length * EAT ? ' class="no"' : ''}>Essen <b>${S.food}</b>, gebraucht <b>${S.folk.length * EAT}</b></span>` : ''}<button class="btn small soft" data-act="berufe">Was macht welcher Beruf?</button></div>
    <p>${zelt ? zelt + ' davon ' + (zelt > 1 ? 'wohnen' : 'wohnt') + ' im Zelt.' : S.folk.length + ' von ' + beds() + ' Betten belegt.'} ${S.folk.length < folkMax() ? 'Baue Häuser, dann kommen mehr.' : castleDone() ? 'Mehr passen nicht auf die Insel.' : 'Mehr kommen erst mit der Burg.'}</p>
    <div id="folkList">${gruppen || '<p>Noch wohnt niemand bei dir. Baue ein Haus!</p>'}</div>`);
  karte.scrollTop = top;
}
function openBerufe() {
  const karte = $('#panel .card'); listeOben = karte.scrollTop;
  openPanel(`<button class="btn small soft" data-act="folklist">‹ Alle Bewohner</button><h2>Berufe</h2>${Object.keys(JOBS).filter(jobShown).map(k => { const j = JOBS[k]; return `<p><b>${j.n}</b> (${j.pay} Taler Gehalt): ${j.d}${j.at ? ` ${jobSlots(k) ? 'Du hast ' + jobSlots(k) + '× ' + BUILDINGS[j.at].n + '.' : 'Dafür brauchst du ' + einB(j.at) + '.'}` : ''}</p>`; }).join('')}
    ${stageOf() >= 3 ? '<p>Fröhliche Bewohner arbeiten schneller, mürrische langsamer.</p>' : ''}`);
  karte.scrollTop = 0;
}
/* Das Fenster eines Bewohners mit allen Einstellungen */
function openFolk(f) {
  const karte = $('#panel .card'), offen = !$('#panel').hidden;
  const gleich = offen && $('#folkDetail') && $('#folkDetail').dataset.id === f.id, oben = gleich ? karte.scrollTop : 0;
  if (offen && $('#folkList')) listeOben = karte.scrollTop; else if (!gleich) listeOben = 0;
  const j = JOBS[f.job], [mc, mt] = folkMood(f), teil = (titel, html) => html ? `<div class="fsec">${titel ? `<h3>${titel}</h3>` : ''}${html}</div>` : '';
  const jobs = Object.keys(JOBS).filter(jobShown).map(k => `<button class="btn small${f.job === k ? '' : ' soft'}" data-act="job:${esc(f.id)}:${k}" ${f.job !== k && jobUsed(k) >= jobSlots(k) ? 'disabled' : ''}>${JOBS[k].n}</button>`).join('') +
    `<button class="btn small${f.job ? ' soft' : ''}" data-act="job:${esc(f.id)}:">Frei</button>`;
  const sagt = `„Ich wohne in ${esc(homeName(f.home))}. ${f.learn ? 'Ich lerne gerade in der Schule.' : ''}${j ? 'Ich bin ' + j.n + (f.skill ? ' und schon Meister' : '') + '.' + (f.pause ? ' Ich mache Pause, bis ich Gehalt bekomme.' : '') : 'Hast du Arbeit für mich?'}${missing(f).map(q => ({essen: ' Ich habe Hunger!', spass: ' Ich möchte spielen! Baue einen Brunnen.', schule: ' Ich möchte etwas lernen! Schicke mich in die Schule.', dach: ' Ich möchte wieder in einem Haus wohnen!'})[q.k] || '').join('')}“`;
  const arbeit = lieferungHtml(f) + (j && j.make && working(f) && werkFehlt(f) ? '<small>' + werkFehlt(f) + '</small>' : '') + vorratHtml(f) +
    (j && j.make && S.folk.filter(x => JOBS[x.job] && JOBS[x.job].make).length > 1 ? '<small>Alle Handwerker nehmen aus demselben Vorrat.</small>' : '');
  openPanel(`<div id="folkDetail" data-id="${esc(f.id)}"><button class="btn small soft" data-act="folklist">‹ Alle Bewohner</button>
    <div class="row">${folkImg(f.look, 80)}<span class="nm"><h2>${esc(f.n)}${f.skill ? ' ★' : ''}</h2><small>${j ? berufText(f) + ' · Gehalt ' + payOf(f) + ' Taler' : 'Noch ohne Beruf'}</small><small>${sagt}</small><small><span class="mood" style="background:${mc}"></span>${mt.split('.')[0]}</small><small>${needsHtml(f)}</small></span></div>
    ${f.pause && j && payOf(f) ? `<p><button class="btn wide" data-act="paynow:${esc(f.id)}" ${S.money >= payOf(f) ? '' : 'disabled'}>Jetzt bezahlen: ${payOf(f)} Taler</button></p>` : ''}
    ${teil('Arbeit', arbeit ? `<div class="nm">${arbeit}</div>` : '')}
    ${teil('', wzHtml(f, true))}
    ${f.job === 'berg' ? teil('In der Mine', suchButtons(f) + (bergSuch(f) || !lvlButtons(f) ? '' : '<div style="height:8px"></div>' + lvlButtons(f))) : ''}
    ${f.job === 'handel' ? teil('Verkaufen', `<span class="jobs"><small>Verkauft bis zu ${haendlerCap(f)} Sachen pro Zahltag.</small><button class="btn small" data-act="auftrag">Auftrag</button></span>`) : ''}
    ${teil('Beruf', `<span class="jobs">${jobs}</span>`)}
    ${teil('Name ändern', `<div class="newwho"><input id="folkName" value="${esc(f.n)}" maxlength="14" autocomplete="off" autocapitalize="words"><button class="btn small" data-act="folkname:${esc(f.id)}">Speichern</button></div>`)}</div>`);
  karte.scrollTop = oben;
}
/* Nach dem Zahltag: offenes Fenster auffrischen, aber nicht, während ein Name getippt wird */
function folkRefresh() {
  if ($('#panel').hidden) return;
  if ($('#folkList')) return openFolkList();
  const d = $('#folkDetail'), name = $('#folkName'); if (!d || !name || name.value !== name.defaultValue || document.activeElement === name) return;
  const f = S.folk.find(x => x.id === d.dataset.id); if (f) openFolk(f);
}
function uebersichtAct(a) {
  if (a === 'folklist') { openFolkList(listeOben); return true; }
  if (a === 'berufe') { openBerufe(); return true; }
  if (a.startsWith('grp:')) { const k = a.slice(4); if (!GRP_ZU.delete(k)) GRP_ZU.add(k); openFolkList(); return true; }
  return false;
}
