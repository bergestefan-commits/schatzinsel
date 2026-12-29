/* Schatzinsel – Szenenwechsel, Wege in der Mine, Tippen, Handlungen (graben, fällen) und Aufgaben. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ---------- Szenenwechsel ---------- */
function sceneUi() {
  $('#btnDorf').hidden = !inMine();
  $('#btnFolk').hidden = !S.folk.length;
  $('#btnBau').hidden = inMine() || !S.build.home; $('#btnBau').textContent = buildMode ? 'Fertig' : 'Bauen';
}
function enterMine() {
  S.scene = 'mine'; S.stats.mine++; buildMode = false; site = null; rebuildObjs();
  P.x = P.fx = MINEX; P.y = P.fy = SURF - 1; P.path = []; P.pending = null; P.act = null; P.dir = 1;
  cam.follow = true; snapCam(); sceneUi(); dirty = true; checkTasks(); hud();
  toast(S.stats.mine === 1 ? 'Das ist deine Mine. Tippe auf die Erde, um zu graben.' : 'Zurück in der Mine!');
  wachsBeimBetreten();   /* 1.31: über Nacht nachgewachsen? */
}
function enterVillage() {
  S.scene = 'dorf';
  VP.x = VP.fx = VMINE.x; VP.y = VP.fy = VMINE.y; VP.path = []; VP.pending = null; VP.act = null;
  cam.follow = true; snapCam(); sceneUi(); dirty = true; hud();
}
function headUp() {
  if (P.act) return;
  if (!goTo(HUT.x1, SURF - 1, {type: 'up'})) toast('Der Weg nach oben ist versperrt.');
}

/* ---------- Mine: Wege finden ---------- */
function bfs() {
  const prev = new Int32Array(W * H).fill(-2), q = [idx(P.x, P.y)];
  prev[q[0]] = -1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    const nb = [[x - 1, y], [x + 1, y]];
    if (tl(x, y) === TUN) nb.push([x, y - 1]);
    if (tl(x, y + 1) === TUN) nb.push([x, y + 1]);
    for (const [a, b] of nb) {
      if (a < 0 || a >= W || b < 0 || b >= H) continue;
      const j = idx(a, b);
      if (prev[j] !== -2 || !stand(a, b)) continue;
      prev[j] = i; q.push(j);
    }
  }
  return prev;
}
function pathTo(prev, x, y) {
  let i = idx(x, y); if (prev[i] === -2) return null;
  const out = []; while (prev[i] !== -1) { out.push([i % W, (i / W) | 0]); i = prev[i]; }
  return out.reverse();
}
function goTo(x, y, act, prev) {
  const p = pathTo(prev || bfs(), x, y);
  if (!p) return false;
  P.path = p; P.pending = act || null; cam.follow = true;
  return true;
}

/* ---------- Tippen ---------- */
function tapMine(sx, sy) {
  if (P.act) return;
  const x = Math.floor((sx + cam.x) / T), y = Math.floor((sy + cam.y) / T);
  if (y >= SURF - 3 && y <= SURF - 1 && x >= HUT.x0 && x <= HUT.x1) return headUp();
  const t = tl(x, y);
  if (solid(t)) {
    if (t === WATER) return toast('Das ist das Meer. Hier kannst du nicht graben.');
    if (t === ROCK) return sprengTap(x, y) || toast('Dieser Fels ist zu hart. Tiefer geht es nicht.');   /* 1.28 */
    if (y === SURF && x >= HUT.x0 - 1 && x <= HUT.x1 + 1) return toast('Hier steht die Hütte. Grabe lieber daneben.');
    const b = band(y);
    if (b > tiefe()) return toast('Zu hart! Dafür brauchst du die ' + PICKS[Math.min(b, 5) - 1] + '.');
    if (ITEMS[ore[idx(x, y)]] && bagCount() >= cap()) return toast('Dein Rucksack ist voll! Bring die Schätze ins Dorf ' + (hasLager() ? 'ins Lager oder zum Händler.' : 'zum Händler.'));
    const prev = bfs();
    let best = null, bl = 1e9;
    for (const [a, c] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (!stand(a, c)) continue;
      const p = pathTo(prev, a, c);
      if (p && p.length < bl) { bl = p.length; best = [a, c]; }
    }
    if (!best) return toast('Da kommst du nicht hin. Grabe dir erst einen Weg.');
    goTo(best[0], best[1], {type: 'dig', x, y}, prev);
    return;
  }
  let yy = y;
  while (yy < H && pass(x, yy) && !stand(x, yy)) yy++;
  if (!stand(x, yy) || !goTo(x, yy)) toast('Da kommst du nicht hin.');
}
function tapVillage(sx, sy) {
  if (VP.act) return;
  if (site) { site = null; rebuildObjs(); }
  if (!buildMode) { const f = folkAt(sx, sy); if (f) return openFolk(f); }
  if (shipTap(sx, sy)) return;
  if (hafenTap(sx, sy)) return;   /* 5.6 */
  /* Bau-Modus: helle Felder gehen vor (Dächer davor verdecken sie sonst). Das Gebäude kommt ganz an den Platz, der zum Feld passt; Moritz läuft hin und baut dort. */
  if (buildMode) {
    const fx = (sx + cam.ix) / TS, fy = (sy + cam.iy) / TS, at = okSpots.has(Math.floor(fx) + ',' + Math.floor(fy)) && anchorAt(fx, fy), [w, h] = bsize(buildMode);
    ghost = null;
    if (at) { site = {k: 'plot', id: newSpotId(), x: at[0], y: at[1], w, h, temp: true, want: buildMode}; rebuildObjs(); return useObj(site); }
  }
  const list = VOBJ.filter(o => seen(o.x, o.y)).sort((a, b) => b.y - a.y);
  for (const o of list) {
    const [fx, fy] = objFoot(o), [bw, bh] = builtAt(o) ? builtBox(o) : o.k === 'castle' && S.castle >= 2 ? [3.2, 2.8] : OBJBOX[o.k];
    if (sx > fx - bw * TS / 2 && sx < fx + bw * TS / 2 && sy > fy - bh * TS && sy < fy + TS * .2) return useObj(o);
  }
  const [x, y] = vInv(sx, sy);
  /* 1.20: roter Umriss zeigt, wie viel Platz das Gebäude bräuchte, und dass hier etwas im Weg ist */
  if (buildMode && vland(x, y)) { ghost = {...footAt((sx + cam.ix) / TS, (sy + cam.iy) / TS), until: clock + 1.6}; return toast('Hier ist etwas im Weg. Tippe auf ein helles Feld.'); }
  if (!vland(x, y)) return toast('Das ist das Meer.');
  const p = vpath(vbfs(), x, y);
  if (!p) return toast('Da kommst du nicht hin.');
  VP.path = p; VP.pending = null; cam.follow = true;
}
/* Gebäude mit eigenem Fenster; alle anderen zeigen beim Antippen nur einen kurzen Satz (buildText) */
const OPEN = {lager: () => openLager(), ziegelei: () => openKiln(), schmiede: () => openForge()};
function buildText(id) {
  const k = S.build[id], b = BUILDINGS[k];
  if (BEDS[k]) return houseText(id);
  const j = Object.keys(JOBS).find(j => JOBS[j].at === k);
  if (j) { const f = S.folk.find(f => f.job === j && jobHome(f) && jobHome(f).id === id); return f ? 'Hier arbeitet ' + f.n + ' als ' + JOBS[j].n + '.' : 'Hier arbeitet noch niemand. Gib einem Bewohner den Beruf ' + JOBS[j].n + '!'; }
  if (k === 'brunnen') return 'Hier spielen deine Bewohner. Das macht Spaß!';
  return b ? b.n : '';
}
function useObj(o) {
  if (o.id === 'zelt') return toast('Im Zelt: ' + aufzaehlen(zeltler().map(f => f.n)) + '. Baue ein Haus!');
  if (o.k === 'tree' && !treeUp(o.x + ',' + o.y)) return toast('Der Baum wächst noch nach.');
  if (o.k === 'plot' && builtAt(o) && !OPEN[builtAt(o)]) return toast(buildText(o.id));
  if (o.k === 'tent' && builtAt(o) && !OPEN[builtAt(o)]) return toast('Dein Haus. Hier schläfst du jetzt.');
  const prev = vbfs();
  let best = null;
  for (const [a, b] of around(o)) {
    if (!vwalk(a, b)) continue;
    const p = vpath(prev, a, b);
    if (p && (!best || p.length < best.length)) best = p;
  }
  if (!best) return toast('Da kommst du nicht hin.');
  VP.path = best; VP.pending = {type: o.k, o}; cam.follow = true;
}

/* ---------- Handlungen ---------- */
function startAct(a) {
  if (a.type === 'up') { P.act = null; return enterVillage(); }
  if (a.type === 'spreng') return sprengStart(a);   /* 1.28 */
  if (a.type === 'dig') {
    const t = tl(a.x, a.y); if (!solid(t)) return;
    if (a.x !== P.x) P.dir = Math.sign(a.x - P.x);
    const b = band(a.y), soft = t === GRASS || t === DIRT ? .65 : 1, dull = pickDull() && t === STONE ? 1.4 : 1;
    P.act = {...a, t: 0, dur: Math.max(.25, (.85 - .15 * (S.pick + 1 - b)) * soft) * dull};
  }
}
function startVAct(a) {
  const o = a.o, d = o.x + (o.w - 1) / 2 - VP.x;
  if (d) VP.dir = Math.sign(d);
  if (a.type === 'trader') return openShop();
  if (a.type === 'ship') return openOrders();
  if (a.type === 'hafen') return openHafen();   /* 5.6 */
  if (a.type === 'mine') return enterMine();
  if (a.type === 'chest') return openChest();
  if (a.type === 'castle') return openCastle();
  if (a.type === 'plot' && o.want && !builtAt(o)) { buildFor = o; return startBuild(o.want); }
  if (a.type === 'tent' || a.type === 'plot') OFFEN = o.id;
  if (a.type === 'tent' || a.type === 'plot') return OPEN[builtAt(o)] ? OPEN[builtAt(o)](o) : openBuild(o);
  if (a.type === 'tree') { if (S.wood >= matCap()) return toast(fullMsg('Holz')); VP.act = {...a, t: 0, dur: 1.1}; }
}
function finishVAct() {
  const a = VP.act; VP.act = null;
  if (a.type === 'build') return finishBuild(a);
  if (a.type === 'abriss') return finishAbriss(a);
  const got = Math.max(0, Math.min(3, matCap() - S.wood));
  S.wood += got; S.stats.wood += got; zaehle('holz', 'g', got); S.chopped[a.o.x + ',' + a.o.y] = S.time;
  const [cx, cy] = objFoot(a.o);
  ipop(cx, cy - TS * 1.4, '+' + got + ' Holz', '#e0b07a');
  if (S.wood >= matCap()) toast(fullMsg('Holz'));
  dirty = true; checkTasks(); hud();
}
function finishAct() {
  const a = P.act; P.act = null;
  if (a.type === 'spreng') return sprengen(a);   /* 1.28 */
  const i = idx(a.x, a.y), o = ore[i];
  if (o === 'lehm') {
    if (S.clay < matCap()) { S.clay++; S.stats.clay = (S.stats.clay || 0) + 1; zaehle('lehm', 'g', 1); pop(a.x, a.y, '+1 Lehm', MATORE.lehm.c); }
    else { toast(fullMsg('Lehm')); return; }
  } else if (o) {
    if (bagCount() >= cap()) { toast('Dein Rucksack ist voll! Bring die Schätze ins Dorf ' + (hasLager() ? 'ins Lager oder zum Händler.' : 'zum Händler.')); return; }
    S.inv[o] = (S.inv[o] || 0) + 1; S.found[o] = (S.found[o] || 0) + 1; zaehle(o, 'g', 1);
    pop(a.x, a.y, '+1 ' + ITEMS[o].n, ITEMS[o].c);
    if (!S.firstFind) { S.firstFind = true; toast('Ein Schatz! Er ist jetzt in deinem Rucksack.'); }
  }
  if (tile[i] === STONE) {
    if (S.stone < matCap()) { S.stone++; S.stats.stone++; zaehle('stein', 'g', 1); pop(a.x, a.y + (o ? .5 : 0), '+1 Stein', '#e4ddd2'); }
    else if (!S.fullNote || S.time - S.fullNote > 20) { S.fullNote = S.time; toast(fullMsg('Steine')); }
  }
  burst(a.x + .5, a.y + .5, tile[i] === STONE ? STONECOL[band(a.y) - 1] : '#966842', 10);
  const hard = tile[i] === STONE;
  tile[i] = TUN; ore[i] = null; S.dug.push(i); S.stats.dug++;
  hoehleAuf(a.x, a.y);   /* 1.28: geheime Höhle daneben? */
  seltenNachGraben(a.x, a.y, hard);   /* 1.27: seltene Funde, Truhe der Schatzkarte */
  if (hard) wearPick();
  dirty = true; checkTasks(); hud();
}
/* 1.13: Jede Grabung in Stein nutzt die Spitzhacke ab. Früh warnen, verbraucht = eine Stufe zurück, nie ganz ohne Hacke. */
function wearPick() {
  if (!S.pick) return;
  S.wear++;
  const max = PICKDUR[S.pick], left = max - S.wear;
  if (left <= 0) {
    const old = PICKS[S.pick]; S.pick--; S.wear = 0; S.stats.broken = (S.stats.broken || 0) + 1;
    burst(P.fx + .5, P.fy + .3, PICKCOL[S.pick + 1], 16);
    return toast('Oh nein, deine ' + old + ' ist kaputt! Du gräbst mit der ' + PICKS[S.pick] + ' weiter.');
  }
  if (left === Math.floor(max / 4)) toast('Deine Spitzhacke wird stumpf. Lass sie beim Händler oder in der Schmiede reparieren!');
  else if (left === 10) toast('Achtung! Deine Spitzhacke hält nur noch 10 Mal. Dann ist sie kaputt.');
}

/* ---------- Aufgaben ---------- */
const gems = () => (S.found.rubin || 0) + (S.found.saphir || 0) + (S.found.smaragd || 0);
const TASKS = [
  {id: 'mine', t: 'Geh in deine Mine', d: 'Tippe auf den Mineneingang mit dem Schild „Mine“.', ok: () => S.stats.mine >= 1},
  {id: 'dig', t: 'Grabe dein erstes Loch', d: 'Tippe in der Mine auf die Erde unter dir.', ok: () => S.stats.dug >= 1},
  {id: 'salz', t: 'Finde 5 Salz', d: 'Salz glitzert weiß in der Erde. Schau rechts von dir.', ok: () => (S.found.salz || 0) >= 5, n: () => Math.min(5, S.found.salz || 0) + ' von 5'},
  {id: 'stein', t: 'Sammle 10 Steine', d: 'Grabe tiefer. Unter der Erde kommt Stein.', ok: () => S.stats.stone >= 10, n: () => Math.min(10, S.stats.stone) + ' von 10'},
  {id: 'sell', t: 'Verkaufe beim Händler', d: 'Geh hoch ins Dorf und tippe auf das Haus des Händlers.', ok: () => S.stats.sold >= 1},
  {id: 'pick', t: 'Kaufe die Stein-Spitzhacke', d: 'Sie kostet 30 Taler. Damit kommst du in Ebene 2.', ok: () => S.pick >= 1, n: () => S.money + ' von 30 Taler', stage: 'Du bist jetzt ein echter Schatzsucher!'},
  {id: 'tree', t: 'Fälle einen Baum', d: 'Im Dorf stehen Bäume. Holz brauchst du zum Bauen.', ok: () => S.stats.wood >= 1},
  {id: 'nebel', t: 'Finde 3 Kisten im Nebel', d: 'Lauf in den Nebel. Dort liegen kleine Kisten mit Schätzen.', ok: () => S.funde.length >= 3, n: () => Math.min(3, S.funde.length) + ' von 3'},
  {id: 'holz', t: 'Sammle 30 Holz', d: 'Fälle Bäume im Dorf. Holz brauchst du für dein Haus.', ok: () => S.wood >= 30 || !!S.build.home, n: () => Math.min(30, S.wood) + ' von 30'},
  {id: 'stein30', t: 'Sammle 30 Steine', d: 'Grabe in der Mine. Behalte die Steine für dein Haus!', ok: () => S.stone >= 30 || !!S.build.home, n: () => Math.min(30, S.stone) + ' von 30'},
  {id: 'haus', t: 'Baue dein Haus', d: 'Tippe auf dein Zelt. Du brauchst 30 Holz, 30 Steine und 100 Taler.', ok: () => !!S.build.home},
  {id: 'lager', t: 'Baue ein Lager', d: 'Tippe auf „Bauen“ und dann auf ein helles Feld. Im Lager ist Platz für Holz, Stein und Schätze.', ok: () => hasLager()},
  {id: 'insel', t: 'Erforsche die ganze Insel', d: 'Lauf überall hin, bis kein Nebel mehr da ist.', ok: () => fogClear, n: () => Math.min(99, Math.floor(explored() * 100)) + ' %'},
  {id: 'gold', t: 'Finde Gold', d: 'Gold liegt in Ebene 3. Dafür brauchst du die Eisen-Spitzhacke.', ok: () => (S.found.gold || 0) >= 1},
  {id: 'haus2', t: 'Baue noch ein Haus', d: 'Tippe auf „Bauen“ und such dir einen Platz aus. Dort wohnen bald Bewohner.', ok: () => Object.values(S.build).some(k => k === 'haus' || k === 'steinhaus')},
  {id: 'bewohner', t: 'Ein Bewohner zieht ein', d: 'Wenn ein Haus fertig ist, kommt jemand mit dem Boot. Warte im Dorf.', ok: () => S.folk.length >= 1, stage: 'Jetzt bist du nicht mehr allein auf der Insel!'},
  {id: 'arbeit', t: 'Gib einem Bewohner Arbeit', d: 'Tippe auf „Bewohner“ und such einen Beruf aus.', ok: () => S.folk.some(f => JOBS[f.job])},
  {id: 'kiste', t: 'Leere die Ertragskiste', d: 'Die Kiste steht an der Mine. Dort legen deine Bewohner ab, was sie geschafft haben.', ok: () => (S.stats.chest || 0) >= 1 || hasLager()},
  {id: 'zahltag', t: 'Zahle deinen Bewohnern Gehalt', d: 'Alle 3 Minuten ist Zahltag. Dann bekommen deine Bewohner Taler. Spare genug!', ok: () => (S.stats.paid || 0) >= 1},
  {id: 'siedlung', t: 'Erreiche Stufe 3: Siedlung', d: 'Dafür brauchst du 2 Bewohner. Baue noch ein Haus!', ok: () => stageOf() >= 3, n: () => Math.min(2, S.folk.length) + ' von 2 Bewohnern'},
  {id: 'feld', t: 'Baue ein Feld oder eine Fischerhütte', d: 'Deine Bewohner brauchen Essen. Tippe auf „Bauen“.', ok: () => Object.values(S.build).some(k => k === 'feld' || k === 'fischer')},
  {id: 'bauer', t: 'Gib einem Bewohner den Beruf Bauer oder Fischer', d: 'Tippe auf „Bewohner“. Dann gibt es jeden Tag Essen.', ok: () => S.folk.some(f => JOBS[f.job] && JOBS[f.job].food)},
  {id: 'lehm', t: 'Grabe 10 Lehm', d: 'Lehm ist orange und liegt in Ebene 1.', ok: () => (S.stats.clay || 0) >= 10, n: () => Math.min(10, S.stats.clay || 0) + ' von 10'},
  {id: 'ziegelei', t: 'Baue eine Ziegelei', d: 'Dort brennst du aus Lehm und Kohle Ziegel.', ok: () => hasZiegelei()},
  {id: 'ziegel', t: 'Brenne 10 Ziegel', d: 'Tippe auf deine Ziegelei. Du brauchst Lehm und Kohle.', ok: () => (S.stats.fired || 0) >= 10, n: () => Math.min(10, S.stats.fired || 0) + ' von 10'},
  {id: 'schmiede', t: 'Baue eine Schmiede', d: 'Dafür brauchst du auch Ziegel.', ok: () => hasSchmiede()},
  {id: 'schmieden', t: 'Schmiede eine Spitzhacke', d: 'Tippe auf deine Schmiede.', ok: () => (S.stats.forged || 0) >= 1},
  {id: 'gem', t: 'Finde einen Edelstein', d: 'Rubin, Saphir oder Smaragd liegen in Ebene 4.', ok: () => gems() >= 1},
  {id: 'dorf', t: 'Erreiche Stufe 4: Dorf', d: '5 Bewohner, und alle sind satt. Tippe oben auf „Stufe“.', ok: () => stageOf() >= 4},
  {id: 'brunnen', t: 'Baue einen Brunnen', d: 'Dann haben deine Bewohner Spaß.', ok: () => hasBrunnen()},
  {id: 'schule', t: 'Baue eine Schule', d: 'Dort lernen deine Bewohner und werden Meister.', ok: () => hasSchule()},
  {id: 'lernen', t: 'Ein Bewohner wird Meister', d: 'Tippe auf die Schule und schicke jemanden zum Lernen.', ok: () => S.folk.some(f => f.skill)},
  {id: 'burg1', t: 'Baue das Fundament der Burg', d: 'Tippe auf den Burgplatz. Die Burg hat 4 Abschnitte.', ok: () => S.castle >= 1},
  {id: 'diamant', t: 'Finde einen Diamanten', d: 'Ganz unten, in Ebene 5.', ok: () => (S.found.diamant || 0) >= 1},
  {id: 'burg', t: 'Baue die Burg fertig', d: 'Für Tor und Fahnen brauchst du auch 10 Gold. Dann gibt es ein Fest!', ok: () => castleDone(), n: () => S.castle + ' von 4 Abschnitten'}
];
function checkTasks() {
  TASKS.forEach(t => {
    if (S.done.includes(t.id) || !t.ok()) return;
    S.done.push(t.id); dirty = true;
    setTimeout(() => toast('Geschafft: ' + t.t + '!'), 900);
    confetti();
    if (t.stage) setTimeout(() => toast(t.stage), 3600);
  });
  checkStage();
}
