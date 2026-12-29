/* Schatzinsel – 2.26 Wartende stehen vor ihrem Haus: Wer in einer Kette nicht arbeiten kann oder kein Gehalt bekommt,
   geht vor sein Wohnhaus und bleibt dort stehen. Eine Sprechblase sagt, was fehlt. Nur Anzeige, an Tempo und Ertrag ändert sich nichts.
   Wird als normales Skript geladen (nach werkstatt.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const WARTE_NACH = 8;   /* Sekunden: Kurze Lücken in der Kette überbrückt er am Werk, sonst liefe er ständig hin und her */

/* Warum steht er? Kurzer Text für die Sprechblase; '' = er kann arbeiten (oder hat gar keinen Beruf) */
function warteGrund(f) {
  if (!JOBS[f.job] || f.learn) return '';
  if (f.pause) return 'Kein Gehalt';
  if (!JOBS[f.job].make || !werkFehlt(f)) return '';
  if (f.job === 'mueller') return 'Getreide fehlt';
  if (f.job === 'baecker') return hasBrunnen() ? 'Mehl fehlt' : 'Brunnen fehlt';
  if (f.job === 'saeger') return (S.bretter || 0) >= matCap() ? 'Lager voll' : 'Holz fehlt';
  if (f.job === 'ziegler') return S.kiln.q >= ofenPlatz() ? 'Ofen voll' : (S.clay < 2 ? 'Lehm' : 'Kohle') + ' fehlt';
  const k = produktVon(f);
  if (REZEPT[k].meister && !f.skill) return 'Nur für Meister';
  const da = Object.entries(rezeptPlan(k).nimm).filter(([m, n]) => vorrat(m) < n).map(([m]) => ITEMS[m].n);
  if (REZEPT[k].z.edel && EDEL.reduce((s, e) => s + vorrat(e), 0) < REZEPT[k].z.edel) da.push('Edelstein');
  return da.join(', ') + ' fehlt';
}

/* Gibt true zurück, solange er wartet (dann arbeitet und bummelt er nicht) */
function warteSteht(f, w, dt) {
  const grund = warteGrund(f);
  if (!grund) { w.blockT = 0; if (w.warte) { w.warte = null; w.job = null; w.wait = 1; } return false; }
  w.blockT = (w.blockT || 0) + dt;
  if (!f.pause && w.blockT < WARTE_NACH) return false;
  if (w.warte !== f.home) {   /* losgehen (auch neu, wenn er umgezogen ist) */
    heimgehen(f); w.warte = f.home; w.wasser = false;
  }
  return true;
}
/* Wohnen mehrere in einem Haus, stehen sie nebeneinander: {dx: seitlich in Feldern, i: wievielter} */
function warteOrt(f, w) {
  if (!w.warte || w.path.length) return {dx: 0, i: 0};
  const alle = S.folk.filter(x => x.home === f.home && FW[x.id] && FW[x.id].warte);
  const i = alle.indexOf(f);
  return {dx: (i - (alle.length - 1) / 2) * .65, i};
}
function drawWarteBlase(f, w, px, py) {
  if (!w.warte || festOn()) return;
  const text = warteGrund(f); if (!text) return;
  g.font = `600 ${Math.round(TS * .19)}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const bw = g.measureText(text).width + TS * .22, bh = TS * .3;
  const by = py - TS * 1.55 - (warteOrt(f, w).i % 3) * bh * 1.1;   /* versetzt, damit sich Nachbarn nicht verdecken */
  g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = INK; g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(px - TS * .07, by + bh / 2 - 1); g.lineTo(px, by + bh / 2 + TS * .11); g.lineTo(px + TS * .07, by + bh / 2 - 1); g.fill(); g.stroke();
  g.beginPath(); g.roundRect ? g.roundRect(px - bw / 2, by - bh / 2, bw, bh, bh / 2.5) : g.rect(px - bw / 2, by - bh / 2, bw, bh); g.fill(); g.stroke();
  g.fillStyle = '#8c2a20'; g.fillText(text, px, by + 1);
}
