/* Schatzinsel – Arbeit der Bewohner: Berufe, Ertragskiste an der Mine, Zahltag alle 3 Spielminuten, Pause ohne Gehalt, Bewohner-Übersicht.
   2.22: Steht ein Lager, gibt es keine Ertragskiste mehr. Die Bewohner bringen alles direkt ins Lager, der Rest aus der Kiste wird umgefüllt.
   2.11: Ein Bergmann kann sich spezialisieren (f.such). Er bringt dann nur diese eine Sache und keinen Stein.
   Gespeichert: f.job / f.pause / f.lvl / f.such pro Bewohner, S.chest (Inhalt der Kiste, mit Lager leer), S.payT (Sekunden seit dem letzten Zahltag),
   S.auftrag (2.10: was die Händlergehilfen verkaufen und wie viel übrig bleibt).
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const PAYDAY = 180;   /* Sekunden Spielzeit bis zum Zahltag */
const JOBS = {
  holz: {n: 'Holzfäller', d: 'Fällt Bäume. Bringt alle 20 Sekunden 1 Holz in die Kiste oder ins Lager.', pay: 4, every: 20},
  berg: {n: 'Bergmann', d: 'Gräbt in der Mine. Bringt alle 30 Sekunden 1 Stein, oft auch einen Schatz, in Ebene 1 auch Lehm. Du kannst ihn in eine Ebene schicken oder nur eine Sache suchen lassen.', pay: 8, every: 30},
  handel: {n: 'Händlergehilfe', d: 'Verkauft am Zahltag Sachen aus der Kiste oder dem Lager. Er bekommt 30 % mehr Taler dafür als du. Was er verkaufen darf, stellst du im Auftrag ein.', pay: 5, sell: 10}
};
const CHEST = {x: 13, y: 5};
const CHESTMAT = {holz: ['Holz', '#a8743f'], stein: ['Stein', '#8d8478'], lehm: ['Lehm', MATORE.lehm.c]};
const working = f => JOBS[f.job] && !f.pause && !f.learn;
const chestCount = () => Object.values(S.chest).reduce((a, b) => a + b, 0);
/* Gehalt: Meister (Schule) bekommen die Hälfte mehr; wer gerade lernt, bekommt nichts */
const payOf = f => JOBS[f.job] && !f.learn ? Math.round(JOBS[f.job].pay * (f.skill ? 1.5 : 1)) : 0;
const wages = () => S.folk.reduce((a, f) => a + payOf(f), 0);
const WT = {};   /* Sekunden bis zum nächsten Ertrag, pro Bewohner (wird nicht gespeichert) */
const WTM = {};  /* wie lange die laufende Runde insgesamt dauert (2.25, für den Ring) */
const FUND = {}; /* letzter Fund eines Bergmanns, für die Anzeige über Kiste/Lager (wird nicht gespeichert) */

/* Ebenen, in die schon gegraben wurde und die die Spitzhacke schafft: dahin kann man einen Bergmann schicken (2.12) */
function dugBands() {
  const s = new Set();
  for (const i of S.dug) { const y = (i / W) | 0; if (y > SURF) s.add(band(y)); }
  return [1, 2, 3, 4, 5].filter(b => s.has(b) && b <= S.pick + 1);
}
/* f.lvl = Ebene, in der der Bergmann gräbt; fehlt sie (oder geht sie nicht), gräbt er überall wie bisher */
const bergLvl = f => f.lvl && dugBands().includes(f.lvl) ? f.lvl : 0;
/* In Ebene 1 findet ein Bergmann auch Lehm (so oft wie Salz) – egal ob er nur dort oder überall gräbt.
   Wer nur in Ebene 1 gräbt, bringt am meisten Lehm, weil er jedes Mal dort sucht. */
const BERGTAB = {...ORETAB, 1: [...ORETAB[1], ['lehm', .07]]};
/* 4.20: Bergmann findet tiefer seltener einen Schatz (BERGCHANCE je Ebene) und braucht tiefer länger (BERGSLOW pro Ebene mehr Zeit) */
const BERGCHANCE = [0, .4, .35, .3, .25, .2], BERGSLOW = .15;
/* Ebene für den nächsten Fund: die eingestellte Ebene, sonst zufällig eine, die die Spitzhacke schafft */
function bergBand(lvl) { const bands = [1, 2, 3, 4, 5].filter(b => b <= S.pick + 1); return lvl || bands[(Math.random() * bands.length) | 0]; }
/* ---------- 2.11 Spezialisierte Bergleute ----------
   every = Sekunden pro Stück, pick = so gut muss deine Spitzhacke sein, band = in dieser Ebene sieht man ihn hacken.
   Die Zeiten sind so gewählt, dass ein Spezialist am Tag etwa so viel wert ist wie ein Bergmann, der alles sucht (tools/balance.py). */
const SUCH = {
  lehm: {n: 'Lehm', every: 30, pick: 0, band: 1},
  kohle: {n: 'Kohle', every: 40, pick: 1, band: 2},
  eisen: {n: 'Eisenerz', every: 40, pick: 1, band: 2},
  gold: {n: 'Gold', every: 150, pick: 2, band: 3},
  edel: {n: 'Edelsteine', every: 300, pick: 3, band: 4}
};
/* Ist die Spitzhacke wieder schlechter (abgenutzt), sucht er so lange alles */
const bergSuch = f => f.job === 'berg' && SUCH[f.such] && S.pick >= SUCH[f.such].pick ? f.such : '';
/* Edelsteine: Rubin, Saphir oder Smaragd, mit der Diamant-Spitzhacke jedes fünfte Mal ein Diamant */
function suchFund(s) {
  if (s !== 'edel') return s;
  return S.pick >= 4 && Math.random() < .2 ? 'diamant' : ['rubin', 'saphir', 'smaragd'][(Math.random() * 3) | 0];
}
/* Wie lange eine Runde bei diesem Bewohner dauert */
const workTime = f => (bergSuch(f) ? SUCH[f.such].every : JOBS[f.job].every) * pace(f) * wzTempo(f);   /* 2.9 */
/* Bergmann: ein Schatz aus Ebene b (in Ebene 1 auch Lehm) */
function mineFind(b) {
  const tab = BERGTAB[b];
  let v = Math.random() * tab.reduce((a, t) => a + t[1], 0);
  for (const [k, p] of tab) { if ((v -= p) <= 0) return k; }
  return tab[0][0];
}
/* Ertrag ablegen: ohne Lager in die Kiste, mit Lager direkt ins Lager (2.22) */
function put(k, n) { if (hasLager()) toLager(k, n); else S.chest[k] = (S.chest[k] || 0) + n; }
function toLager(k, n) {
  if (k === 'holz') S.wood += n; else if (k === 'stein') S.stone += n; else if (k === 'lehm') S.clay += n; else S.store[k] = (S.store[k] || 0) + n;
  zaehle(k, 'g', n); if (ITEMS[k]) S.found[k] = (S.found[k] || 0) + n;
}
/* Wurde gerade ein Lager gebaut: Kiste ins Lager umfüllen */
function chestToLager() {
  if (!hasLager() || !chestCount()) return;
  const n = chestCount();
  for (const k of Object.keys(S.chest)) {
    const n = S.chest[k], neu = neuAusKiste(k, n);
    if (n > neu) { if (k === 'holz') S.wood += n - neu; else if (k === 'stein') S.stone += n - neu; else if (k === 'lehm') S.clay += n - neu; else S.store[k] = (S.store[k] || 0) + n - neu; }
    if (neu) toLager(k, neu);
  }
  S.chest = {}; S.stats.chest = (S.stats.chest || 0) + n; dirty = true;
  toast('Was in der Ertragskiste lag, ist jetzt im Lager. Deine Bewohner bringen alles direkt dorthin.');
  hud();
}
/* Wohin die Bewohner ihren Ertrag bringen: zum Lager, sonst zur Kiste */
const dropObj = () => hasLager() ? VOBJ.find(o => o.k === 'plot' && S.build[o.id] === 'lager') : VOBJ.find(o => o.k === 'chest');
function stepWork(dt) {
  chestToLager();
  if (!$('#panel').hidden || !S.folk.some(f => JOBS[f.job])) return;
  brotStart();
  for (const f of S.folk) {
    const j = JOBS[f.job]; if (!working(f) || !j.every) continue;
    if (j.make && werkFehlt(f)) { delete WT[f.id]; continue; }   /* 3.9: ohne Zutaten keine Arbeit */
    wzStep(f, dt);   /* 2.9 */
    if (WT[f.id] == null) WT[f.id] = WTM[f.id] = workTime(f);
    WT[f.id] -= dt;
    if (WT[f.id] > 0) continue;
    WT[f.id] = workTime(f);
    const s = bergSuch(f);
    if (j.make) werkMachen(f);
    else if (s) { FUND[f.id] = suchFund(s); put(FUND[f.id], 1); }
    else if (f.job === 'berg') { const lv = bergLvl(f), b = bergBand(lv); WT[f.id] *= 1 + BERGSLOW * (b - 1); put('stein', 1); FUND[f.id] = Math.random() < BERGCHANCE[b] ? mineFind(b) : ''; if (FUND[f.id]) put(FUND[f.id], 1); }
    WTM[f.id] = WT[f.id];
    if (f.job === 'bauer' && ketteAn()) { ernteGetreide(f); dirty = true; continue; }
    if (j.food) { S.food += j.food; zaehle('essen', 'g', j.food); S.stats.food = (S.stats.food || 0) + j.food; foodPop(f, j); dirty = true; continue; }
    if (f.job === 'holz') put('holz', 1);
    workPop(f); dirty = true;
  }
  S.payT += dt;
  if (S.payT >= PAYDAY) { S.payT = 0; payday(); }
}
/* ---------- 2.25 Arbeitszeit sichtbar ----------
   Ein Ring über dem Kopf füllt sich bis zur nächsten Lieferung. Wer gerade in einem Gebäude ist (Mine, Bäckerei, Schule),
   hat seinen Ring über dem Gebäude. Nur Anzeige, am Tempo ändert sich nichts. */
const RINGS = {
  holz: {c: '#e39a4f', t: 'Nächstes Holz'}, stein: {c: '#cfc8bc', t: 'Nächster Stein'}, essen: {c: '#f7c948', t: 'Nächstes Essen'},
  taler: {c: '#ffcc33', t: 'Nächster Verkauf'},
  lehm: {c: MATORE.lehm.c, t: 'Nächster Lehm'}, kohle: {c: '#8f8f9c', t: 'Nächste Kohle'}, eisen: {c: ITEMS.eisen.c, t: 'Nächstes Eisenerz'},
  gold: {c: ITEMS.gold.c, t: 'Nächstes Gold'}, edel: {c: ITEMS.rubin.c, t: 'Nächster Edelstein'}, schule: {c: '#6fa3ff', t: 'Fertig gelernt'}, ziegel: {c: '#e8704a', t: 'Nächste Ziegel'}
};
/* Was kommt als Nächstes von diesem Bewohner? {art, rest (Sekunden), p (0 bis 1)}; null, wenn er gerade nichts tut */
function lieferung(f) {
  const stand = (art, rest, dauer) => ({art, rest: Math.max(0, rest), p: clamp(1 - rest / dauer, 0, 1)});
  if (f.learn) return stand('schule', f.learn, LEARN_TIME);
  if (!working(f)) return null;
  const j = JOBS[f.job];
  if (!j.every) return stand('taler', PAYDAY - S.payT, PAYDAY);
  if (j.make && werkFehlt(f)) return null;
  const dauer = WT[f.id] == null ? workTime(f) : WTM[f.id];
  return stand(j.make ? produktVon(f) : f.job === 'bauer' && ketteAn() ? 'getreide' : j.food ? 'essen' : f.job === 'holz' ? 'holz' : bergSuch(f) || 'stein', WT[f.id] == null ? dauer : WT[f.id], dauer);
}
function drawRing(x, y, r, l) {
  const c = RINGS[l.art].c;
  g.save(); g.lineCap = 'butt';
  g.fillStyle = 'rgba(30,18,8,.78)'; circle(x, y, r * 1.3);
  g.lineWidth = r * .42; g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * l.p); g.stroke();
  /* kleines Bild in der Mitte: was kommt */
  const s = r / 11;
  if (l.art === 'essen' || l.art === 'schule') needIcon(g, l.art, x, y, s);
  else {
    g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 1.5 * s;
    if (l.art === 'holz') { g.fillRect(x - 6 * s, y - 2.5 * s, 12 * s, 5 * s); g.strokeRect(x - 6 * s, y - 2.5 * s, 12 * s, 5 * s); }
    else if (l.art === 'ziegel') { g.fillRect(x - 6 * s, y - 3.5 * s, 12 * s, 7 * s); g.strokeRect(x - 6 * s, y - 3.5 * s, 12 * s, 7 * s); }
    else { g.beginPath(); g.ellipse(x, y, 5.5 * s, (l.art === 'taler' ? 5.5 : 4.5) * s, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  }
  g.restore();
}
/* Im Dorf: Ringe über den Gebäuden, für alle, die man gerade nicht sieht, und über dem Ofen der Ziegelei */
function drawHausRinge(sc) {
  const orte = new Map(), dazu = (o, l) => o && l && orte.set(o, [...(orte.get(o) || []), l]);
  for (const f of S.folk) {
    const w = FW[f.id]; if (!w || !w.hidden || festOn()) continue;
    dazu(f.learn ? VOBJ.find(v => builtAt(v) === 'schule') : f.job === 'berg' ? VOBJ.find(v => v.k === 'mine') : jobHome(f), lieferung(f));
  }
  if (S.kiln.q) dazu(VOBJ.find(v => builtAt(v) === 'ziegelei'), {art: 'ziegel', p: clamp(S.kiln.t / KILN_TIME, 0, 1)});
  const r = TS * .16;
  for (const [o, list] of orte) {
    const [cx, cy] = objFoot(o), y = o.k === 'mine' ? cy - TS * 2.5 : labelY(builtAt(o), cy, sc) - TS * .5;
    list.forEach((l, i) => drawRing(cx + (i - (list.length - 1) / 2) * r * 2.8, y, r, l));
  }
}
/* In der Bewohner-Übersicht: Balken mit der Restzeit */
function lieferungHtml(f) {
  const l = lieferung(f); if (!l) return '';
  const s = Math.max(1, Math.ceil(l.rest));
  return `<small><span class="lbar"><i style="width:${Math.round(l.p * 100)}%;background:${RINGS[l.art].c}"></i></span>${RINGS[l.art].t} in ${s < 60 ? s + (s === 1 ? ' Sekunde' : ' Sekunden') : 'etwa ' + Math.ceil(s / 60) + ' Minuten'}</small>`;
}
/* Kleine Anzeige über der Kiste (oder dem Lager), wenn etwas hineinkommt */
function workPop(f) {
  const o = dropObj();
  if (inMine() || !o || ['mueller', 'saeger', 'ziegler'].includes(f.job)) return;   /* die zeigen es an ihrem Gebäude */
  const [px, py] = objFoot(o);
  ipop(px, py - TS * (hasLager() ? 2 : 1.2), JOBS[f.job].make ? '+1 ' + wareName(FUND[f.id]) : f.job === 'holz' ? '+1 Holz' : bergSuch(f) && FUND[f.id] ? '+1 ' + wareName(FUND[f.id]) : '+1 Stein' + (FUND[f.id] === 'lehm' ? ' +1 Lehm' : ''), '#e0b07a');
}
/* ---------- 2.10 Händlergehilfe verkauft echte Ware ----------
   Am Zahltag verkauft jeder arbeitende Gehilfe bis zu JOBS.handel.sell Sachen (Meister und fröhliche mehr), erst aus der Kiste,
   dann aus dem Lager. Nur Waren mit Haken im Auftrag, und von jeder Sorte bleibt die eingestellte Menge liegen.
   Er bekommt HANDELPLUS mehr als der Händlerpreis. Ist nichts da, verkauft er nichts und kostet trotzdem Gehalt. */
const HANDELPLUS = 1.3;
const WAREN = {
  salz: {n: 'Salz', k: ['salz'], an: true, keep: 0},
  erz: {n: 'Kohle, Eisen und Gold', k: ['kohle', 'eisen', 'gold'], an: true, keep: 10},
  edel: {n: 'Edelsteine', k: ['rubin', 'saphir', 'smaragd', 'amethyst', 'diamant'], an: true, keep: 1},
  holz: {n: 'Holz', k: ['holz'], an: false, keep: 20},
  stein: {n: 'Stein', k: ['stein'], an: false, keep: 20}
};
const KEEPSTEPS = [0, 1, 2, 5, 10, 20, 30, 50, 100];
function auftrag() {
  S.auftrag = S.auftrag || {};
  for (const w in WAREN) if (!S.auftrag[w]) S.auftrag[w] = {an: WAREN[w].an, keep: WAREN[w].keep};
  return S.auftrag;
}
const wareName = k => ITEMS[k] ? ITEMS[k].n : CHESTMAT[k] ? CHESTMAT[k][0] : k;
const warePrice = k => ITEMS[k] ? ITEMS[k].p : k === 'ziegel' ? BRICK_SELL : k === 'bretter' ? BRETT_SELL : 1;
/* Wie viel liegt in Lager (ohne Rucksack und ohne Kiste)? Holz und Stein zählen nur mit Lager, sonst trägt sie der Spieler. */
const lagerHas = k => !hasLager() ? 0 : k === 'holz' ? S.wood : k === 'stein' ? S.stone : k === 'ziegel' ? S.brick : k === 'bretter' ? S.bretter || 0 : ITEMS[k] ? S.store[k] || 0 : 0;
const haendlerCap = f => Math.max(1, Math.round(JOBS.handel.sell / pace(f)));
/* Was die Gehilfen zusammen verkaufen dürfen: [[ding, Anzahl]], teuerste zuerst */
function zumVerkauf() {
  const a = auftrag(), out = [], res = reserviert();   /* 3.9: Zutaten für die Handwerker bleiben liegen */
  for (const w in WAREN) {
    if (!a[w].an) continue;
    for (const k of WAREN[w].k) { const n = (S.chest[k] || 0) + lagerHas(k) - Math.max(a[w].keep, res[k] || 0); if (n > 0) out.push([k, n]); }
  }
  return out.sort((x, y) => warePrice(y[0]) - warePrice(x[0]));
}
/* Nimmt n Stück aus der Kiste, dann aus dem Lager */
function nimmWare(k, n) {
  const c = Math.min(n, S.chest[k] || 0);
  if (c) { S.chest[k] -= c; neuAusKiste(k, c); if (!S.chest[k]) delete S.chest[k]; n -= c; }
  if (!n) return;
  if (k === 'holz') S.wood -= n; else if (k === 'stein') S.stone -= n; else if (k === 'ziegel') S.brick -= n; else if (k === 'bretter') S.bretter -= n;
  else { S.store[k] -= n; if (!S.store[k]) delete S.store[k]; }
}
/* Verkauft für alle arbeitenden Gehilfen; gibt {taler, sachen: {ding: n}, helfer} zurück */
function gehilfenVerkauf() {
  const helfer = S.folk.filter(f => f.job === 'handel' && working(f));
  let platz = helfer.reduce((a, f) => a + haendlerCap(f), 0), wert = 0;
  const sachen = {};
  for (const [k, n0] of zumVerkauf()) {
    if (platz <= 0) break;
    const n = Math.min(n0, platz);
    nimmWare(k, n); platz -= n; wert += n * warePrice(k); sachen[k] = n; zaehle(k, 'h', n);
  }
  const taler = Math.round(wert * HANDELPLUS);
  if (taler) { S.money += taler; buche('handel', taler); S.stats.helper = (S.stats.helper || 0) + taler; }
  return {taler, sachen, helfer: helfer.length};
}
function verkaufText(v) {
  if (!v.helfer) return '';
  const teile = Object.keys(v.sachen).map(k => v.sachen[k] + ' ' + wareName(k));
  const wer = v.helfer > 1 ? 'Deine Händlergehilfen' : 'Dein Händlergehilfe';
  if (!teile.length) return wer + (v.helfer > 1 ? ' haben' : ' hat') + ' nichts zu verkaufen. ';
  return wer + (v.helfer > 1 ? ' verkaufen ' : ' verkauft ') + (teile.length > 1 ? teile.slice(0, -1).join(', ') + ' und ' + teile[teile.length - 1] : teile[0]) + ' für ' + v.taler + ' Taler. ';
}
function payday() {
  let paid = 0; const sad = [];
  const v = gehilfenVerkauf(), earned = v.taler;
  const food = feed();
  for (const f of S.folk) {
    const j = JOBS[f.job], p = payOf(f); if (!j || !p) continue;
    if (S.money >= p) { S.money -= p; buche('gehalt', p); paid += p; f.pause = false; }
    else { f.pause = true; sad.push(f.n); }
  }
  S.stats.paid = (S.stats.paid || 0) + paid;
  let msg = 'Zahltag! ' + food + verkaufText(v) + (paid ? 'Du zahlst ' + paid + ' Taler Gehalt.' : '');
  if (sad.length) msg += ' Kein Geld für ' + sad.join(' und ') + '. ' + (sad.length > 1 ? 'Sie machen' : sad[0] + ' macht') + ' Pause.';
  toast(msg.trim());
  if (!inMine() && earned - paid) { const [px, py] = vC(VP.fx, VP.fy); ipop(px, py - TS * 1.4, (earned - paid > 0 ? '+' : '') + (earned - paid) + ' Taler', '#ffcc33'); }
  dirty = true; checkTasks(); hud();
  if (!$('#panel').hidden && $('#folkList')) openFolkList();
}
/* Ein Bewohner in Pause kann sofort bezahlt werden und arbeitet dann weiter */
function payNow(f) {
  const j = JOBS[f.job], p = payOf(f); if (!j || !f.pause || S.money < p) return;
  S.money -= p; buche('gehalt', p); f.pause = false; S.stats.paid = (S.stats.paid || 0) + p; dirty = true;
  toast(f.n + ' arbeitet wieder!'); checkTasks(); hud();
}
function setJob(f, k) {
  if (k && !JOBS[k]) return;
  if (k && f.job !== k && jobUsed(k) >= jobSlots(k)) return toast(jobSlots(k) ? 'Hier ist schon jemand. Baue noch ' + einB(JOBS[k].at) + '!' : 'Dafür brauchst du erst ' + einB(JOBS[k].at) + '.');
  f.job = k; delete WT[f.id]; if (k !== 'berg') { delete f.lvl; delete f.such; } dirty = true;
  if (k) toast(f.n + ' ist jetzt ' + JOBS[k].n + '.');
  checkTasks(); hud();
}

/* ---------- Ertragskiste ---------- */
function takeChest() {
  let got = 0;
  for (const k of Object.keys(S.chest)) {
    let n = S.chest[k];
    if (k === 'holz') { n = Math.min(n, Math.max(0, matCap() - S.wood)); S.wood += n; }
    else if (k === 'stein') { n = Math.min(n, Math.max(0, matCap() - S.stone)); S.stone += n; }
    else if (k === 'lehm') { n = Math.min(n, Math.max(0, matCap() - S.clay)); S.clay += n; }
    else if (hasLager()) { S.store[k] = (S.store[k] || 0) + n; }
    else { n = Math.min(n, Math.max(0, cap() - bagCount())); if (n) S.inv[k] = (S.inv[k] || 0) + n; }
    if (n) { S.chest[k] -= n; got += n; const neu = neuAusKiste(k, n); zaehle(k, 'g', neu); if (ITEMS[k] && neu) S.found[k] = (S.found[k] || 0) + neu; }
    if (!S.chest[k]) delete S.chest[k];
  }
  if (got) { S.stats.chest = (S.stats.chest || 0) + got; dirty = true; }
  toast(got ? (chestCount() ? 'Du nimmst ' + got + ' Sachen. Für den Rest ist kein Platz.' : 'Du nimmst alles aus der Kiste.') : 'Dafür hast du keinen Platz mehr.');
  checkTasks(); hud(); openChest();
}
function openChest() {
  const rows = Object.keys(S.chest).map(k => {
    const m = CHESTMAT[k], it = ITEMS[k];
    return `<div class="row">${m ? blobSvg(m[1]) : itemSvg(k)}<span class="nm">${S.chest[k]} × ${m ? m[0] : it.n}</span></div>`;
  }).join('');
  openPanel(`<h2>Ertragskiste</h2><p>Hier legen deine Bewohner ab, was sie geschafft haben. Baust du ein Lager, bringen sie alles direkt dorthin.</p>
    ${rows || '<p>Die Kiste ist leer.</p>'}${rows ? '<button class="btn wide" data-act="chest">Alles nehmen</button>' : ''}`);
}
function drawChest(cx, cy, sc) {
  const w = 22 * sc, h = 16 * sc;
  if (!gebChest('kiste', cx, cy, sc)) {
  if (!SCHATTEN) { g.fillStyle = 'rgba(22,28,46,.22)'; g.beginPath(); g.ellipse(cx, cy, w * 1.2, 5 * sc, 0, 0, Math.PI * 2); g.fill(); }
  g.lineJoin = 'round'; g.lineWidth = 2.5 * sc; g.strokeStyle = INK;
  g.fillStyle = '#9b6a3c'; g.fillRect(cx - w, cy - h * 1.6, w * 2, h * 1.6); g.strokeRect(cx - w, cy - h * 1.6, w * 2, h * 1.6);
  g.fillStyle = '#b5824a'; g.beginPath(); g.moveTo(cx - w, cy - h * 1.6); g.quadraticCurveTo(cx, cy - h * 2.6, cx + w, cy - h * 1.6); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f0c35a'; g.fillRect(cx - 4 * sc, cy - h * 1.75, 8 * sc, 9 * sc); g.strokeRect(cx - 4 * sc, cy - h * 1.75, 8 * sc, 9 * sc);
  }
  const n = chestCount();
  if (n) {
    g.fillStyle = '#c8412e'; circle(cx + w, cy - h * 2.4, 11 * sc);
    g.font = `700 ${Math.round(13 * sc)}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(n > 99 ? '99+' : n, cx + w, cy - h * 2.4 + 1);
  }
}

/* ---------- Bewohner-Übersicht ---------- */
function folkMood(f) {
  if (JOBS[f.job] && f.pause) return ['#b3342a', 'Macht Pause: kein Gehalt bekommen'];
  const [c, w] = laune(f), m = missing(f);
  const what = w === 'Fröhlich' ? (JOBS[f.job] ? 'arbeitet schneller' : 'wartet auf Arbeit') : w === 'Mürrisch' ? 'arbeitet langsamer' : 'arbeitet normal';
  return [c, w + ': ' + what + (m.length ? '. ' + m.map(q => q.no).join(' ') : '')];
}
function openFolkList() {
  const left = Math.max(0, Math.ceil((PAYDAY - S.payT) / 60));
  const rows = S.folk.map(f => {
    const j = JOBS[f.job], [mc, mt] = folkMood(f);
    const jobs = Object.keys(JOBS).filter(jobShown).map(k => `<button class="btn small${f.job === k ? '' : ' soft'}" data-act="job:${esc(f.id)}:${k}" ${f.job !== k && jobUsed(k) >= jobSlots(k) ? 'disabled' : ''}>${JOBS[k].n}</button>`).join('') +
      `<button class="btn small${f.job ? ' soft' : ''}" data-act="job:${esc(f.id)}:">Frei</button>`;
    return `<div class="row frow">${folkImg(f.look, 56)}<span class="nm"><b>${esc(f.n)}</b> <button class="link" data-act="folk:${esc(f.id)}">Name ändern</button>
      <small>${j ? j.n + (f.skill ? ' (Meister ★)' : '') + (bergSuch(f) ? ' · sucht ' + SUCH[f.such].n : bergLvl(f) ? ' · gräbt in Ebene ' + bergLvl(f) : '') + ' · Gehalt ' + payOf(f) + ' Taler' + (f.learn ? ' · lernt gerade in der Schule' : '') : 'Noch ohne Beruf' + (f.skill ? ' · Meister ★' : '')}</small>${lieferungHtml(f)}${j && j.make && working(f) && werkFehlt(f) ? '<small>' + werkFehlt(f) + '</small>' : ''}${vorratHtml(f)}<small><span class="mood" style="background:${mc}"></span>${mt}</small><small>${needsHtml(f)}</small></span>
      ${f.pause && j && payOf(f) ? `<button class="btn small" data-act="paynow:${esc(f.id)}" ${S.money >= payOf(f) ? '' : 'disabled'}>Jetzt bezahlen: ${payOf(f)} Taler</button>` : ''}
      <span class="jobs">${jobs}</span>${wzHtml(f, true)}${f.job === 'berg' ? suchButtons(f) + (bergSuch(f) ? '' : lvlButtons(f)) : ''}${f.job === 'handel' ? `<span class="jobs lvls"><small>Verkauft bis zu ${haendlerCap(f)} Sachen pro Zahltag.</small><button class="btn small" data-act="auftrag">Auftrag</button></span>` : ''}</div>`;
  }).join('');
  const w = wages();
  openPanel(`<h2>Bewohner</h2><p>${zeltler().length ? S.folk.length + ' Bewohner, ' + zeltler().length + ' davon im Zelt.' : S.folk.length + ' von ' + beds() + ' Betten belegt.'} ${S.folk.length < folkMax() ? 'Baue Häuser, dann kommen mehr.' : castleDone() ? 'Mehr passen nicht auf die Insel.' : 'Mehr kommen erst mit der Burg.'}</p>
    <p>${w ? `Gehalt zusammen: <b>${w} Taler</b> pro Zahltag. Nächster Zahltag in ${left > 1 ? 'etwa ' + left + ' Minuten' : 'weniger als 1 Minute'}.` : 'Gib deinen Bewohnern einen Beruf. Dann arbeiten sie für dich.'}</p>
    ${S.folk.filter(f => JOBS[f.job] && JOBS[f.job].make).length > 1 ? '<p>Alle Handwerker nehmen aus demselben Vorrat.</p>' : ''}
    <div id="folkList">${rows || '<p>Noch wohnt niemand bei dir. Baue ein Haus!</p>'}</div>
    ${stageOf() >= 3 ? `<p>Essen: <b>${S.food}</b> im Vorrat. Am Zahltag isst jeder Bewohner ${EAT} Essen, zusammen ${S.folk.length * EAT}.</p>` : ''}
    <h3>Berufe</h3>${Object.keys(JOBS).filter(jobShown).map(k => { const j = JOBS[k]; return `<p><b>${j.n}</b> (${j.pay} Taler Gehalt): ${j.d}${j.at ? ` ${jobSlots(k) ? 'Du hast ' + jobSlots(k) + '× ' + BUILDINGS[j.at].n + '.' : 'Dafür brauchst du ' + einB(j.at) + '.'}` : ''}</p>`; }).join('')}
    ${stageOf() >= 3 ? '<p>Fröhliche Bewohner arbeiten schneller, mürrische langsamer.</p>' : ''}`);
}
/* 2.11 Knöpfe: was sucht der Bergmann? Nur, was deine Spitzhacke schon schafft */
function suchButtons(f) {
  const ks = Object.keys(SUCH).filter(k => S.pick >= SUCH[k].pick), cur = bergSuch(f);
  return `<span class="jobs lvls"><small>Sucht:</small><button class="btn small${cur ? ' soft' : ''}" data-act="such:${esc(f.id)}:">Alles</button>` +
    ks.map(k => `<button class="btn small${cur === k ? '' : ' soft'}" data-act="such:${esc(f.id)}:${k}">${SUCH[k].n}</button>`).join('') +
    (cur ? `<small>Ein Stück etwa alle ${Math.round(workTime(f))} Sekunden, kein Stein.</small>` : '') + '</span>';
}
function setSuch(f, k) {
  if (k && !(SUCH[k] && S.pick >= SUCH[k].pick)) return;
  if (k) { f.such = k; delete f.lvl; } else delete f.such;
  delete WT[f.id]; delete FUND[f.id]; MW[f.id] = null; dirty = true;
  toast(k ? f.n + ' sucht jetzt nur ' + SUCH[k].n + '.' : f.n + ' sucht jetzt alles.');
}
/* Knöpfe: in welcher Ebene gräbt der Bergmann? Nur Ebenen, in die du schon gegraben hast */
function lvlButtons(f) {
  const bs = dugBands(), cur = bergLvl(f);
  if (!bs.length) return '';
  return `<span class="jobs lvls"><small>Gräbt in:</small><button class="btn small${cur ? ' soft' : ''}" data-act="lvl:${esc(f.id)}:0">Überall</button>` +
    bs.map(b => `<button class="btn small${cur === b ? '' : ' soft'}" data-act="lvl:${esc(f.id)}:${b}">Ebene ${b}</button>`).join('') + '</span>';
}
function setLvl(f, b) {
  b = +b || 0;
  if (b && !dugBands().includes(b)) return;
  if (b) f.lvl = b; else delete f.lvl;
  delete f.such; MW[f.id] = null; dirty = true;
  toast(b ? f.n + ' gräbt jetzt in Ebene ' + b + '.' + (b === 1 ? ' Dort gibt es auch Lehm.' : '') : f.n + ' gräbt jetzt überall.');
}
/* Auftrag für die Händlergehilfen: Haken pro Ware und wie viel immer übrig bleibt */
function openAuftrag() {
  const a = auftrag();
  const rows = Object.keys(WAREN).map(w => {
    const ware = WAREN[w], o = a[w];
    const da = ware.k.reduce((s, k) => s + (S.chest[k] || 0) + lagerHas(k), 0);
    const icon = ware.k.length > 1 ? itemSvg(ware.k[ware.k.length - 1]) : ITEMS[ware.k[0]] ? itemSvg(ware.k[0]) : blobSvg(CHESTMAT[ware.k[0]][1]);
    return `<div class="row">${icon}<span class="nm"><b>${ware.n}</b><small>Da: ${da}${ware.k.length > 1 ? ' · Behalte von jeder Sorte' : ' · Behalte'} <b>${o.keep}</b></small></span>
      <span class="sb"><button class="btn small soft" data-act="auf:${w}:-" ${o.keep ? '' : 'disabled'}>−</button><button class="btn small soft" data-act="auf:${w}:+" ${o.keep >= KEEPSTEPS[KEEPSTEPS.length - 1] ? 'disabled' : ''}>+</button>
      <button class="btn small${o.an ? '' : ' soft'}" data-act="auf:${w}:an">${o.an ? '✓ Verkaufen' : 'Nicht verkaufen'}</button></span></div>`;
  }).join('');
  const liste = zumVerkauf();
  openPanel(`<h2>Auftrag für den Händlergehilfen</h2><p>Am Zahltag verkauft er, was ${hasLager() ? 'im Lager' : 'in der Kiste'} liegt. Er bekommt 30 % mehr Taler als du beim Händler. Mit „Behalte“ bleibt immer etwas übrig.</p>
    ${rows}<p>${liste.length ? 'Zum Verkauf bereit: ' + liste.reduce((s, x) => s + x[1], 0) + ' Sachen.' : 'Gerade gibt es nichts zu verkaufen. Dann wartet er.'}</p>
    <button class="btn wide" data-act="folklist">Zurück zu den Bewohnern</button>`);
}
function auftragAct(w, k) {
  const o = auftrag()[w]; if (!o) return;
  if (k === 'an') o.an = !o.an;
  else { const i = KEEPSTEPS.findIndex(x => x >= o.keep); const j = k === '+' ? (KEEPSTEPS[i] > o.keep ? i : i + 1) : i - 1; o.keep = KEEPSTEPS[Math.max(0, Math.min(KEEPSTEPS.length - 1, j))]; }
  dirty = true; openAuftrag();
}
function workAct(a) {
  if (a === 'chest') { takeChest(); return true; }
  if (a === 'auftrag') { openAuftrag(); return true; }
  if (a.startsWith('auf:')) { const [, w, k] = a.split(':'); auftragAct(w, k); return true; }
  if (a === 'folklist') { openFolkList(); return true; }
  const [c, id, k] = a.split(':'), f = S.folk.find(x => x.id === id);
  if (c === 'job' && f) { setJob(f, k); openFolkList(); return true; }
  if (c === 'lvl' && f) { setLvl(f, k); openFolkList(); return true; }
  if (c === 'such' && f) { setSuch(f, k); openFolkList(); return true; }
  if (wzAct(a)) return true;
  if (schoolAct(a)) return true;
  if (werkAct(a)) return true;
  if (c === 'paynow' && f) { payNow(f); openFolkList(); return true; }
  if (c === 'folk' && f) { openFolk(f); return true; }
  return false;
}

/* ---------- Sichtbare Arbeit (2.8) ----------
   Holzfäller: zum Baum, hacken, Holz zur Kiste (mit Lager zum Lager). Bergmann: in die Mine, nach einer Weile mit Stein zur Kiste (oder zum Lager).
   Händlergehilfe: steht beim Händler. Die Wege sind nur zum Anschauen; verkauft wird am Zahltag (2.10). */
const TRADERSPOTS = [[6, 5], [4, 6], [5, 6], [3, 5]];
const nearFree = (o, list) => (list || around(o)).filter(([a, b]) => vwalk(a, b));
function go(w, spot, ph) {
  if (!spot) { w.t = 2; return; }
  const p = vpath(vbfs(w), spot[0], spot[1]);
  if (!p) { w.t = 2; return; }
  w.path = p; w.ph = ph;
}
function pickTree(w) {
  const trees = VOBJ.filter(o => o.k === 'tree' && seen(o.x, o.y) && treeUp(o.x + ',' + o.y) && nearFree(o).length)
    .sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y));
  return trees[(Math.random() * Math.min(3, trees.length)) | 0];
}
const chestSpot = () => { const o = dropObj(); return o && nearFree(o)[0]; };
/* Gibt true zurück, wenn der Bewohner gerade arbeitet (sonst läuft er wie gewohnt herum) */
function doWork(f, w, dt) {
  if (f.learn) return schoolWalk(f, w);
  if (!working(f) || !dropObj()) { if (w.job) { w.job = null; w.ph = null; w.hidden = false; w.t = 0; } return false; }
  if (w.job !== f.job) { w.job = f.job; w.ph = 'start'; w.hidden = false; w.t = 0; w.path = []; }
  if (w.path.length) return true;
  if (w.t > 0) { w.t -= dt; return true; }
  const ph = w.ph;
  if (f.job === 'holz') {
    if (ph === 'totree') { w.ph = 'chop'; w.t = 6 + Math.random() * 3; if (w.tree) w.dir = Math.sign(w.tree.x - w.x) || w.dir; }
    else if (ph === 'chop') go(w, chestSpot(), 'tochest');
    else if (ph === 'tochest') { w.ph = 'drop'; w.t = .8; }
    else { const o = pickTree(w); w.tree = o; go(w, o && nearFree(o)[(Math.random() * nearFree(o).length) | 0], 'totree'); }
  } else if (f.job === 'berg') {
    if (ph === 'todoor') { w.ph = 'inside'; w.hidden = true; w.t = 15 + Math.random() * 8; }
    else if (ph === 'inside') { w.hidden = false; go(w, chestSpot(), 'tochest'); }
    else if (ph === 'tochest') { w.ph = 'drop'; w.t = .8; }
    else go(w, [VMINE.x, VMINE.y], 'todoor');
  } else if (JOBS[f.job].at) {
    const o = jobHome(f);
    if (!o) { w.t = 3; return true; }
    /* 3.9: Der Bäcker holt Wasser am Brunnen und trägt es in die Bäckerei */
    if (f.job === 'baecker') {
      const b = hasBrunnen() && VOBJ.find(v => builtAt(v) === 'brunnen');
      if (b && (ph === 'start' || ph === 'rest')) { const s = nearFree(b); go(w, s[(Math.random() * s.length) | 0], 'towell'); return true; }
      if (ph === 'towell') { w.ph = 'water'; w.t = 1.5; return true; }
      if (ph === 'atwork') w.wasser = false;
      if (ph === 'water') w.wasser = true;
    }
    if (ph === 'toat') { w.ph = 'atwork'; w.t = 8 + Math.random() * 6; w.hidden = f.job === 'baecker' || !!JOBS[f.job].make; w.dir = Math.sign(o.x - w.x) || w.dir; }
    else if (ph === 'atwork') { w.hidden = false; w.ph = 'rest'; w.t = 1 + Math.random() * 2; }
    else { const s = nearFree(o); go(w, s[(Math.random() * s.length) | 0], 'toat'); }
  } else if (f.job === 'handel') {
    if (ph === 'toshop') { w.ph = 'shop'; w.t = 6 + Math.random() * 6; w.dir = Math.sign(4.5 - w.x) || -1; }
    else { const s = nearFree(null, TRADERSPOTS); go(w, s[(Math.random() * s.length) | 0], 'toshop'); }
  }
  return true;
}
function drawEimer(x, y, sc) {
  g.lineWidth = 2; g.strokeStyle = INK; g.fillStyle = '#9b6a3c';
  g.beginPath(); g.moveTo(x - 8 * sc, y - 6 * sc); g.lineTo(x + 8 * sc, y - 6 * sc); g.lineTo(x + 6 * sc, y + 6 * sc); g.lineTo(x - 6 * sc, y + 6 * sc); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#4fb8d6'; g.beginPath(); g.ellipse(x, y - 6 * sc, 7 * sc, 2.5 * sc, 0, 0, Math.PI * 2); g.fill(); g.stroke();
}
/* Was der Bewohner gerade trägt (über dem Kopf) */
function drawCarry(f, w, px, py, sc) {
  if (w.ph === 'toat' && w.wasser) return drawEimer(px, py - TS * .92 + Math.sin(w.walk * 12) * 1.5, sc);
  if (w.ph !== 'tochest') return;
  const c = f.job === 'holz' ? '#a8743f' : '#8d8478', y = py - TS * .92 + Math.sin(w.walk * 12) * 1.5;
  g.lineWidth = 2; g.strokeStyle = INK; g.fillStyle = c;
  if (f.job === 'holz') { g.fillRect(px - 11 * sc, y - 5 * sc, 22 * sc, 8 * sc); g.strokeRect(px - 11 * sc, y - 5 * sc, 22 * sc, 8 * sc); }
  else { g.beginPath(); g.ellipse(px, y, 9 * sc, 7 * sc, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
}
/* In der Mine: arbeitende Bergleute stehen an Tunnelwänden und hacken */
const MW = {};
function mineSpot(lvl) {
  const c = [];
  for (const i of S.dug) {
    const x = i % W, y = (i / W) | 0;
    if (stand(x, y) && (y <= SURF || band(y) <= 5) && (solid(tl(x - 1, y)) || solid(tl(x + 1, y))) && (!lvl || (y > SURF && band(y) === lvl))) c.push([x, y]);
  }
  if (!c.length && lvl) return mineSpot(0);
  if (!c.length) return [MINEX + 3 + ((Math.random() * 4) | 0), SURF - 1];
  return c[(Math.random() * c.length) | 0];
}
function drawMineFolk() {
  const sc = T * 1.2 / 75 * .92;
  for (const f of S.folk) {
    if (f.job !== 'berg' || !working(f)) continue;
    let m = MW[f.id];
    if (!m || clock > m.until || !stand(m.x, m.y)) {
      const [x, y] = mineSpot(bergSuch(f) && dugBands().includes(SUCH[f.such].band) ? SUCH[f.such].band : bergLvl(f)); m = MW[f.id] = {x, y, until: clock + 12 + Math.random() * 10};
      m.dir = solid(tl(x + 1, y)) ? 1 : solid(tl(x - 1, y)) ? -1 : (Math.random() < .5 ? -1 : 1);
    }
    const px = m.x * T + T / 2 - cam.x, py = m.y * T + T - cam.y - T * .06;
    if (px < -T * 2 || px > vw + T * 2 || py < -T * 2 || py > vh + T * 2) continue;
    drawPawnLook('p_pick', clock * 7 + f.look, px, py, m.dir, sc, f.look);
    g.font = `600 ${Math.round(T * .26)}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3; g.strokeStyle = 'rgba(30,18,8,.7)'; g.strokeText(f.n, px, py - T * 1.15);
    g.fillStyle = '#fff'; g.fillText(f.n, px, py - T * 1.15);
    drawRing(px, py - T * 1.58, T * .18, lieferung(f));
  }
}
