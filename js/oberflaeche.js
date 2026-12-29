/* Schatzinsel – Effekte, Anzeige oben, Fenster: Händler, Bauen, Lager, Rucksack, Aufgaben, Menü. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ---------- Effekte ---------- */
function pop(x, y, text, c) { pops.push({x: x + .5, y: y + .2, text, c, life: 1.6}); }
function ipop(sx, sy, text, c) { pops.push({sx: sx + cam.ix, sy: sy + cam.iy, text, c, life: 1.6, iso: true}); }
function burst(x, y, c, n) { for (let i = 0; i < n; i++) parts.push({x, y, vx: (Math.random() - .5) * 4, vy: -Math.random() * 4, c, life: .6 + Math.random() * .4, s: .08 + Math.random() * .06}); }
function confetti() { const cs = ['#e0284f', '#ffcc33', '#2f6fe4', '#1fb36b', '#fff']; for (let i = 0; i < 40; i++) parts.push({x: inMine() ? P.fx + .5 : 0, y: inMine() ? P.fy : 0, vx: (Math.random() - .5) * 8, vy: -3 - Math.random() * 6, c: cs[i % 5], life: 1.4 + Math.random(), s: .1, scr: !inMine()}); }
let toastT = 0;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3200); }

/* ---------- Anzeige oben und Ziel ---------- */
function hud() {
  sceneUi();
  $('#hMoney').textContent = S.money;
  $('#hBag').textContent = bagCount() + '/' + cap();
  $('#hStone').textContent = hasLager() ? S.stone : S.stone + '/' + MAT_CAP;
  $('#hWood').textContent = hasLager() ? S.wood : S.wood + '/' + MAT_CAP;
  $('#hClay').textContent = hasLager() ? S.clay : S.clay + '/' + MAT_CAP; $('#hClayC').hidden = !S.clay && !S.stats.clay;
  $('#hBoard').textContent = S.bretter || 0; $('#hBoardC').hidden = !S.bretter;
  $('#hBrick').textContent = S.brick; $('#hBrickC').hidden = !S.brick && !S.stats.fired && !S.stats.bought;
  $('#hFolk').textContent = zeltler().length ? S.folk.length : S.folk.length + '/' + beds(); $('#hFolkC').hidden = !S.folk.length && !beds();
  $('#hFood').textContent = S.food; $('#hFoodC').hidden = stageOf() < 3;
  $('#hStage').textContent = stageOf(); $('#hStageN').textContent = stageName(stageOf());
  $('#hPick').textContent = PICKS[S.pick];
  $('#hPickC').style.background = PICKCOL[S.pick];
  const dur = $('#hDur'); dur.hidden = !S.pick;
  if (S.pick) { const f = pickLeft() / PICKDUR[S.pick]; dur.firstChild.style.width = Math.round(f * 100) + '%'; dur.firstChild.style.background = f > .5 ? '#3fa34d' : f > .25 ? '#e7a325' : '#d2412f'; }
  const t = TASKS.find(t => !S.done.includes(t.id));
  $('#goalT').textContent = t ? t.t + (t.n ? ' (' + t.n() + ')' : '') : 'Alles geschafft!';
  $('#goalD').textContent = t ? t.d : 'Du hast alle Aufgaben geschafft!';
}

/* ---------- Fenster ---------- */
const gemSvg = (c, s = 28) => `<svg width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 3L25 14L14 25L3 14Z" fill="${c}" stroke="#2a1d12" stroke-width="2"/><path d="M14 7L19 12" stroke="#fff" stroke-width="2" opacity=".7"/></svg>`;
/* 3.9: Eigene Bildchen für hergestellte Ware, Schätze bleiben Rauten */
const warenBild = (s, inhalt) => `<svg width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true" stroke="#2a1d12" stroke-width="2" stroke-linejoin="round">${inhalt}</svg>`;
const goldRing = stein => `<circle cx="14" cy="17" r="7.5" fill="none" stroke-width="6.5"/><circle cx="14" cy="17" r="7.5" fill="none" stroke="#ffcc33" stroke-width="3"/><path d="M14 3L19 8L14 13L9 8Z" fill="${stein}"/>`;
const WARENBILD = {
  barren: '<path d="M3 21L8 10H20L25 21Z" fill="#aab4c2"/><path d="M9 13H18" stroke="#fff" opacity=".7"/>',
  werkzeug: '<path d="M10 25L16 10" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><path d="M8 7L20 3L24 11L19 13L18 10L10 13Z" fill="#8c96a6"/>',
  kette: '<path d="M5 6Q7 24 14 23Q21 24 23 6" fill="none" stroke-width="5.5" stroke-linecap="round"/><path d="M5 6Q7 24 14 23Q21 24 23 6" fill="none" stroke="#ffcc33" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 1.5"/>',
  ring: goldRing('#e0284f'), diaring: goldRing('#9ff3ff'),
  krone: '<path d="M4 22L3 7L10 13L14 4L18 13L25 7L24 22Z" fill="#ffd84d"/><circle cx="14" cy="18" r="2.4" fill="#e0284f"/>'
};
const itemSvg = (k, s = 28) => WARENBILD[k] ? warenBild(s, WARENBILD[k]) : gemSvg(ITEMS[k].c, s);
const blobSvg = c => `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 18C4 11 9 6 15 6C22 6 25 12 23 18C21 23 8 24 5 18Z" fill="${c}" stroke="#2a1d12" stroke-width="2"/></svg>`;
const pickSvg = c => `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M7 24L19 8" stroke="#8a5a34" stroke-width="3.5" stroke-linecap="round"/><path d="M9 6Q19 2 25 13" stroke="${c}" stroke-width="4.5" fill="none" stroke-linecap="round"/></svg>`;
function openPanel(html) { $('#pbody').innerHTML = html; $('#panel').hidden = false; }
function closePanel() { if (picking || asleep()) return; if (NEWCOMER) return welcome(); $('#close').hidden = false; $('#panel').hidden = true; if (site) { site = null; rebuildObjs(); } if (!S.intro) { S.intro = true; dirty = true; } }

function openShop() {
  const keys = Object.keys(ITEMS).filter(k => own(k));
  const total = keys.reduce((a, k) => a + own(k) * ITEMS[k].p, 0);
  /* Pro Ware: 1, 5 oder alle verkaufen */
  const sellBtns = (k, have) => `<span class="sb">${[1, 5].filter(n => n < have).map(n => `<button class="btn small" data-sell="${k}:${n}">${n}</button>`).join('')}<button class="btn small" data-sell="${k}:${have}">${have > 1 ? 'Alle' : 'Verkaufen'}</button></span>`;
  const sellRow = (icon, k, have, name, price, note) => `<div class="row">${icon}<span class="nm">${have} × ${name}${note ? `<small>${note}</small>` : ''}</span><span class="pr">je ${price} Taler</span>${sellBtns(k, have)}</div>`;
  let sell = keys.map(k => sellRow(itemSvg(k), k, own(k), ITEMS[k].n, ITEMS[k].p, S.store[k] ? (S.store[k] === own(k) ? 'Im Lager' : S.store[k] + ' davon im Lager') : '')).join('');
  if (total && keys.length > 1) sell += `<button class="btn wide" data-sell="all">Alle Schätze verkaufen: ${total} Taler</button>`;
  if (S.stone) sell += sellRow(blobSvg('#8d8478'), 'stein', S.stone, 'Stein', 1, 'Brauchst du zum Bauen');
  if (S.wood) sell += sellRow(blobSvg('#a8743f'), 'holz', S.wood, 'Holz', 1, 'Brauchst du zum Bauen');
  if (S.clay) sell += sellRow(blobSvg(MATORE.lehm.c), 'lehm', S.clay, 'Lehm', CLAY_SELL, 'Daraus brennt die Ziegelei Ziegel');
  if (S.bretter) sell += sellRow(blobSvg(MATBUY.bretter.c), 'bretter', S.bretter, 'Bretter', BRETT_SELL, 'Brauchst du zum Bauen');
  if (S.brick) sell += sellRow(blobSvg('#b5482e'), 'ziegel', S.brick, 'Ziegel', BRICK_SELL, 'Brauchst du zum Bauen');
  const offer = [];
  if (repairCost()) offer.push([pickSvg(PICKCOL[S.pick]), PICKS[S.pick] + ' reparieren', 'Hält noch ' + pickLeft() + ' Mal. Danach wieder ' + PICKDUR[S.pick] + ' Mal.' + (hasSchmiede() ? ' In der Schmiede ist es billiger.' : ''), repairCost(), 'repair', 'Reparieren']);
  if (S.pick < 4) offer.push([pickSvg(PICKCOL[S.pick + 1]), PICKS[S.pick + 1], 'Damit gräbst du bis Ebene ' + (S.pick + 2) + '.', PICKPRICE[S.pick + 1], 'pick']);
  if (S.bag < 2) { const b = BAGS[S.bag + 1]; offer.push([blobSvg('#b07a45'), b.n, 'Trägt ' + b.cap + ' Schätze.', b.p, 'bag']); }
  if (!S.lantern) offer.push([gemSvg('#ffe58a'), 'Laterne', 'Schätze glitzern schon von weiter weg.', 50, 'lantern']);
  if (S.pick >= 4 && !S.spreng && !S.ladung) offer.push([sprengSvg(), 'Sprengladung', castleDone() ? 'Sprengt den harten Fels unter Ebene 5. Dahinter warten drei neue Ebenen.' : 'Gibt es, sobald deine Burg fertig ist.', SPRENG.preis, castleDone() ? 'ladung' : 'nix']);   /* 1.28 */
  /* Baumaterial: 1, 5 oder 10 kaufen */
  const canBuy = (k, n) => S.money >= n * MATBUY[k].p && (MATBUY[k].nocap || MATBUY[k].get() + n <= matCap());
  const matRow = k => { const m = MATBUY[k]; return `<div class="row">${blobSvg(m.c)}<span class="nm">${m.n}<small>${m.d}</small></span><span class="pr">je ${m.p} Taler</span><span class="sb">${[1, 5, 10].map(n => `<button class="btn small" data-buy="${k}:${n}" ${canBuy(k, n) ? '' : 'disabled'}>${n}</button>`).join('')}</span></div>`; };
  const full = !hasLager() && Object.keys(MATBUY).some(k => !MATBUY[k].nocap && MATBUY[k].get() >= matCap()) ? `<p>Ohne Lager passen nur ${MAT_CAP} von jedem Material.</p>` : '';
  const buy = Object.keys(MATBUY).filter(k => stageOf() >= (MATBUY[k].from || 0)).map(matRow).join('') + full + offer.map(o => `<div class="row">${o[0]}<span class="nm">${o[1]}<small>${o[2]}</small></span><span class="pr">${o[3]} Taler</span><button class="btn small" data-buy="${o[4]}" ${S.money < o[3] || o[4] === 'nix' ? 'disabled' : ''}>${o[5] || 'Kaufen'}</button></div>`).join('');
  openPanel(`<h2>Händler</h2><p>Du hast <b>${S.money} Taler</b>. Was hast du heute gefunden?</p>
    <h3>Verkaufen</h3>${sell || '<p>Du hast noch nichts zum Verkaufen. Grabe in der Mine nach Schätzen!</p>'}
    <h3>Kaufen</h3>${buy || '<p>Du hast schon alles, was ich habe!</p>'}`);
}
function sell(code) {
  const [k, m] = code.split(':');
  let got = 0;
  if (k === 'all') { for (const key in ITEMS) { got += own(key) * ITEMS[key].p; zaehle(key, 'h', own(key)); } S.inv = {}; S.store = {}; }
  else if (k === 'stein') { const n = Math.min(+m || S.stone, S.stone); got = n; S.stone -= n; zaehle('stein', 'h', n); }
  else if (k === 'holz') { const n = Math.min(+m || S.wood, S.wood); got = n; S.wood -= n; zaehle('holz', 'h', n); }
  else if (k === 'lehm') { const n = Math.min(+m || S.clay, S.clay); got = n * CLAY_SELL; S.clay -= n; zaehle('lehm', 'h', n); }
  else if (k === 'bretter') { const n = Math.min(+m || S.bretter, S.bretter || 0); got = n * BRETT_SELL; S.bretter -= n; zaehle('bretter', 'h', n); }
  else if (k === 'ziegel') { const n = Math.min(+m || S.brick, S.brick); got = n * BRICK_SELL; S.brick -= n; zaehle('ziegel', 'h', n); }
  else if (own(k)) {
    let n = Math.min(+m || own(k), own(k)); got = n * ITEMS[k].p; zaehle(k, 'h', n);
    for (const box of [S.inv, S.store]) { const t = Math.min(n, box[k] || 0); box[k] = (box[k] || 0) - t; n -= t; if (!box[k]) delete box[k]; }
  }
  if (!got) return openShop();
  S.money += got; buche('verkauf', got); S.stats.sold++; dirty = true;
  toast('+' + got + ' Taler'); checkTasks(); hud(); openShop();
}
function buy(code) {
  const [k, m] = code.split(':');
  if (MATBUY[k]) {
    const n = +m, mt = MATBUY[k];
    if (!n || S.money < n * mt.p || (!mt.nocap && mt.get() + n > matCap()) || stageOf() < (mt.from || 0)) return;
    S.money -= n * mt.p; buche(k === 'essen' ? 'essen' : 'material', n * mt.p); mt.add(n); zaehle(k, 'k', n); if (k === 'ziegel') S.stats.bought = (S.stats.bought || 0) + n;
    toast('+' + n + ' ' + mt.n); dirty = true; checkTasks(); hud(); return openShop();
  }
  if (k === 'repair' && repairCost() && S.money >= repairCost()) repairPick(repairCost());
  else if (k === 'pick' && S.money >= PICKPRICE[S.pick + 1]) { S.money -= PICKPRICE[S.pick + 1]; buche('werkzeug', PICKPRICE[S.pick + 1]); S.pick++; S.wear = 0; toast('Neu: ' + PICKS[S.pick] + '! Jetzt kommst du bis Ebene ' + (S.pick + 1) + '.'); }
  else if (k === 'bag' && S.money >= BAGS[S.bag + 1].p) { S.money -= BAGS[S.bag + 1].p; buche('werkzeug', BAGS[S.bag + 1].p); S.bag++; toast('Neu: ' + BAGS[S.bag].n + '! Jetzt passen ' + cap() + ' Schätze hinein.'); }
  else if (k === 'ladung' && S.money >= SPRENG.preis && !S.ladung && !S.spreng && castleDone()) { S.money -= SPRENG.preis; buche('werkzeug', SPRENG.preis); S.ladung = 1; toast('Neu: Sprengladung! Geh ganz nach unten in die Mine und tippe auf den harten Fels.'); }
  else if (k === 'lantern' && S.money >= 50) { S.money -= 50; buche('werkzeug', 50); S.lantern = true; toast('Neu: Laterne! Schätze glitzern jetzt von weiter weg.'); }
  else return;
  dirty = true; checkTasks(); hud(); openShop();
}
/* ---------- Bauen ---------- */
const HAVE = {holz: () => S.wood, stein: () => S.stone, ziegel: () => S.brick, taler: () => S.money};
const CNAME = {holz: 'Holz', stein: 'Stein', ziegel: 'Ziegel', taler: 'Taler'};
const canPay = c => Object.keys(c).every(k => HAVE[k]() >= c[k]);
function pay(c) { S.wood -= c.holz || 0; S.stone -= c.stein || 0; S.brick -= c.ziegel || 0; S.bretter = (S.bretter || 0) - (c.bretter || 0); S.money -= c.taler || 0; buche('bauen', c.taler); if (c.gold) takeOwn('gold', c.gold);
  for (const k of ['holz', 'bretter', 'stein', 'ziegel', 'gold']) zaehle(k, 'v', c[k]); }
/* Schätze nehmen: erst aus dem Rucksack, dann aus dem Lager */
function takeOwn(k, n) { for (const box of [S.inv, S.store]) { const t = Math.min(n, box[k] || 0); box[k] = (box[k] || 0) - t; n -= t; if (!box[k]) delete box[k]; } }
const sprUrls = {};
function sprImg(k, w, tint) {
  if (!artReady) return '';
  const key = k + (tint || '');
  if (!sprUrls[key]) sprUrls[key] = sprCanvas(k, tint).toDataURL();
  return `<img src="${sprUrls[key]}" width="${w}" alt="" style="image-rendering:pixelated;flex:none">`;
}
/* Bild eines Gebäudes fürs Baumenü; selbst gezeichnete Gebäude (draw) werden einmal in ein kleines Bild gemalt */
const bimg = (b, w) => b.neu && stilOk(b.neu) ? `<img src="${STIL[b.neu].src}" width="${w}" alt="" style="flex:none">` : b.draw ? drawnImg(b, w) : sprImg(b.spr, w, b.tint);
function drawnImg(b, w) {
  if (!sprUrls[b.n]) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; b.draw(c.getContext('2d'), 64, 172, 1); sprUrls[b.n] = c.toDataURL(); }
  return `<img src="${sprUrls[b.n]}" width="${w}" alt="" style="flex:none">`;
}
const costHtml = c => Object.keys(c).map(k => `<span style="color:${HAVE[k]() >= c[k] ? '#2b6e35' : '#b3342a'}">${c[k]} ${CNAME[k]}</span>`).join(' · ');
let buildFor = null;
/* o = Zelt: dort entsteht dein Haus. o = null (Knopf „Bauen“): erst aussuchen, dann leuchten die Plätze, an denen es ganz hinpasst (1.18). */
const sizeText = k => { const [w, h] = bsize(k); return SIZENAME[w + 'x' + h] || w * h + ' Felder'; };
function openBuild(o) {
  buildFor = o;
  const list = o && o.k === 'tent' ? {home: HOME} : Object.fromEntries(Object.entries(BUILDINGS).filter(([k, b]) => !(b.once && Object.values(S.build).includes(k))).sort((a, b) => ((a[1].stage || 0) > stageOf()) - ((b[1].stage || 0) > stageOf())));
  const rows = Object.keys(list).map(k => {
    const b = list[k], lock = (b.stage || 0) > stageOf(), ok = !lock && canPay(b.cost);
    if (lock) return `<div class="row" style="opacity:.55">${bimg(b, 56)}<span class="nm">${b.n}<small>${b.d}</small><small><b>Ab Stufe ${b.stage}: ${stageName(b.stage)}</b></small></span><button class="btn small" disabled>Bauen</button></div>`;
    return `<div class="row"${ok ? '' : ' style="opacity:.55"'}>${bimg(b, 56)}<span class="nm">${b.n}<small>${b.d}${BEDS[k] && bedsAll() >= folkMax() ? ' Aber: ' + fullText() : ''}</small><small>${costHtml(b.cost)}</small>${o ? '' : `<small>Platz: ${sizeText(k)}</small>`}</span><button class="btn small" data-build="${k}" ${ok ? '' : 'disabled'}>Bauen</button></div>`;
  }).join('');
  openPanel(`<h2>${o ? 'Dein Zelt' : 'Bauen'}</h2>
    <p>${o ? 'Hier kannst du dein eigenes Haus bauen.' : 'Was möchtest du bauen? Danach zeige ich dir, wo es hinpasst.'}</p>
    <p>Du hast: <b>${S.wood} Holz</b>, <b>${S.bretter || 0} Bretter</b>, <b>${S.stone} Stein</b>, <b>${S.money} Taler</b>.</p>${rows}${o ? '' : hafenZeile()}`);
}
function startBuild(k) {
  const o = buildFor, b = k === 'home' ? HOME : BUILDINGS[k];
  if (!o || !b || builtAt(o) || (b.stage || 0) > stageOf()) return;
  if (!canPay(b.cost)) { if (o.want) { site = null; setBuildMode(false); } return toast('Dafür fehlt dir noch etwas.'); }
  pay(b.cost); S.build[o.id] = k; S.stats.built++; dirty = true;
  if (o.k === 'plot') S.spots[o.id] = [o.x, o.y, o.w, o.h || 1];
  $('#panel').hidden = true;
  if (buildMode) setBuildMode(false);
  site = null; rebuildObjs(); hud();
  VP.act = {type: 'build', o: VOBJ.find(v => v.id === o.id) || o, b, t: 0, dur: BUILD_TIME, dust: 0};
}
function finishBuild(a) {
  if (a.castle) { finishCastle(a); return einziehen(); }
  if (a.hafen) return finishHafen(a);   /* 5.6 */
  const [cx, cy] = objFoot(a.o);
  ipop(cx, cy - TS * 2.5, 'Fertig!', '#ffcc33');
  confetti(); toast(a.up ? 'Ausgebaut! Jetzt ist mehr Platz.' : a.o.k === 'tent' ? 'Juhu, dein eigenes Haus!' : BEDS[S.build[a.o.id]] ? 'Ein neues Haus steht!' : a.b.n + ' ist fertig!');
  einziehen(); dirty = true; checkTasks(); hud();
}

/* Ziegelei: 2 Lehm + 1 Kohle -> 2 Ziegel, eine Ladung dauert KILN_TIME Sekunden Spielzeit */
const coal = () => own('kohle');
function takeCoal() { for (const box of [S.inv, S.store]) if (box.kohle) { if (!--box.kohle) delete box.kohle; return; } }
const kilnMax = () => Math.min(Math.floor(S.clay / 2), coal());
/* Jede Ziegelei ist ein Ofen: Alle brennen aus demselben Vorrat an Ladungen, gleichzeitig. */
const oefen = () => Math.max(1, Math.min(anzahl('ziegelei'), S.kiln.q));
const ofenPlatz = () => 2 * Math.max(1, anzahl('ziegelei'));
function openKiln() {
  const k = S.kiln, can = kilnMax();
  const busy = k.q ? `<p><b>Im Ofen: ${k.q} ${k.q === 1 ? 'Ladung' : 'Ladungen'}.</b> Die nächsten 2 Ziegel sind in ${Math.ceil((KILN_TIME - k.t) / oefen())} Sekunden fertig.</p>` : '<p>Der Ofen ist leer.</p>';
  openPanel(`<h2>Ziegelei</h2><p>Aus <b>2 Lehm</b> und <b>1 Kohle</b> werden <b>2 Ziegel</b>.</p>
    <p>Du hast: <b>${S.clay} Lehm</b>, <b>${coal()} Kohle</b>, <b>${S.brick} Ziegel</b>.</p>${busy}${S.folk.some(f => f.job === 'ziegler') ? werkStand('ziegler') : ''}
    ${can ? `<span class="sb">${[1, 5].filter(n => n < can).map(n => `<button class="btn small" data-act="kiln:${n}">${n}× brennen</button>`).join('')}<button class="btn small" data-act="kiln:${can}">${can > 1 ? 'Alles brennen (' + can + '×)' : '1× brennen'}</button></span>`
      : `<p>${S.clay < 2 ? 'Dir fehlt Lehm. Er liegt orange in Ebene 1.' : 'Dir fehlt Kohle. Sie liegt in Ebene 2.'}</p>`}${abrissKnopfVon('ziegelei')}`);
}
function fillKiln(n) {
  n = Math.min(n, kilnMax()); if (!n) return;
  for (let i = 0; i < n; i++) { S.clay -= 2; takeCoal(); }
  zaehle('lehm', 'v', 2 * n); zaehle('kohle', 'v', n);
  S.kiln.q += n; dirty = true; toast('Der Ofen brennt!'); hud(); openKiln();
}
function stepKiln(dt) {
  const k = S.kiln; if (!k.q) return;
  k.t += dt * oefen();
  if (k.t < KILN_TIME) return;
  k.t = 0; k.q--; S.brick += 2; zaehle('ziegel', 'g', 2); S.stats.fired = (S.stats.fired || 0) + 2; dirty = true;
  if (!inMine()) { const o = VOBJ.find(v => builtAt(v) === 'ziegelei'); if (o) { const [cx, cy] = objFoot(o); ipop(cx, cy - TS * 2.4, '+2 Ziegel', '#e8835e'); } }
  checkTasks(); hud();
}

/* Schmiede: Spitzhacke verbessern mit Funden aus der Mine */
const forgeHave = k => k === 'taler' ? S.money : k === 'stein' ? S.stone : own(k);
const forgeName = k => k === 'taler' ? 'Taler' : k === 'stein' ? 'Stein' : ITEMS[k].n;
function openForge() {
  const next = S.pick + 1, r = FORGE[next], c = repairCost(true);
  const fix = c ? `<div class="row">${pickSvg(PICKCOL[S.pick])}<span class="nm">Reparieren<small>Hält noch ${pickLeft()} Mal. Danach wieder ${PICKDUR[S.pick]} Mal.</small></span><span class="pr">${c} Taler</span><button class="btn small" data-act="repair" ${S.money >= c ? '' : 'disabled'}>Reparieren</button></div>` : '';
  const mine = `<p>Deine Spitzhacke: <b>${PICKS[S.pick]}</b>${S.pick ? ' (hält noch ' + pickLeft() + ' Mal)' : ''}.</p>`;
  if (!r) return openPanel(`<h2>Schmiede</h2>${mine}${fix}<p>Besser als die ${PICKS[S.pick]} geht es nicht!</p>${schmiedInfo()}${abrissKnopfVon('schmiede')}`);
  const ok = Object.keys(r).every(k => forgeHave(k) >= r[k]);
  const need = Object.keys(r).map(k => `<span style="color:${forgeHave(k) >= r[k] ? '#2b6e35' : '#b3342a'}">${r[k]} ${forgeName(k)}</span>`).join(' · ');
  openPanel(`<h2>Schmiede</h2>${mine}${fix}
    <div class="row">${pickSvg(PICKCOL[next])}<span class="nm">${PICKS[next]}<small>Damit gräbst du bis Ebene ${next + 1}. Beim Händler kostet sie ${PICKPRICE[next]} Taler.</small><small>${need}</small></span><button class="btn small" data-act="forge" ${ok ? '' : 'disabled'}>Schmieden</button></div>${schmiedInfo()}${abrissKnopfVon('schmiede')}`);
}
function forge() {
  const r = FORGE[S.pick + 1]; if (!r || !Object.keys(r).every(k => forgeHave(k) >= r[k])) return;
  for (const k in r) {
    if (k === 'taler') { S.money -= r[k]; buche('werkzeug', r[k]); continue; }
    zaehle(k, 'v', r[k]);
    if (k === 'stein') S.stone -= r[k];
    else { let n = r[k]; for (const box of [S.inv, S.store]) { const t = Math.min(n, box[k] || 0); box[k] = (box[k] || 0) - t; n -= t; if (!box[k]) delete box[k]; } }
  }
  S.pick++; S.wear = 0; S.stats.forged = (S.stats.forged || 0) + 1; dirty = true; confetti();
  toast('Geschmiedet: ' + PICKS[S.pick] + '! Jetzt kommst du bis Ebene ' + (S.pick + 1) + '.');
  checkTasks(); hud(); openForge();
}

function repairPick(c) {
  S.money -= c; buche('werkzeug', c); S.wear = 0; S.stats.repaired = (S.stats.repaired || 0) + 1; dirty = true;
  toast('Repariert! Deine ' + PICKS[S.pick] + ' ist wieder wie neu.');
}
function pickInfo() {
  if (!S.pick) return toast('Die Holz-Spitzhacke geht nie kaputt.');
  toast(PICKS[S.pick] + ': hält noch ' + pickLeft() + ' Mal' + (pickDull() ? '. Sie ist stumpf, lass sie reparieren!' : '.'));
}

function openLager() {
  const keys = Object.keys(ITEMS).filter(k => S.store[k]);
  const list = keys.map(k => `<div class="row">${itemSvg(k)}<span class="nm">${S.store[k]} × ${ITEMS[k].n}</span><span class="pr">je ${ITEMS[k].p} Taler</span></div>`).join('');
  const n = bagCount();
  openPanel(`<h2>Lager</h2><p>Hier ist immer Platz. Der Händler kauft auch alles, was im Lager liegt.</p>
    <div class="row">${blobSvg('#a8743f')}<span class="nm">${S.wood} × Holz</span></div>
    <div class="row">${blobSvg('#8d8478')}<span class="nm">${S.stone} × Stein</span></div>
    <h3>Schätze im Lager</h3>${list || '<p>Noch keine.</p>'}
    ${n ? `<button class="btn wide" data-act="store">Schätze aus dem Rucksack ablegen (${n})</button>` : '<p>Dein Rucksack ist leer.</p>'}${abrissKnopfVon('lager')}`);
}
function storeBag() {
  const n = bagCount(); if (!n) return;
  for (const k in S.inv) S.store[k] = (S.store[k] || 0) + S.inv[k];
  S.inv = {}; S.stats.stored = (S.stats.stored || 0) + n; dirty = true;
  toast(n + (n === 1 ? ' Schatz liegt' : ' Schätze liegen') + ' jetzt im Lager.'); hud(); openLager();
}

function openBag() {
  const keys = Object.keys(ITEMS).filter(k => S.inv[k]);
  const list = keys.map(k => `<div class="row">${itemSvg(k)}<span class="nm">${S.inv[k]} × ${ITEMS[k].n}</span><span class="pr">je ${ITEMS[k].p} Taler</span></div>`).join('');
  const book = Object.keys(ITEMS).filter(k => !ITEMS[k].ware).map(k => S.found[k]
    ? `<div class="cell">${gemSvg(ITEMS[k].c, 34)}${ITEMS[k].n}<br><small>${S.found[k]}× gefunden</small></div>`
    : `<div class="cell no">${gemSvg('#e6dccb', 34)}???<br><small>noch nicht</small></div>`).join('');
  openPanel(`<h2>Rucksack</h2><p>${BAGS[S.bag].n}: ${bagCount()} von ${cap()} Plätzen belegt.</p>${list || '<p>Noch leer.</p>'}
    ${werkBuch()}<h3>Sammelbuch</h3><p>Jeder Schatz, den du je gefunden hast.</p><div class="grid">${book}</div>${seltenBuch()}`);
}
/* 3.9: Im Sammelbuch auch, was deine Werkstätten schon gemacht haben */
function werkBuch() {
  const ks = Object.keys(ITEMS).filter(k => ITEMS[k].ware && S.found[k]);
  return ks.length ? `<h3>Selbst gemacht</h3><div class="grid">${ks.map(k => `<div class="cell">${itemSvg(k, 34)}${ITEMS[k].n}<br><small>${S.found[k]}× gemacht</small></div>`).join('')}</div>` : '';
}
/* Erledigte Aufgaben sind versteckt, bis man sie mit dem Knopf einblendet (gilt, bis das Spiel neu geladen wird) */
let showDone = false;
function openTasks() {
  const done = TASKS.filter(t => S.done.includes(t.id)).length;
  const rows = TASKS.filter(t => showDone || !S.done.includes(t.id)).map(t => { const ok = S.done.includes(t.id); return `<div class="task"><span class="dot ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</span><span>${t.t}<small>${ok ? 'Geschafft!' : t.d}</small></span></div>`; }).join('');
  const toggle = done ? `<p><button class="btn small soft" data-act="donetasks">${showDone ? 'Erledigte ausblenden' : 'Erledigte zeigen (' + done + ')'}</button></p>` : '';
  openPanel(`<h2>Aufgaben</h2><p>${done} von ${TASKS.length} geschafft. Dein Dorf ist auf Stufe ${stageOf()}: ${stageName(stageOf())}. <button class="link" data-act="stage">Mehr zur Stufe</button></p>${orderSummary()}${toggle}${rows || '<p>Alle Aufgaben geschafft!</p>'}`);
}
function openMenu() {
  const mins = Math.min(DAY_LIMIT, Math.floor(DAY.played / 60));
  openPanel(`<h2>Menü</h2><p>${esc(ME.name)} hat heute ${mins} von ${DAY_LIMIT / 60} Minuten gespielt.</p><p>${canSave ? 'Dein Spiel wird automatisch gespeichert' + (SESSION ? ' und in der Cloud gesichert.' : '.') : 'Hier kann gerade nicht gespeichert werden. Ist der Speicher des iPads voll?'}</p>
    <button class="btn small" data-act="who">Abmelden / Spieler wechseln</button> <button class="btn small soft" data-act="elternmenu">Für Eltern</button> <button class="btn small" data-act="tafel:0">Statistik</button>
    <h3>Meine Spiele</h3><p>Du spielst gerade: <b>${esc(spielName(S))}</b>.</p>
    <button class="btn small" data-act="spiele">Meine Spiele</button>
    ${PREVIEW ? '<h3>Nur in der Vorschau</h3><button class="btn small soft" data-act="cheat">+30 Holz, +40 Stein, +200 Taler</button> <button class="btn small soft" data-act="cheatpay">Zahltag jetzt</button> <button class="btn small soft" data-act="cheatbig">Großer Vorrat</button> <button class="btn small soft" data-act="cheatwear">Hacke fast kaputt</button>' : ''}
    <p style="margin-top:16px;font-size:14px;color:#6e5a44">Version ${VERSION}. Grafik: Tiny Swords von Pixel Frog (pixelfrog-assets.itch.io). Mine: eigene Zeichnung.</p>`);
}
function openSleep() {
  P.path = []; P.pending = null; P.act = null; VP.path = []; VP.pending = null; VP.act = null; buildMode = false; site = null; rebuildObjs(); sceneUi();
  openPanel(`<h2>Gute Nacht!</h2><p>Es ist dunkel geworden. Du und alle Dorfbewohner sind müde und schlafen jetzt.</p>
    <p style="font-size:44px;margin:6px 0 10px;color:#2f6fe4">Z z z</p>
    <p>Morgen früh wachen alle wieder auf. Dann geht es weiter!</p>
    <button class="btn small soft" data-act="who">Anderer Spieler</button> <button class="btn small soft" data-act="elternmenu">Für Eltern</button>`);
  $('#close').hidden = true; save();
}
function wakeUp() { DAY = {date: today(), played: 0}; warned = 0; saveDay(); $('#close').hidden = false; $('#panel').hidden = true; toast('Guten Morgen! Ein neuer Tag beginnt.'); }
function openIntro() {
  openPanel(`<h2>Willkommen auf deiner Insel!</h2><p>Du bist Schatzsucher. Tief in der Erde liegen Salz, Gold und sogar Diamanten.</p>
    <ul class="how"><li><b>Tippe</b> auf den Boden, um zu laufen.</li><li><b>Tippe</b> auf die Mine, um hineinzugehen.</li><li><b>Tippe</b> in der Mine auf Erde, um zu graben.</li><li><b>Ziehe</b> mit dem Finger, um dich umzuschauen.</li><li>Der <b>Händler</b> kauft deine Schätze.</li></ul>
    <button class="btn wide" data-act="start">Los geht's!</button>`);
}

$('#close').addEventListener('click', closePanel);
$('#hPickW').addEventListener('click', () => { if (!picking && S) pickInfo(); });
$('#hMoneyC').addEventListener('click', () => { if (!picking && !asleep() && !NEWCOMER && S) openTafel(0); });
$('#hStageC').addEventListener('click', () => { if (!picking && !asleep() && !NEWCOMER && S) openStage(); });
$('#panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
$('#btns').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (!o) return;
  ({bag: openBag, tasks: openTasks, menu: openMenu, who: openPicker, dorf: headUp, bau: () => { if (VP.act) return; if (buildMode) setBuildMode(false); else openBuild(null); }, folk: openFolkList})[o.dataset.open]();
});
$('#pbody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sell) return sell(b.dataset.sell);
  if (b.dataset.buy) return buy(b.dataset.buy);
  if (b.dataset.build) { if (buildFor) return startBuild(b.dataset.build); $('#panel').hidden = true; return setBuildMode(b.dataset.build); }
  const a = b.dataset.act;
  if (a === 'start') closePanel();
  if (a && S && (folkAct(a) || workAct(a) || upAct(a) || abrissAct(a) || orderAct(a) || dekoAct(a) || hafenAct(a))) return;
  if (a && a.startsWith('kiln:')) fillKiln(+a.slice(5));
  if (a === 'forge') forge();
  if (a === 'repair' && repairCost(true) && S.money >= repairCost(true)) { repairPick(repairCost(true)); hud(); openForge(); }
  if (a === 'stage') openStage();
  if (a && a.startsWith('tafel:')) openTafel(+a.slice(6));
  if (a && a.startsWith('dinge:')) openDinge(a === 'dinge:w' ? 'w' : +a.slice(6));
  if (a === 'donetasks') { showDone = !showDone; openTasks(); }
  if (a === 'castle') buildCastle();
  if (a === 'fest') startFest();
  if (a === 'store') storeBag();
  if (a === 'cheatpay' && PREVIEW) { S.payT = PAYDAY - 1; closePanel(); }
  if (a === 'cheatbig' && PREVIEW) { S.wood += 200; S.stone += 200; S.brick += 80; S.money += 2000; S.food += 30; S.store.gold = (S.store.gold || 0) + 5; dirty = true; checkTasks(); hud(); toast('Großer Vorrat!'); }
  if (a === 'cheatwear' && PREVIEW) { if (!S.pick) S.pick = 2; S.wear = PICKDUR[S.pick] - 12; dirty = true; hud(); toast(PICKS[S.pick] + ' hält nur noch 12 Mal.'); }
  if (a === 'cheat' && PREVIEW) { S.wood += 30; S.stone += 40; S.money += 200; dirty = true; checkTasks(); hud(); toast('Material dazu!'); }
});
