/* Schatzinsel – 1.25 Einsturz in der Höhle. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Ab und zu stürzt ein Stück schon gegrabener Gang wieder zu. Im Geröll stecken neue Schätze der Ebene, man kann dort neu graben.
   Friedlich: Es knirscht erst ein paar Sekunden (Steinchen rieseln), nie in der Nähe der Figur oder der Bergleute,
   und nie so, dass der Weg nach oben versperrt ist.
   Spielstand: S.cave = {day: Datum, n: Einstürze heute, t: Sekunden in der Mine seit dem letzten, next: Sekunden bis zum nächsten,
   fill: {Feld-Index: Schatz oder 0}} – fill überschreibt die Schätze aus gen(seed), solange das Feld nicht neu gegraben ist. */
const EINSTURZ = {
  proTag: 1,          /* höchstens so viele Einstürze pro Spieltag */
  warten: [120, 240], /* Sekunden in der Mine bis zum nächsten Einsturz (zufällig dazwischen) */
  felder: [3, 5],     /* so viele Gangfelder stürzen ein */
  schatz: .3,         /* Chance je Feld auf einen Schatz der Ebene (mindestens einer ist immer dabei) */
  abstand: 4,         /* so weit weg von Figur und Bergleuten */
  minGang: 15,        /* erst wenn so viel gegraben ist */
  knirschen: 3        /* Sekunden Vorwarnung */
};
let knirsch = null;   /* laufende Vorwarnung: {cells, t} */
const caveRnd = (a, b) => a + Math.random() * (b - a);
function caveState() {
  const c = S.cave = S.cave || {day: '', n: 0, t: 0, next: 0, fill: {}};
  if (c.day !== today()) { c.day = today(); c.n = 0; }
  if (!c.next) c.next = caveRnd(...EINSTURZ.warten);
  c.fill = c.fill || {};
  return c;
}
/* Nach dem Laden: eingestürzte Felder wieder füllen (gen kennt nur die alten Schätze) */
function einsturzLaden() {
  const f = S.cave && S.cave.fill; if (!f) return;
  for (const k in f) { const i = +k; if (tile[i] === TUN) { delete f[k]; continue; } ore[i] = f[k] || null; }
}
const caveTile = y => y - SURF < 3 ? DIRT : STONE;
/* Ein Stück Gang finden, das gefahrlos einstürzen darf */
function caveSite() {
  const near = [[P.x, P.y]];
  for (const f of S.folk) { const m = MW[f.id]; if (m) near.push([m.x, m.y]); }
  const ok = i => {
    const x = i % W, y = (i / W) | 0;
    return tile[i] === TUN && y >= SURF + 2 && band(y) <= S.pick + 1 && x >= SEA && x < W - SEA && near.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > EINSTURZ.abstand);
  };
  const cand = S.dug.filter(ok);
  for (let tries = 0; tries < 12 && cand.length; tries++) {
    const c0 = cand[(Math.random() * cand.length) | 0], want = Math.round(caveRnd(EINSTURZ.felder[0], EINSTURZ.felder[1] + .49));
    const cells = [c0], x0 = c0 % W, y0 = (c0 / W) | 0;
    for (let h = 0; h < cells.length && cells.length < want; h++) {
      const i = cells[h], x = i % W, y = (i / W) | 0;
      for (const j of [idx(x - 1, y), idx(x + 1, y), idx(x, y - 1), idx(x, y + 1)].sort(() => Math.random() - .5)) {
        const jx = j % W, jy = (j / W) | 0;
        if (cells.length < want && !cells.includes(j) && ok(j) && Math.abs(jx - x0) <= 2 && Math.abs(jy - y0) <= 2) cells.push(j);
      }
    }
    if (cells.length < EINSTURZ.felder[0]) continue;
    /* Bergleute, die auf diese Ebene geschickt sind (2.12), sollen ihre Ebene behalten */
    const b0 = band(y0);
    if (S.dug.filter(i => ((i / W) | 0) > SURF && band((i / W) | 0) === b0).length - cells.length < 6) continue;
    /* Probe: Ist der Weg nach oben auch danach noch frei? */
    for (const i of cells) tile[i] = caveTile((i / W) | 0);
    const frei = !!pathTo(bfs(), HUT.x1, SURF - 1);
    for (const i of cells) tile[i] = TUN;
    if (frei) return cells;
  }
  return null;
}
/* Schatz für ein eingestürztes Feld: wie in gen, nur häufiger */
function caveOre(y) {
  const t = ORETAB[band(y)], sum = t.reduce((s, [, p]) => s + p, 0);
  let v = Math.random() * sum;
  for (const [k, p] of t) { if (v < p) return k; v -= p; }
  return t[0][0];
}
function stepEinsturz(dt) {
  if (!inMine() || asleep() || !$('#panel').hidden) return;
  const c = caveState();
  if (knirsch) {
    knirsch.t -= dt;
    for (const i of knirsch.cells) if (Math.random() < dt * 6) {
      const x = i % W, y = (i / W) | 0;
      parts.push({x: x + Math.random(), y: y + .05, vx: (Math.random() - .5) * .6, vy: 0, c: Math.random() < .5 ? STONECOL[band(y) - 1] : '#8d8478', life: .5 + Math.random() * .3, s: .05 + Math.random() * .04});
    }
    if (knirsch.t <= 0) { const k = knirsch; knirsch = null; einstuerzen(k.cells); }
    return;
  }
  if (c.n >= EINSTURZ.proTag || S.dug.length < EINSTURZ.minGang) return;
  c.t += dt;
  if (c.t < c.next) return;
  const cells = caveSite();
  if (!cells) { c.t = c.next - 20; return; }   /* gerade kein guter Platz: in 20 Sekunden nochmal schauen */
  knirsch = {cells, t: EINSTURZ.knirschen};
  toast('Es knirscht im Gestein …');
}
function einstuerzen(cells) {
  const c = caveState();
  /* Hat sich in der Zwischenzeit jemand genähert oder wäre der Weg versperrt? Dann bleibt es beim Knirschen. */
  const near = [[P.x, P.y]];
  for (const f of S.folk) { const m = MW[f.id]; if (m) near.push([m.x, m.y]); }
  const nah = cells.some(i => { const x = i % W, y = (i / W) | 0; return tile[i] !== TUN || near.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1); });
  for (const i of cells) tile[i] = caveTile((i / W) | 0);
  if (nah || !pathTo(bfs(), HUT.x1, SURF - 1)) { for (const i of cells) tile[i] = TUN; c.t = c.next - 30; return; }
  /* Schätze verteilen: jedes Feld mit Chance, mindestens eins */
  const neu = cells.map(i => Math.random() < EINSTURZ.schatz ? caveOre((i / W) | 0) : 0);
  if (!neu.some(Boolean)) { const j = (Math.random() * cells.length) | 0; neu[j] = caveOre((cells[j] / W) | 0); }
  cells.forEach((i, n) => { ore[i] = neu[n] || null; c.fill[i] = neu[n]; });
  S.dug = S.dug.filter(i => !cells.includes(i));
  for (const i of cells) { const x = i % W, y = (i / W) | 0; burst(x + .5, y + .5, STONECOL[band(y) - 1], 8); burst(x + .5, y + .2, '#c9bfae', 5); }
  const mid = cells[0];
  pop(mid % W, (mid / W) | 0, 'Rumms!', '#ffd9a0');
  shake = .7;
  c.n++; c.t = 0; c.next = caveRnd(...EINSTURZ.warten);
  S.stats.einsturz = (S.stats.einsturz || 0) + 1;
  for (const f of S.folk) { const m = MW[f.id]; if (m && !stand(m.x, m.y)) delete MW[f.id]; }
  toast(S.stats.einsturz === 1 ? 'Rumms! Ein Stück Gang ist eingestürzt. Keine Sorge, niemand war dort. Im Geröll glitzern neue Schätze!' : 'Rumms! Ein Gang ist eingestürzt. Grab nach, dort glitzern neue Schätze!');
  dirty = true;
}
/* Wackeln nach dem Einsturz (Kamera) */
let shake = 0;
function shakeCam(dt) {
  if (shake <= 0 || !inMine()) { shake = 0; return; }
  shake -= dt;
  const a = T * .12 * Math.max(0, shake);
  cam.x += (Math.random() - .5) * a; cam.y += (Math.random() - .5) * a;
}
/* Funkeln über frisch eingestürzten Schatzfeldern, damit Moritz sie findet */
function drawEinsturz() {
  const f = S.cave && S.cave.fill; if (!f) return;
  for (const k in f) {
    const i = +k; if (!f[k] || ore[i] !== f[k] || tile[i] === TUN) continue;
    const x = i % W, y = (i / W) | 0, px = x * T - cam.x, py = y * T - cam.y;
    if (px < -T || px > vw || py < -T || py > vh) continue;
    const a = Math.abs(Math.sin(clock * 2.4 + x * 1.3 + y)), sx = px + T * (.25 + hash(x + 3, y) * .5), sy = py + T * (.2 + hash(x, y + 3) * .5), r = T * .16 * a;
    g.fillStyle = 'rgba(255,250,210,' + (.35 + .6 * a) + ')';
    g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r * .25, sy - r * .25); g.lineTo(sx + r, sy); g.lineTo(sx + r * .25, sy + r * .25); g.lineTo(sx, sy + r); g.lineTo(sx - r * .25, sy + r * .25); g.lineTo(sx - r, sy); g.lineTo(sx - r * .25, sy - r * .25); g.closePath(); g.fill();
  }
}
