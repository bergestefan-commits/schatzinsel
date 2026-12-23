/* Schatzinsel – 3.10 Burg-Schmuck: Sterne aus Bestellungen schalten ihn frei, gekauft wird er mit Talern.
   Sterne werden dabei nicht verbraucht. Nur mit fertiger Burg. Gespeichert: S.deko (gekaufte ids).
   Bilder: grafik/stil/d_<id>.png (tools/gebaeude.py, Bogen „deko“).
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* at: Fußpunkte in Kacheln. Sie liegen alle im Bereich um die Burg, in dem niemand bauen kann (x 10–16, y bis 11).
   h: Höhe bei Maßstab 1 (eine Kachel = 64). flip: gespiegelt */
const BURGDEKO = [
  {id: 'fahnen', n: 'Fahnenreihe', stars: 3, taler: 300, h: 88, at: [[10.65, 9.75]]},
  {id: 'garten', n: 'Blumengarten', stars: 8, taler: 500, h: 54, at: [[11.35, 10.95]]},
  {id: 'ritter', n: 'Ritterwachen', stars: 15, taler: 800, h: 82, at: [[12.25, 10.55], [13.75, 10.55, true]]},
  {id: 'brunnen', n: 'Springbrunnen', stars: 24, taler: 1200, h: 78, at: [[14.6, 10.9]]},
  {id: 'statue', n: 'Goldene Statue von dir', stars: 35, taler: 1800, h: 100, at: [[15.65, 11]]},
  {id: 'pokal', n: 'Großer Pokal mit Feuerwerk', stars: 50, taler: 2500, h: 76, at: [[13, 11]]}
];
for (const s of BURGDEKO) { const k = 'd_' + s.id, im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im; }
const hatDeko = id => (S.deko || []).includes(id);
/* Einträge für die Zeichenliste im Dorf */
function dekoItems() {
  const out = [];
  if (!castleDone()) return out;
  for (const s of BURGDEKO) if (hatDeko(s.id)) for (const [x, y, flip] of s.at) out.push({zier: s, x, y, flip, d: y + .01});   /* knapp vor dem Apfelbaum rechts der Burg */
  return out;
}
/* Der Busch vor der Burg weicht dem Pokal */
const dekoWeicht = (x, y) => x === 13.6 && y === 11 && castleDone() && hatDeko('pokal');
const dekoOk = it => STIL['d_' + it.zier.id].ok;
function drawDeko(it, sc) {
  if (!dekoOk(it)) return;
  const x = it.x * TS - cam.ix, y = it.y * TS - cam.iy, k = 'd_' + it.zier.id;
  if (!it.flip) return dingDraw(k, x, y, it.zier.h * sc);
  g.save(); g.translate(x, 0); g.scale(-1, 1); dingDraw(k, 0, y, it.zier.h * sc); g.restore();
}
function dekoCast(it, sc) {
  if (!dekoOk(it)) return;
  const y = it.y * TS - cam.iy;
  dingCast('d_' + it.zier.id, it.x * TS - cam.ix, y, it.zier.h * sc, y - 4 * sc);
}
/* Abschnitt im Burg-Fenster */
function dekoPanel() {
  if (!castleDone()) return `<p>Mit fertiger Burg kannst du sie schmücken. Dafür sammelst du Sterne beim Handelsschiff.</p>`;
  const stars = S.sterne || 0;
  const rows = BURGDEKO.map(s => {
    const have = hatDeko(s.id), frei = stars >= s.stars;
    const info = have ? '<small>Steht vor deiner Burg!</small>' : frei ? `<small>${costHtml({taler: s.taler})}</small>` : `<small>Ab ${s.stars} ${starSvg(14)}</small>`;
    const btn = !have && frei ? `<button class="btn small" data-act="deko:${s.id}" ${canPay({taler: s.taler}) ? '' : 'disabled'}>Kaufen</button>`
      : have && s.id === 'pokal' ? `<button class="btn small" data-act="feuerwerk">Feuerwerk!</button>` : '';
    return `<div class="task"><span class="dot ${have ? 'ok' : ''}">${have ? '✓' : ''}</span><img src="grafik/stil/d_${s.id}.png?v=1" alt="" style="height:44px;width:52px;object-fit:contain;${have || frei ? '' : 'filter:grayscale(1);opacity:.55'}"><span style="flex:1">${s.n}${info}</span>${btn}</div>`;
  }).join('');
  return `<h3>Burg-Schmuck</h3><p>Du hast <b>${stars}</b> ${starSvg(16)}. Sterne bekommst du beim Handelsschiff. Sie bleiben dir.</p>${rows}`;
}
function dekoAct(a) {
  if (a === 'feuerwerk') {
    if (!hatDeko('pokal')) return true;
    closePanel(); FEST = 10; fireT = 0; return true;
  }
  if (!a.startsWith('deko:')) return false;
  const s = BURGDEKO.find(q => q.id === a.slice(5));
  if (!s || !castleDone() || hatDeko(s.id) || (S.sterne || 0) < s.stars || !canPay({taler: s.taler})) return true;
  pay({taler: s.taler}); (S.deko = S.deko || []).push(s.id); dirty = true; hud(); closePanel();
  ipop(s.at[0][0] * TS - cam.ix, s.at[0][1] * TS - cam.iy - TS * 1.6, s.n + '!', '#ffcc33'); confetti();
  return true;
}
