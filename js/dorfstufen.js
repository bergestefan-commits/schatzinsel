/* Schatzinsel – Dorfstufen (3.1): Zelt, Haus, Siedlung, Dorf, Burg. Jede Stufe schaltet neue Gebäude frei.
   Gespeichert: S.stage (1 bis 5). Eine Stufe bleibt erreicht, auch wenn später etwas fehlt.
   Neue Gebäude tragen in BUILDINGS ein Feld stage; sie stehen dann automatisch in der Liste „Neu auf Stufe …“.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const STAGES = [
  {n: 'Zelt', d: 'Du schläfst im Zelt und suchst Schätze.', need: []},
  {n: 'Haus', d: 'Du hast ein eigenes Haus und kannst bauen.', need: [
    {t: 'Baue dein Haus', ok: () => !!S.build.home}]},
  {n: 'Siedlung', d: 'Ein paar Bewohner leben bei dir.', need: [
    {t: '2 Bewohner wohnen bei dir', ok: () => S.folk.length >= 2, n: () => Math.min(2, S.folk.length) + ' von 2'}]},
  {n: 'Dorf', d: 'Ein richtiges Dorf mit vielen Bewohnern.', need: [
    {t: '5 Bewohner wohnen bei dir', ok: () => S.folk.length >= 5, n: () => Math.min(5, S.folk.length) + ' von 5'}]},
  {n: 'Burg', d: 'Deine Burg steht. Du bist Burgherr der Insel!', need: [
    {t: 'Baue die Burg fertig', ok: () => (S.castle || 0) >= 4}]}
];
/* Was eine Stufe außer neuen Gebäuden noch freischaltet (Text) */
const STAGEXTRA = {2: ['Bauen: Häuser, Lager, Ziegelei, Schmiede'], 3: [], 4: [], 5: []};
const stageOf = () => S.stage || 1;
const stageName = n => STAGES[n - 1].n;
const stageOk = n => STAGES[n - 1].need.every(q => q.ok());
const unlocks = n => [...Object.values(BUILDINGS).filter(b => b.stage === n).map(b => b.n), ...(STAGEXTRA[n] || [])];
let STAGEUP = 0;   /* neue Stufe, deren Fest-Fenster noch gezeigt werden soll */

function checkStage() {
  let n = stageOf();
  while (n < STAGES.length && stageOk(n + 1)) n++;
  if (n === stageOf()) return;
  for (let i = stageOf() + 1; i <= n; i++) if (STAGEHOOK[i]) STAGEHOOK[i]();
  S.stage = n; STAGEUP = n; dirty = true; confetti();
}
/* Einmalige Geschenke oder Hinweise beim Erreichen einer Stufe (spätere Features hängen sich hier an) */
const STAGEHOOK = {};
/* Das Fenster zur neuen Stufe erst zeigen, wenn gerade nichts anderes offen ist */
function stepStage() {
  if (STAGEUP && $('#panel').hidden && !NEWCOMER && !VP.act && !picking && !asleep()) { const n = STAGEUP; STAGEUP = 0; openStageUp(n); }
}
function stageRow(cur) {
  return `<div class="stages">${STAGES.map((s, i) => `<span class="stg${i + 1 <= cur ? ' ok' : ''}${i + 1 === cur ? ' now' : ''}"><b>${i + 1}</b>${s.n}</span>`).join('')}</div>`;
}
const newList = n => { const u = unlocks(n); return u.length ? `<ul class="how">${u.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''; };
function openStageUp(n) {
  openPanel(`<h2>Stufe ${n}: ${stageName(n)}!</h2>${stageRow(n)}<p>${STAGES[n - 1].d}</p>
    ${unlocks(n).length ? '<h3>Das ist jetzt neu</h3>' + newList(n) : ''}${STAGES[n - 1].note ? `<p>${STAGES[n - 1].note}</p>` : ''}
    <button class="btn wide" data-act="start">Super!</button>`);
}
function openStage() {
  const n = stageOf(), next = STAGES[n];
  const need = next ? next.need.map(q => { const ok = q.ok(); return `<div class="task"><span class="dot ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</span><span>${q.t}${q.n && !ok ? `<small>${q.n()}</small>` : ''}</span></div>`; }).join('') : '';
  openPanel(`<h2>Dein Dorf</h2>${stageRow(n)}<p>Stufe ${n} von ${STAGES.length}: <b>${stageName(n)}</b>. ${STAGES[n - 1].d}</p>
    ${next ? `<h3>So erreichst du Stufe ${n + 1}: ${next.n}</h3>${need}${unlocks(n + 1).length ? `<h3>Dann ist neu</h3>${newList(n + 1)}` : ''}` : '<p>Du hast die höchste Stufe erreicht!</p>'}`);
}
/* Burgplatz: zeigt, wie weit das Dorf ist (gebaut wird die Burg ab Stufe 4, siehe 3.6) */
function openCastle() { openStage(); }
