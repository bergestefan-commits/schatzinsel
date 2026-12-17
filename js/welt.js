/* Schatzinsel – Mine erzeugen, Spielstand anlegen, laden, speichern und alte Spielstände übernehmen. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* ---------- Mine: Welt erzeugen ---------- */
function gen(seed) {
  const r = rng(seed);
  tile = new Uint8Array(W * H); ore = new Array(W * H).fill(null);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let t;
    if (y < SURF) t = AIR;
    else if (x < SEA || x >= W - SEA) t = y < SURF + 5 ? WATER : ROCK;
    else if (y === H - 1 || (y >= TIEF0 && !(S && S.spreng))) t = ROCK;   /* 1.28: Ebene 6–8 erst nach der Sprengung */
    else if (y === SURF) t = GRASS;
    else t = y - SURF < 3 ? DIRT : STONE;
    tile[idx(x, y)] = t;
  }
  for (let y = SURF + 1; y < H - 1; y++) for (let x = SEA; x < W - SEA; x++) {
    if (ore[idx(x, y)]) continue;
    let v = r();
    for (const [k, p] of ORETAB[band(y)]) {
      if (v < p) {
        ore[idx(x, y)] = k;
        if (r() < .45 && x + 1 < W - SEA) ore[idx(x + 1, y)] = k;
        if (r() < .35 && y + 1 < H - 1 && band(y + 1) === band(y)) ore[idx(x, y + 1)] = k;
        break;
      }
      v -= p;
    }
  }
  for (const [x, y] of [[21, SURF + 1], [22, SURF + 1], [22, SURF + 2], [23, SURF + 2], [21, SURF + 3]]) ore[idx(x, y)] = 'salz';
  /* Lehm in Ebene 1: eigener Zufall, damit die anderen Schätze in alten Spielständen bleiben, wo sie sind */
  const rl = rng(seed ^ 0x1e4d);
  for (let y = SURF + 1; y < SURF + 8; y++) for (let x = SEA; x < W - SEA; x++) {
    if (rl() < .07 && !ore[idx(x, y)]) { ore[idx(x, y)] = 'lehm'; if (rl() < .5 && !ore[idx(x + 1, y)] && x + 1 < W - SEA) ore[idx(x + 1, y)] = 'lehm'; }
  }
  hoehlenAnlegen(seed);   /* 1.28: geheime Höhlen in Ebene 6–8 */
}

function newState() {
  return {v: 3, stage: 1, food: 0, castle: 0, build: {}, store: {}, spots: {}, folk: [], chest: {}, payT: 0, clay: 0, brick: 0, kiln: {q: 0, t: 0}, seed: (Math.random() * 1e9) | 0, dug: [], money: 0, inv: {}, stone: 0, wood: 0, pick: 0, wear: 0, bag: 0, lantern: false,
    scene: 'dorf', vx: VSTART.x, vy: VSTART.y, px: MINEX, py: SURF - 1, found: {}, stats: {dug: 0, stone: 0, sold: 0, wood: 0, mine: 0, built: 0},
    chopped: {}, fog: null, funde: [], lo: MINEX - 9, hi: MINEX + 9, time: 0, done: [], intro: false};
}
function applyState() {
  gen(S.seed);
  for (const i of S.dug) { tile[i] = TUN; ore[i] = null; }
  einsturzLaden(); knirsch = null; shake = 0;   /* 1.25 */
  P.x = P.fx = S.px; P.y = P.fy = S.py; P.path = []; P.pending = null; P.act = null;
  if (!stand(P.x, P.y)) { P.x = P.fx = MINEX; P.y = P.fy = SURF - 1; }
  if (inMine()) wachsBeimBetreten();   /* 1.31 */
  buildMode = false; site = null; rebuildObjs();
  VP.x = VP.fx = S.vx; VP.y = VP.fy = S.vy; VP.path = []; VP.pending = null; VP.act = null;
  if (!vwalk(VP.x, VP.y)) { VP.x = VP.fx = VSTART.x; VP.y = VP.fy = VSTART.y; }
  fogLoad(); resetFolk(); cam.follow = true; snapCam(); sceneUi();
}
/* Alte Spielstände auf den neuen Stand bringen, damit nichts verloren geht */
const OLDTASKS = ['mine', 'dig', 'salz', 'stein', 'sell', 'pick', 'tree', 'gold', 'gem', 'diamant'];
function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.v === 2) { s.done = (s.done || []).map(i => OLDTASKS[i]).filter(Boolean); s.build = {}; s.v = 3; }
  if (s.v !== 3) return null;
  s.build = s.build || {}; s.store = s.store || {}; s.spots = s.spots || {}; s.clay = s.clay || 0; s.brick = s.brick || 0; s.kiln = s.kiln || {q: 0, t: 0}; s.stats.built = s.stats.built || 0; s.folk = Array.isArray(s.folk) ? s.folk : []; s.chest = s.chest || {}; s.payT = s.payT || 0; s.stage = s.stage || 1; s.food = s.food || 0; s.castle = s.castle || 0;
  s.wear = s.wear || 0;   /* 1.13: alte Spielstände starten mit neuer Hacke */
  s.konto = s.konto || {};   /* 2.13: Taler-Tafel startet leer */
  s.waren = s.waren || {};   /* 2.16: Dinge-Tafel startet leer */
  /* 1.15: Spielstände ohne Nebel kennen die alte, kleine Insel schon */
  if (!s.fog) s.fog = 'alt'; s.funde = Array.isArray(s.funde) ? s.funde : [];
  for (const f of s.folk) { f.job = f.job || ''; f.pause = !!f.pause; f.hungry = !!f.hungry; f.skill = f.skill || 0; f.learn = f.learn || 0; }
  for (const id in s.build) if (id !== 'home' && !s.spots[id] && OLDPLOTS[id]) s.spots[id] = OLDPLOTS[id];
  return s;
}
function load() {
  S = null;
  try { const j = localStorage.getItem(KEY + ':' + ME.id); if (j) S = migrate(JSON.parse(j)); } catch (e) { canSave = false; S = null; }
  if (!S) S = newState();
  spielMarke(S, ME.id);   /* 4.21: Id und Name des Spiels */
  applyState();
}
function keepPos() { S.px = P.x; S.py = P.y; S.vx = VP.x; S.vy = VP.y; }
function save() {
  if (!ME || !S) return;
  keepPos(); dirty = false; lastSave = clock;
  try { localStorage.setItem(KEY + ':' + ME.id, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; }
  saveDay(); wolkeMerken(ME.id);
}
const treeUp = k => { const c = S.chopped[k]; if (c == null) return true; if (S.time - c > 180) { delete S.chopped[k]; return true; } return false; };
