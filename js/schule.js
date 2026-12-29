/* Schatzinsel – Schule (3.5): Bewohner lernen und werden Meister in ihrem Beruf.
   Lernen kostet LEARN_COST Taler und dauert LEARN_TIME Sekunden Spielzeit; so lange arbeitet der Bewohner nicht und bekommt kein Gehalt.
   Meister schaffen das 1,5-Fache (in jedem Beruf) und bekommen die Hälfte mehr Gehalt. Ab Stufe 4 möchte jeder Bewohner einmal lernen (Bedürfnis).
   Gespeichert: f.skill (1 = Meister), f.learn (Sekunden, die noch fehlen). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* 3.9: Ausbildung teurer (vorher 20). Ein Meister verdient das in etwa 3 Spieltagen wieder herein. */
const LEARN_COST = 150, LEARN_TIME = PREVIEW ? 20 : 120;
BUILDINGS.schule = {n: 'Schule', d: 'Hier lernen deine Bewohner. Danach sind sie Meister und schaffen mehr.', spr: 'b_house2', tint: 'rgba(250,215,90,.38)', label: 'Schule', art: 'eine', size: [2, 2], stage: 4, once: true, cost: {holz: 40, stein: 60, ziegel: 30, taler: 400}};
OPEN.schule = () => openSchool();
const hasSchule = () => Object.values(S.build).includes('schule');
const skillPace = f => f.skill ? 2 / 3 : 1;   /* 4.20: Meister schaffen das 1,5-Fache */
NEEDS.push({k: 'schule', n: 'Schule', from: 4, ok: f => f.skill > 0 || f.learn > 0, no: 'Möchte etwas lernen. Schicke mich in die Schule!'});
STAGES[3].note = 'Deine Bewohner möchten jetzt Spaß haben und etwas lernen. Baue einen Brunnen und eine Schule!';
STAGEXTRA[4].push('Schule: Bewohner werden Meister');

function stepSchool(dt) {
  for (const f of S.folk) {
    if (!f.learn) continue;
    f.learn = Math.max(0, f.learn - dt); dirty = true;
    if (f.learn) continue;
    f.skill = 1; S.stats.learned = (S.stats.learned || 0) + 1; confetti();
    toast(f.n + ' ist jetzt Meister! ' + f.n + ' schafft jetzt mehr.');
    const o = VOBJ.find(v => builtAt(v) === 'schule');
    if (o && !inMine()) { const [cx, cy] = objFoot(o); ipop(cx, cy - TS * 2.6, f.n + ': Meister!', '#ffcc33'); }
    checkTasks(); hud();
  }
}
function openSchool() {
  const rows = S.folk.map(f => {
    const st = f.skill ? '<span class="pr">Meister ★</span>'
      : f.learn ? `<span class="pr">Lernt noch ${Math.ceil(f.learn / 60) > 1 ? 'etwa ' + Math.ceil(f.learn / 60) + ' Minuten' : Math.ceil(f.learn) + ' Sekunden'}</span>`
      : `<button class="btn small" data-act="learn:${esc(f.id)}" ${S.money >= LEARN_COST ? '' : 'disabled'}>Lernen: ${LEARN_COST} Taler</button>`;
    return `<div class="row">${folkImg(f.look, 48)}<span class="nm"><b>${esc(f.n)}</b><small>${JOBS[f.job] ? JOBS[f.job].n : 'Noch ohne Beruf'}</small></span>${st}</div>`;
  }).join('');
  openPanel(`<h2>Schule</h2><p>Wer hier lernt, wird <b>Meister</b>: Meister schaffen die Hälfte mehr und bekommen etwas mehr Gehalt.</p>
    <p>Lernen dauert ${LEARN_TIME >= 60 ? LEARN_TIME / 60 + ' Minuten' : LEARN_TIME + ' Sekunden'}. So lange arbeitet der Bewohner nicht.</p>${rows || '<p>Noch wohnt niemand bei dir.</p>'}${abrissKnopfVon('schule')}`);
}
function learn(f) {
  if (!f || f.skill || f.learn || S.money < LEARN_COST) return;
  S.money -= LEARN_COST; buche('schule', LEARN_COST); f.learn = LEARN_TIME; f.fee = LEARN_COST; delete WT[f.id]; dirty = true;
  toast(f.n + ' geht jetzt in die Schule.'); hud(); openSchool();
}
function schoolAct(a) {
  if (!a.startsWith('learn:')) return false;
  learn(S.folk.find(x => x.id === a.slice(6))); return true;
}
/* Im Dorf: Lernende gehen in die Schule und bleiben drin */
function schoolWalk(f, w) {
  if (w.job !== 'lernen') {
    w.job = 'lernen'; w.ph = null; w.hidden = false; w.path = []; w.t = 0;
    const o = VOBJ.find(v => builtAt(v) === 'schule');
    if (o) { const s = nearFree(o); go(w, s[0], 'school'); }
  } else if (!w.path.length) w.hidden = true;
  return true;
}
