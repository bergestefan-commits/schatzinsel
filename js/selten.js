/* Schatzinsel – 1.27 Seltene Funde nur für dich. Wird als normales Skript geladen (nach einsturz.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Nur die Spielfigur mit der besten Spitzhacke (Diamant) findet ab und zu beim Graben im Stein etwas Besonderes: Fossilien,
   einen Riesen-Kristall oder eine Schatzkarte. Bergleute finden so etwas nie. Die Funde kommen ins Sammelbuch (Rucksack).
   Eine Schatzkarte zeigt mit einem roten Kreuz, wo in der Mine eine alte Truhe vergraben ist; darin ein paar Taler.
   Balance: vor allem Sammelziel, wenig Taler (tools/balance.py: etwa 30–40 Taler pro Spieltag aus Truhen).
   Spielstand: S.selten = {art: Anzahl}, S.karte = Feld-Index des Kreuzes (oder fehlt). */
const SELTEN = {
  chance: 1 / 400,          /* je gegrabenes Steinfeld mit der Diamant-Spitzhacke (fleißig etwa 1 pro Tag, Moritz eher jeden zweiten Tag) */
  truhe: [40, 120]          /* Taler in der alten Truhe */
};
/* von: ab welcher Ebene; bis: bis zu welcher Ebene; w: wie oft im Vergleich */
const SELTENE = {
  karte:    {n: 'Schatzkarte',     d: 'Ein rotes Kreuz zeigt, wo eine alte Truhe liegt.', von: 1, bis: 9, w: 3},
  ammonit:  {n: 'Ammonit',         d: 'Eine versteinerte Schnecke aus dem Urmeer.',       von: 2, bis: 3, w: 3},
  zahn:     {n: 'Dino-Zahn',       d: 'So groß wie deine Hand!',                          von: 4, bis: 5, w: 2},
  kristall: {n: 'Riesen-Kristall', d: 'Er leuchtet sogar im Dunkeln.',                    von: 5, bis: 9, w: 1},
  truhe:    {n: 'Alte Truhe',      d: 'Nur mit einer Schatzkarte zu finden.',             von: 0, bis: 0, w: 0}
};
/* Bilder fürs Sammelbuch */
function seltenSvg(k, s = 34) {
  const o = `<svg width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true">`, st = 'stroke="#2a1d12" stroke-width="1.8"';
  const art = {
    karte: `<path d="M4 6L10 4L18 7L24 5V22L18 24L10 21L4 23Z" fill="#f1dfb2" ${st}/><path d="M10 4V21M18 7V24" stroke="#c9b07a" stroke-width="1.2"/><path d="M14 11L18 15M18 11L14 15" stroke="#d2412f" stroke-width="2.6" stroke-linecap="round"/>`,
    ammonit: `<circle cx="14" cy="14" r="10" fill="#c9b493" ${st}/><path d="M14 14m-2 0a2 2 0 1 0 4 0a4 4 0 1 0 -8 0a6 6 0 1 0 12 0a8 8 0 1 0 -16 0" fill="none" stroke="#7c6648" stroke-width="1.6"/>`,
    zahn: `<path d="M9 4Q14 2 19 4Q22 12 18 22Q16 26 14 22Q12 26 10 22Q6 12 9 4Z" fill="#f4efe2" ${st}/><path d="M11 7Q14 6 17 7" stroke="#cfc6b0" stroke-width="1.4" fill="none"/>`,
    kristall: `<path d="M14 2L20 9L17 26H11L8 9Z" fill="#b9f0ff" ${st}/><path d="M8 9H20M14 2V26" stroke="#7fd3ec" stroke-width="1.2"/><path d="M5 14L9 12L10 24H6Z" fill="#d7a8ff" ${st}/><path d="M23 13L19 12L18 24H22Z" fill="#d7a8ff" ${st}/>`,
    truhe: `<rect x="4" y="11" width="20" height="12" rx="1.5" fill="#9b6a3c" ${st}/><path d="M4 11Q4 5 14 5Q24 5 24 11Z" fill="#b5824a" ${st}/><rect x="4" y="11" width="20" height="2.5" fill="#ffcc33" stroke="#2a1d12" stroke-width="1"/><rect x="12" y="12" width="4" height="5" fill="#ffcc33" stroke="#2a1d12" stroke-width="1"/>`
  };
  return o + (art[k] || '') + '</svg>';
}
/* Nach jedem Graben (handlung.js finishAct): Kreuz der Schatzkarte getroffen? Seltener Fund? */
function seltenNachGraben(x, y, hart) {
  const i = idx(x, y);
  if (S.karte === i) return truheGefunden(x, y);
  if (!hart || S.pick < 4 || Math.random() >= SELTEN.chance) return;
  const b = band(y), arten = Object.keys(SELTENE).filter(k => SELTENE[k].w && b >= SELTENE[k].von && b <= SELTENE[k].bis && !(k === 'karte' && S.karte != null));
  if (!arten.length) return;
  let v = Math.random() * arten.reduce((s, k) => s + SELTENE[k].w, 0), k = arten[0];
  for (const a of arten) { if ((v -= SELTENE[a].w) <= 0) { k = a; break; } }
  seltenDazu(k);
  pop(x, y, SELTENE[k].n + '!', '#ffe58a'); confetti();
  if (k === 'karte') { karteVerstecken(); toast('Eine alte Schatzkarte! Das rote Kreuz zeigt, wo in deiner Mine eine Truhe vergraben ist.'); }
  else toast('Ein seltener Fund: ' + SELTENE[k].n + '! ' + SELTENE[k].d + ' Er ist jetzt in deinem Sammelbuch.');
}
function seltenDazu(k) {
  S.selten = S.selten || {};
  S.selten[k] = (S.selten[k] || 0) + 1;
  dirty = true;
}
/* Kreuz setzen: ein Steinfeld, das noch niemand gegraben hat, im erforschten Teil der Mine und in einer Ebene, die die Hacke schafft */
function karteVerstecken() {
  const lo = Math.max(SEA, S.lo), hi = Math.min(W - SEA - 1, S.hi), maxB = Math.min(5, S.pick + 1);
  for (let n = 0; n < 200; n++) {
    const x = lo + ((Math.random() * (hi - lo + 1)) | 0), y = SURF + 3 + ((Math.random() * (BANDROW[maxB] + 6 - SURF - 3)) | 0);
    const i = idx(x, y);
    if (y >= H - 1 || tile[i] !== STONE || band(y) > maxB || S.dug.includes(i)) continue;
    S.karte = i; dirty = true; return;
  }
}
function truheGefunden(x, y) {
  delete S.karte;
  const n = Math.round(SELTEN.truhe[0] + Math.random() * (SELTEN.truhe[1] - SELTEN.truhe[0]));
  seltenDazu('truhe');
  S.money += n; buche('funde', n);
  pop(x, y, '+' + n + ' Taler', '#ffcc33'); confetti();
  for (let k = 0; k < 3; k++) burst(x + .5, y + .5, '#ffcc33', 8);
  toast('Die alte Truhe! Darin liegen ' + n + ' Taler. Die Truhe kommt in dein Sammelbuch.');
  hud();
}
/* Rotes Kreuz der Schatzkarte in der Mine */
function drawSelten() {
  if (S.karte == null) return;
  const x = S.karte % W, y = (S.karte / W) | 0, px = x * T - cam.x, py = y * T - cam.y;
  if (px < -T || px > vw || py < -T || py > vh) return;
  const a = .75 + .25 * Math.sin(clock * 4), m = T * .22;
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(22,28,46,.6)'; g.lineWidth = T * .2;
  g.beginPath(); g.moveTo(px + m, py + m); g.lineTo(px + T - m, py + T - m); g.moveTo(px + T - m, py + m); g.lineTo(px + m, py + T - m); g.stroke();
  g.strokeStyle = 'rgba(226,52,40,' + a + ')'; g.lineWidth = T * .13; g.stroke();
}
/* Sammelbuch im Rucksack: Abschnitt „Seltene Funde“ */
function seltenBuch() {
  const s = S.selten || {};
  const cells = Object.keys(SELTENE).map(k => s[k]
    ? `<div class="cell">${seltenSvg(k)}${SELTENE[k].n}<br><small>${s[k]}× gefunden</small></div>`
    : `<div class="cell no">${seltenSvg(k).replace(/fill="#[0-9a-f]+"/g, 'fill="#e6dccb"').replace(/stroke="#(?!2a1d12)[0-9a-f]+"/g, 'stroke="#d8ccb6"')}???<br><small>noch nicht</small></div>`).join('');
  const hinweis = S.pick >= 4 ? 'Findest nur du, nie deine Bergleute.' : 'Findest nur du, mit der Diamant-Spitzhacke.';
  return `<h3>Seltene Funde</h3><p>${hinweis}${S.karte != null ? ' Du hast eine Schatzkarte: Such das rote Kreuz in der Mine!' : ''}</p><div class="grid">${cells}</div>`;
}
