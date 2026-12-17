/* Schatzinsel – 1.31 Schatzadern wachsen nach. Wird als normales Skript geladen (nach einsturz.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Damit die Mine nie leer wird: Über Nacht (an jedem neuen Kalendertag, beim ersten Gang in die Mine) füllen sich bis zu
   NACHWACHS.felder schon gegrabene Felder wieder mit Stein, jedes mit der Schatzchance seiner Ebene (wie in der echten Mine).
   Neue Schätze funkeln (drawEinsturz). Nur die Spielfigur kann sie abbauen; Bergleute holen ihre Funde wie bisher ohne Karte.
   Es wachsen nur Felder zu, ohne die kein Gang abgeschnitten wird, und nie direkt bei der Figur.
   Spielstand: S.wachs = {day: Datum des letzten Nachwachsens, n: so oft schon}. Die gefüllten Felder stehen wie beim Einsturz
   in S.cave.fill (Feld-Index: Schatz oder 0) und fliegen aus S.dug. */
const NACHWACHS = {
  felder: 20,     /* höchstens so viele Felder pro Nacht, sobald die Burg steht */
  vorBurg: 10,    /* vor der Burg weniger, sonst kommt die Burg zu schnell (tools/balance.py: Burg Tag 18 statt 21; mit 20 wäre es Tag 14) */
  minGang: 30,    /* erst wenn so viel gegraben ist */
  dichte: 1.8,    /* Schatzchance = Summe der Fundchancen der Ebene x dichte (in gen liegen Schätze oft zu zweit, das gleicht es aus) */
  abstand: 2      /* so weit weg von der Figur */
};
/* Wie viele gegrabene Felder sind von oben aus erreichbar? (Alle Gangfelder, die aneinanderhängen, sind begehbar: Leitern.) */
function wachsReach() {
  const seen = new Uint8Array(W * H), q = [idx(MINEX, SURF - 1)];
  seen[q[0]] = 1; let n = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    if (tile[i] === TUN) n++;
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (a < 0 || a >= W || b < 0 || b >= H || !pass(a, b)) continue;
      const j = idx(a, b); if (seen[j]) continue;
      seen[j] = 1; q.push(j);
    }
  }
  return n;
}
/* Schatz für ein nachgewachsenes Feld: mit der Chance der Ebene, sonst nur Stein */
function wachsOre(y) {
  const t = ORETAB[band(y)], sum = t.reduce((s, [, p]) => s + p, 0);
  if (Math.random() >= sum * NACHWACHS.dichte) return 0;
  return caveOre(y);
}
function nachwachsen() {
  const w = S.wachs = S.wachs || {day: '', n: 0};
  if (w.day === today()) return 0;
  w.day = today();
  const ok = i => {
    const x = i % W, y = (i / W) | 0;
    return tile[i] === TUN && y >= SURF + 2 && band(y) <= S.pick + 1 && x >= SEA && x < W - SEA && Math.max(Math.abs(x - P.x), Math.abs(y - P.y)) > NACHWACHS.abstand;
  };
  const cand = S.dug.filter(ok);
  if (S.dug.length < NACHWACHS.minGang || !cand.length) return 0;
  /* zufällige Reihenfolge, tiefere Ebenen etwas öfter (dort lohnt es sich mehr) */
  const order = cand.map(i => [i, Math.random() ** (1 / band((i / W) | 0))]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
  const c = caveState(), neu = [], max = castleDone() ? NACHWACHS.felder : NACHWACHS.vorBurg;
  let base = wachsReach();
  for (const i of order) {
    if (neu.length >= max) break;
    const y = (i / W) | 0;
    tile[i] = caveTile(y);
    const r = wachsReach();
    if (r < base - 1) { tile[i] = TUN; continue; }   /* würde einen Gang abschneiden */
    base = r; neu.push(i);
  }
  if (!neu.length) return 0;
  let schatz = 0;
  for (const i of neu) { const o = wachsOre((i / W) | 0); ore[i] = o || null; c.fill[i] = o; if (o) schatz++; }
  S.dug = S.dug.filter(i => !neu.includes(i));
  for (const f of S.folk) { const m = MW[f.id]; if (m && !stand(m.x, m.y)) delete MW[f.id]; }
  w.n++; S.stats.wachs = (S.stats.wachs || 0) + neu.length;
  dirty = true;
  return {n: neu.length, schatz};
}
/* Beim Gang in die Mine (und nach dem Laden in der Mine): einmal pro Tag nachwachsen lassen und Bescheid sagen */
function wachsBeimBetreten() {
  const r = nachwachsen(); if (!r) return;
  toast(S.wachs.n === 1
    ? 'Über Nacht ist deine Mine nachgewachsen! ' + r.n + ' Felder sind wieder voll Stein' + (r.schatz ? ', in ' + r.schatz + ' davon funkeln Schätze.' : '.')
    : 'Über Nacht ist die Mine nachgewachsen: ' + r.n + ' Felder' + (r.schatz ? ', ' + r.schatz + ' mit Schätzen.' : '.'));
}
