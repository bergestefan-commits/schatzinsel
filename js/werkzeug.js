/* Schatzinsel – 2.9 Werkzeug für Bewohner: Holzfäller, Bergmann und Bauer arbeiten mit Werkzeug aus der Schmiede doppelt so schnell.
   Ein Werkzeug hält WZ_DAUER Sekunden Arbeit. Ist es kaputt, nimmt sich der Bewohner von selbst ein neues aus Lager oder Kiste.
   So wird der Schmied dauerhaft gebraucht. Gespeichert pro Bewohner: f.wz (soll Werkzeug haben), f.wzRest (Sekunden, die es noch hält).
   Wird als normales Skript geladen (nach werkstatt.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const WZ_DAUER = 900, WZ_TEMPO = .5;   /* 900 s = ein Spieltag; .5 = halbe Zeit pro Stück (tools/balance.py, zeige_werkzeug) */
const WZ_JOBS = ['holz', 'berg', 'bauer'];
const wzKann = f => WZ_JOBS.includes(f.job);
const wzHat = f => wzKann(f) && f.wzRest > 0;
const wzTempo = f => wzHat(f) ? WZ_TEMPO : 1;
JOBS.schmied.d += ' Mit Werkzeug arbeiten Holzfäller, Bergmann und Bauer doppelt so schnell.';
STAGEXTRA[5].push('Werkzeug vom Schmied: Holzfäller, Bergleute und Bauern arbeiten doppelt so schnell');

/* Werkzeug neu oder kaputt: die laufende Runde passend kürzer oder länger machen */
function wzSetze(f, rest) {
  const vorher = wzTempo(f);
  f.wzRest = rest; if (!rest) delete f.wzRest;
  const faktor = wzTempo(f) / vorher;
  if (WT[f.id] != null) { WT[f.id] *= faktor; WTM[f.id] *= faktor; }
  dirty = true;
}
function wzNimm(f) {
  if (!vorrat('werkzeug')) return false;
  nimmWare('werkzeug', 1); zaehle('werkzeug', 'v', 1); wzSetze(f, WZ_DAUER);
  return true;
}
/* Läuft nur, während der Bewohner wirklich arbeitet (stepWork) */
function wzStep(f, dt) {
  if (!wzKann(f)) return;
  if (f.wzRest > 0) {
    if (f.wzRest > dt) { f.wzRest -= dt; return; }
    if (wzNimm(f)) return dorfPopWz(f, 'Neues Werkzeug');
    wzSetze(f, 0);
    toast('Das Werkzeug von ' + f.n + ' ist kaputt. Dein Schmied kann neues machen.');
  } else if (f.wz && wzNimm(f)) dorfPopWz(f, 'Neues Werkzeug');
}
function dorfPopWz(f, text) {
  const w = FW[f.id]; if (inMine() || !w || w.hidden) return;
  const [px, py] = vC(w.fx, w.fy);
  ipop(px, py - TS * 1.5, text, '#cfe0ff');
}
/* So viele Werkzeuge lassen die Händlergehilfen liegen: eins für jeden, der Werkzeug haben soll */
const wzReserve = () => S.folk.filter(f => f.wz && wzKann(f)).length;

function wzAct(a) {
  if (!a.startsWith('wz:')) return false;
  const [, id, k] = a.split(':'), f = S.folk.find(x => x.id === id);
  if (!f || !wzKann(f)) return true;
  if (k === 'an') {
    f.wz = true; dirty = true;
    if (wzHat(f)) toast(f.n + ' holt sich wieder neues Werkzeug.');
    else if (wzNimm(f)) toast(f.n + ' arbeitet jetzt mit Werkzeug: doppelt so schnell!');
    else toast(f.n + ' wartet auf Werkzeug vom Schmied.');
  } else { delete f.wz; dirty = true; toast(f.n + ' holt sich kein neues Werkzeug mehr.'); }
  checkTasks(); hud(); openFolkList();
  return true;
}
/* Zeile in der Bewohner-Übersicht (knopf) und im Fenster eines Bewohners */
function wzHtml(f, knopf) {
  if (!wzKann(f) || !(stageOf() >= JOBS.schmied.from || f.wz || f.wzRest > 0 || vorrat('werkzeug'))) return '';
  const min = Math.ceil((f.wzRest || 0) / 60);
  const stand = f.wzRest > 0
    ? `<span class="lbar"><i style="width:${Math.round(f.wzRest / WZ_DAUER * 100)}%;background:${ITEMS.werkzeug.c}"></i></span>Werkzeug: doppelt so schnell, hält noch ${min > 1 ? 'etwa ' + min + ' Minuten' : 'weniger als 1 Minute'}.`
    : f.wz ? '<span class="need no">Wartet auf Werkzeug vom Schmied.</span>' : 'Ohne Werkzeug.';
  if (!knopf) return `<p>${itemSvg('werkzeug', 18)} ${stand}</p>`;
  const b = f.wz ? `<button class="btn small soft" data-act="wz:${esc(f.id)}:aus">Kein neues mehr</button>`
    : `<button class="btn small" data-act="wz:${esc(f.id)}:an" ${f.wzRest > 0 || vorrat('werkzeug') || S.folk.some(x => x.job === 'schmied') ? '' : 'disabled'}>Werkzeug geben</button>`;
  return `<span class="jobs lvls"><small>${itemSvg('werkzeug', 18)} ${stand} Im Vorrat: ${vorrat('werkzeug')}.</small>${b}</span>`;
}
/* Kleines Werkzeug-Zeichen links neben dem Namen über dem Kopf */
function drawWzZeichen(f, px, py) {
  if (!wzHat(f)) return;
  const x = px - g.measureText(f.n).width / 2 - TS * (f.skill ? .38 : .16), y = py - TS * 1.05, s = TS * .013;   /* links, rechts sitzt die Sprechblase */
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(-6 * s, 7 * s); g.lineTo(3 * s, -3 * s); g.stroke();
  g.strokeStyle = '#c98f55'; g.lineWidth = 2.5 * s; g.stroke();
  g.fillStyle = '#dbe6f5'; g.strokeStyle = INK; g.lineWidth = 1.5 * s;
  g.beginPath(); g.moveTo(-3 * s, -7 * s); g.lineTo(6 * s, -9 * s); g.lineTo(9 * s, 0); g.lineTo(5 * s, 1 * s); g.lineTo(3 * s, -4 * s); g.lineTo(-2 * s, -3 * s); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
