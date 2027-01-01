/* Schatzinsel – Grunddaten, Hilfsfunktionen und die Karte des Dorfs (Wege, Bauplätze). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const $ = s => document.querySelector(s);
const cv = $('#cv'), g = cv.getContext('2d');
const W = 90, H = 64, SURF = 12, SEA = 4, KEY = 'schatzinsel-v2';
/* 1.28: Unter Ebene 5 liegen die Ebenen 6–8 (ab Reihe TIEF0). Bis zur Sprengladung ist dort harter Fels und die Mine endet wie früher bei Reihe TIEF0. */
const TIEF0 = SURF + 33;
const AIR = 0, TUN = 1, GRASS = 2, DIRT = 3, STONE = 4, ROCK = 5, WATER = 6;
const ITEMS = {
  salz:    {n: 'Salz',     p: 3,   c: '#f7f4ec'},
  kohle:   {n: 'Kohle',    p: 4,   c: '#2b2b30'},
  eisen:   {n: 'Eisenerz', p: 6,   c: '#cf7a3c'},
  gold:    {n: 'Gold',     p: 20,  c: '#ffcc33'},
  rubin:   {n: 'Rubin',    p: 40,  c: '#e0284f'},
  saphir:  {n: 'Saphir',   p: 40,  c: '#2f6fe4'},
  smaragd: {n: 'Smaragd',  p: 40,  c: '#1fb36b'},
  diamant: {n: 'Diamant',  p: 100, c: '#9ff3ff'},
  amethyst: {n: 'Amethyst', p: 60, c: '#a35bd6'}   /* 1.28: nur in Ebene 6–8 */
};
const ORETAB = {
  1: [['salz', .07]],
  2: [['kohle', .06], ['eisen', .05], ['salz', .02]],
  3: [['gold', .045], ['eisen', .035], ['kohle', .03]],
  4: [['rubin', .02], ['saphir', .02], ['smaragd', .02], ['gold', .03]],
  5: [['diamant', .035], ['rubin', .015], ['saphir', .015], ['smaragd', .015]],
  /* 1.28: tiefer seltener, aber wertvoller (je Ebene etwa 1.300–1.600 Taler, dazu eine geheime Höhle mit etwa 500) */
  6: [['amethyst', .01], ['diamant', .004], ['rubin', .004], ['saphir', .004], ['smaragd', .004]],
  7: [['diamant', .009], ['amethyst', .008], ['rubin', .003], ['saphir', .003], ['smaragd', .003]],
  8: [['diamant', .012], ['amethyst', .006], ['rubin', .002], ['saphir', .002], ['smaragd', .002]]
};
const PICKS = ['Holz-Spitzhacke', 'Stein-Spitzhacke', 'Eisen-Spitzhacke', 'Gold-Spitzhacke', 'Diamant-Spitzhacke'];
const PICKPRICE = [0, 30, 150, 500, 1200];   /* 4.20: teurer, damit tiefe Ebenen ein Ziel bleiben */
/* Schmiede: nächste Spitzhacke aus eigenen Funden plus ein paar Taler */
const FORGE = [null, {stein: 10, taler: 10}, {eisen: 5, kohle: 3, taler: 40}, {gold: 3, kohle: 5, taler: 150}, {rubin: 1, saphir: 1, smaragd: 1, eisen: 5, taler: 300}];
const hasSchmiede = () => Object.values(S.build).includes('schmiede');
const PICKCOL = ['#a8743f', '#9a9a9a', '#d5dbe2', '#ffcc33', '#9ff3ff'];
/* 1.13 Abnutzung: so oft kann man mit der Spitzhacke Stein graben (Erde zählt nicht). Die Holz-Spitzhacke hält ewig,
   damit Moritz nie ohne Hacke dasteht. Ist eine bessere Hacke verbraucht, gräbt man mit der nächstschlechteren weiter.
   Ab einem Viertel Rest ist sie stumpf und gräbt etwas langsamer. Reparieren: Händler voller Preis, Schmiede halber Preis,
   jeweils nur für den verbrauchten Teil. Gespeichert: S.wear = Anzahl Grabungen mit der jetzigen Hacke. */
const PICKDUR = [0, 200, 300, 400, 500];
const REPAIRPRICE = [0, 10, 40, 120, 300];
const pickLeft = () => S.pick ? Math.max(0, PICKDUR[S.pick] - S.wear) : Infinity;
const pickDull = () => S.pick > 0 && pickLeft() <= PICKDUR[S.pick] / 4;
const repairCost = smith => S.pick && S.wear ? Math.max(1, Math.ceil(REPAIRPRICE[S.pick] * S.wear / PICKDUR[S.pick] / (smith ? 2 : 1))) : 0;
const BAGS = [{n: 'Tasche', cap: 5, p: 0}, {n: 'Rucksack', cap: 10, p: 40}, {n: 'Schubkarre', cap: 25, p: 150}];
const HUT = {x0: 15, x1: 16}, MINEX = 18;
const STONECOL = ['#8f7458', '#669d9d', '#58879a', '#4c6380', '#3f4769', '#4a3d6b', '#5a3448', '#2d4652'];
const BANDROW = [0, SURF + 1, SURF + 8, SURF + 14, SURF + 20, SURF + 26, TIEF0, TIEF0 + 6, TIEF0 + 12];
/* 1.28: bis zu welcher Ebene man graben kann. Die Diamant-Spitzhacke schafft nach der Sprengung auch Ebene 6–8. */
const tiefe = () => S.pick + 1 + (S.pick >= 4 && S.spreng ? 3 : 0);
/* Wie viele Reihen hat die Mine gerade? Vor der Sprengung endet sie kurz unter dem harten Fels (so liegt er nicht unter den Knöpfen). */
const mineH = () => S && S.spreng ? H : TIEF0 + 3;
/* Dorf: Insel von oben, Grafik aus Tiny Swords (Pixel Frog). w = Breite in Kacheln */
/* Die Insel ist zweimal gewachsen (1.15 und 1.34). Die alten Teile (18 x 13, dann 34 x 22, links oben) behalten ihre Koordinaten, neu ist immer das Land im Osten und Süden. */
const VW = 40, VH = 24, OLDVW = 18, OLDVH = 13, VW115 = 34, VH115 = 22;
const BASEOBJ = [
  {k: 'trader', x: 4, y: 5, w: 2}, {k: 'tent', id: 'home', x: 8, y: 8, w: 1}, {k: 'mine', x: 12, y: 4, w: 1}, {k: 'castle', id: 'burg', x: 12, y: 9, w: 2},
  ...[[2, 9], [12, 2], [6, 2], [9, 2], [16, 7], [3, 4], [9, 11], [15, 10], [15, 4], [2, 6],
    [20, 4], [23, 5], [26, 7], [28, 10], [22, 7], [18, 12], [24, 11], [28, 14], [21, 16], [17, 15], [26, 16], [29, 13],
    /* 1.34: neue Bäume. Immer hinten anhängen */
    [33, 6], [36, 8], [35, 11], [33, 17], [35, 19], [28, 21], [10, 17], [12, 20], [16, 20], [9, 19]].map(([x, y], i) => ({k: 'tree', x, y, w: 1, v: i % 2}))
];
/* Gebäude stehen da, wo Moritz sie hingebaut hat (S.spots). Früher gab es feste Bauplätze a–f. */
const OLDPLOTS = {a: [10, 4], b: [7, 5], c: [11, 7], d: [14, 6], e: [5, 8], f: [7, 10]};
/* buildMode: false oder die Gebäudeart, für die Moritz gerade einen Platz sucht. okSpots = helle Felder, ANCH = Plätze, an denen das Gebäude ganz passt */
let VOBJ = BASEOBJ, site = null, buildMode = false, okSpots = new Set(), ANCH = [];
/* 1.20: Umriss, wie viel Platz das Gebäude braucht: {x, y, w, h, ok, until}. ok = grün (passt), sonst rot (etwas im Weg). until = bis wann er steht (Infinity = folgt der Maus) */
let ghost = null;
/* S.spots[id] = [x, y, w, h]: x = linke Spalte, y = unterste Reihe (dort steht das Gebäude), w x h Felder. Alte Spielstände ohne w, h: 1 x 1, damit nichts verrutscht. */
function rebuildObjs() {
  /* 1.16: Zelt für Bewohner ohne Bett; die Kiste bleibt auch stehen, wenn nach dem Abreißen des Lagers noch etwas darin liegt */
  const camp = S.folk.some(f => f.home === 'zelt') ? [{k: 'tent', id: 'zelt', x: (S.camp || [8, 13])[0], y: (S.camp || [8, 13])[1], w: 1}] : [];
  VOBJ = [...BASEOBJ, ...camp, ...Object.keys(S.spots).map(id => { const s = S.spots[id]; return {k: 'plot', id, x: s[0], y: s[1], w: s[2] || 1, h: s[3] || 1}; }), ...((S.folk.length || chestCount()) && !hasLager() ? [{k: 'chest', x: CHEST.x, y: CHEST.y, w: 1}] : []), ...(site ? [site] : [])];
}
const VDECO = [['sheep', 6, 7], ['sheep', 7, 6.6], ['sheep', 10.5, 10.4], ['bush', 11, 2.6], ['bush', 3.3, 7.4], ['bush', 13.6, 11], ['rock', 10, 6], ['rock', 6.2, 11.2],
  ['sheep', 25, 9], ['sheep', 26, 9.5], ['bush', 21, 5.5], ['bush', 28, 11], ['bush', 19, 14.6], ['bush', 25, 15], ['rock', 22, 10], ['rock', 27, 17], ['rock', 17, 11],
  ['sheep', 34, 9], ['sheep', 35, 8.4], ['sheep', 13, 18], ['bush', 37, 9], ['bush', 34, 20], ['bush', 9, 17.6], ['rock', 32, 13], ['rock', 15, 19]];
/* Gebäude: Kosten in Holz, Stein und Talern. Das erste Haus ersetzt das Zelt (Stufe 2).
   size = [Breite, Tiefe] in Feldern (1.18). Ohne size: 1 x 1. Ein Haus und sein Ausbau sind gleich groß, damit der Ausbau am selben Platz geht. */
const HOME = {n: 'Dein Haus', d: 'Dein eigenes Zuhause statt dem Zelt.', spr: 'b_house1', cost: {holz: 30, stein: 30, taler: 100}};
const BUILDINGS = {
  haus: {n: 'Haus', d: 'Hier wohnt bald ein Bewohner.', spr: 'b_house2', neu: 'haus', cost: {holz: 40, stein: 50, taler: 250}},
  lager: {n: 'Lager', d: 'Für Holz, Stein und Schätze. Hier ist immer Platz.', spr: 'b_house3', size: [2, 1], cost: {holz: 25, stein: 30, taler: 120}, once: true},
  ziegelei: {n: 'Ziegelei', d: 'Brennt aus 2 Lehm und 1 Kohle 2 Ziegel.', spr: 'b_house3', tint: 'rgba(170,60,30,.45)', size: [2, 1], cost: {holz: 40, stein: 40, taler: 100}},
  schmiede: {n: 'Schmiede', d: 'Hier machst du deine Spitzhacke besser, viel billiger als beim Händler.', spr: 'b_house1', tint: 'rgba(55,55,70,.4)', size: [2, 1], cost: {holz: 30, stein: 30, ziegel: 20, taler: 120}},
  steinhaus: {n: 'Steinhaus', d: 'Ein großes Haus aus Ziegeln. Hier wohnen bald 2 Bewohner.', spr: 'b_house2', tint: 'rgba(190,70,40,.4)', cost: {holz: 20, stein: 30, ziegel: 20, taler: 200}}
};
/* Ziegel: kaufen beim Händler oder selbst brennen (lohnt sich: 2 Ziegel kosten 12 Taler, selbst nur 2 Lehm + 1 Kohle) */
const BRICK_PRICE = 6, BRICK_SELL = 4, CLAY_SELL = 1, KILN_TIME = 30;
/* Baumaterial beim Händler kaufen: feste Preise (verkaufen bringt je 1 Taler bzw. BRICK_SELL) */
const MATBUY = {
  holz: {n: 'Holz', c: '#a8743f', p: 3, d: 'Zum Bauen. Selbst hacken ist billiger.', get: () => S.wood, add: n => { S.wood += n; }},
  stein: {n: 'Stein', c: '#8d8478', p: 3, d: 'Zum Bauen. Selbst graben ist billiger.', get: () => S.stone, add: n => { S.stone += n; }},
  ziegel: {n: 'Ziegel', c: '#b5482e', p: BRICK_PRICE, d: 'Zum Bauen. Mit einer Ziegelei billiger.', get: () => S.brick, add: n => { S.brick += n; }},
};
const MATORE = {lehm: {n: 'Lehm', c: '#d98a52'}};
const hasZiegelei = () => Object.values(S.build).includes('ziegelei');
/* Holz und Stein: ohne Lager ist wenig Platz, mit Lager unbegrenzt. Im Lager kann man auch Schätze ablegen. */
const MAT_CAP = 30;
const hasLager = () => Object.values(S.build).includes('lager');
const matCap = () => hasLager() ? Infinity : MAT_CAP;
const fullMsg = what => 'Kein Platz mehr für ' + what + '. Baue ein Lager!';
const own = k => (S.inv[k] || 0) + (S.store[k] || 0);

const BUILD_TIME = 4;
const PREVIEW = false;
const VWROCK = [[0, 1], [16.6, 0.4], [0.3, 11.2], [38, 14], [3, 19], [21, 22], [28, 2]];
const VSTART = {x: 8, y: 9}, VMINE = {x: 12, y: 5};
const ATLAS = {"grass":[0,0,256,256,1],"tree1":[258,0,192,256,8],"tree2":[0,258,192,256,8],"stump":[1538,258,192,256,1],"stump3":[1732,258,192,256,1],"b_castle":[0,516,320,256,1],"b_tower":[322,516,128,256,1],"foam":[452,516,192,192,8],"tree3":[0,774,192,192,8],"b_house1":[1538,774,128,192,1],"b_house2":[1668,774,128,192,1],"b_house3":[1798,774,128,192,1],"y_house3":[0,968,128,192,1],"cloud1":[130,968,495,157,1],"sheep":[627,968,128,128,6],"gold":[1397,968,128,128,1],"bush":[0,1162,128,128,8],"p_idle":[0,1292,128,104,8],"p_run":[1026,1292,128,104,6],"p_idle_pick":[0,1398,128,104,8],"p_run_pick":[1026,1398,128,104,6],"p_pick":[0,1504,128,104,6],"p_axe":[770,1504,128,104,6],"trader":[0,1610,128,104,8],"rock":[1026,1610,64,64,1],"wrock":[0,1716,64,64,16],"cloud4":[1026,1716,106,57,1]};
const ART = new Image(); let artReady = false;
ART.onload = () => { artReady = true; }; ART.src = 'grafik/atlas.png';
/* Bild aus dem Atlas zeichnen: k = Name, f = Bildnummer, flip = gespiegelt */
function spr(k, f, dx, dy, dw, dh, flip) {
  if (!artReady) return;
  const a = ATLAS[k], sx = a[0] + (((f | 0) % a[4]) + a[4]) % a[4] * a[2];
  if (flip) { g.save(); g.translate(dx + dw, dy); g.scale(-1, 1); g.drawImage(ART, sx, a[1], a[2], a[3], 0, 0, dw, dh); g.restore(); }
  else g.drawImage(ART, sx, a[1], a[2], a[3], dx, dy, dw, dh);
}
/* Gebäude-Bild, auf Wunsch eingefärbt (z. B. Ziegelrot), als eigenes kleines Bild zwischengespeichert */
const TINTED = {};
function sprCanvas(k, tint) {
  const key = k + (tint || ''); if (TINTED[key]) return TINTED[key];
  const a = ATLAS[k], c = document.createElement('canvas'); c.width = a[2]; c.height = a[3];
  const x = c.getContext('2d'); x.drawImage(ART, a[0], a[1], a[2], a[3], 0, 0, a[2], a[3]);
  if (tint) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = tint; x.fillRect(0, 0, a[2], a[3]); }
  return (TINTED[key] = c);
}
function bspr(b, dx, dy, dw, dh) {
  if (bsprLit(b, dx, dy, dw)) return;
  if (b.neu && stilOk(b.neu)) return stilHouse(g, dx, dy, dw, dh, b.neu);
  if (b.draw) return b.draw(g, dx + dw / 2, dy + dh * 172 / 192, dw / 128);
  if (!artReady) return;
  if (!b.tint) return spr(b.spr, 0, dx, dy, dw, dh);
  g.drawImage(sprCanvas(b.spr, b.tint), dx, dy, dw, dh);
}
/* Spielzeit pro Tag: nach DAY_LIMIT Sekunden ist Nacht bis zum nächsten Kalendertag. Jeder Spieler hat eigene Minuten (Eltern-Bereich). */
let DAY_LIMIT = 15 * 60;
const DUSK = 180, DAYKEY = 'schatzinsel-tag';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
let DAY = {date: today(), played: 0}, warned = 0;
const asleep = () => DAY.played >= DAY_LIMIT;
const saveDay = () => { if (!ME) return; try { localStorage.setItem(DAYKEY + ':' + ME.id, JSON.stringify(DAY)); } catch (e) {} };
/* Wer spielt gerade? (siehe spieler.js) */
let ME = null, picking = true;

let T = 48, TS = 64, vw = 0, vh = 0, dpr = 1, tile, ore, S, canSave = true, dirty = false, lastSave = 0, clock = 0;
const P = {x: MINEX, y: SURF - 1, fx: MINEX, fy: SURF - 1, path: [], pending: null, act: null, dir: 1, walk: 0};
const VP = {x: VSTART.x, y: VSTART.y, fx: VSTART.x, fy: VSTART.y, path: [], pending: null, act: null, dir: 1, walk: 0};
const cam = {x: 0, y: 0, ix: 0, iy: 0, follow: true};
let parts = [], pops = [];

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const idx = (x, y) => y * W + x;
const band = y => { const d = y - SURF; return d < 8 ? 1 : d < 14 ? 2 : d < 20 ? 3 : d < 26 ? 4 : d < 33 ? 5 : d < 39 ? 6 : d < 45 ? 7 : 8; };
const tl = (x, y) => (x < 0 || x >= W || y < 0 || y >= H) ? ROCK : tile[idx(x, y)];
const solid = t => t !== AIR && t !== TUN;
const ground = t => t === GRASS || t === DIRT || t === STONE || t === ROCK || t === TUN;
const pass = (x, y) => { const t = tl(x, y); return t === AIR || t === TUN; };
const stand = (x, y) => pass(x, y) && (tl(x, y) === TUN || ground(tl(x, y + 1)));
const bagCount = () => Object.values(S.inv).reduce((a, b) => a + b, 0);
const cap = () => BAGS[S.bag].cap;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inMine = () => S.scene === 'mine';

/* ---------- Dorf: Karte, Wege, Umrechnung ---------- */
/* Insel = alte Ellipse, drei neue (1.15) und noch drei (1.34, zwei Drittel mehr Land). Die alten bleiben genau gleich, damit gebaute Häuser an ihrem Platz bleiben. */
const VBLOBS115 = [[8.5, 6.5, 7.4, 5.4], [21, 8, 8, 5.5], [19, 14.5, 7, 4.5], [26.5, 13, 4.5, 5]];
const VBLOBS = [...VBLOBS115, [32.4, 8.5, 5.7, 5.3], [29, 18, 7.6, 4.9], [13.8, 18, 7.2, 4.8]];
const inBlobs = (blobs, w, h, x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && blobs.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (hash(x, y) - .5) * .14 < 1);
const vland = (x, y) => inBlobs(VBLOBS, VW, VH, x, y);
const vland115 = (x, y) => inBlobs(VBLOBS115, VW115, VH115, x, y);
const inObj = (o, x, y) => x >= o.x && x < o.x + o.w && y <= o.y && y > o.y - (o.h || 1);
const vobjAt = (x, y) => VOBJ.find(o => inObj(o, x, y));
/* die Felder rund um ein Objekt (oben, unten, links, rechts), von dort aus erreicht man es */
function around(o) {
  const h = o.h || 1, out = [];
  for (let i = 0; i < o.w; i++) out.push([o.x + i, o.y + 1], [o.x + i, o.y - h]);
  for (let j = 0; j < h; j++) out.push([o.x - 1, o.y - j], [o.x + o.w, o.y - j]);
  return out;
}
/* Größe eines Gebäudes in Feldern, und wie groß es dann gezeichnet wird (1 x 1 = wie bisher) */
const bsize = k => (BUILDINGS[k] && BUILDINGS[k].size) || [1, 1];
/* 6.21: Werkstätten werden auf 2 x 1 nicht mehr vergrößert (ihre Höhe steht in GEB_H, etwa wie ein Steinhaus), die Schule nur noch so weit,
   dass die Burg klar das größte Gebäude ist (180 statt 253). Die belegten Felder bleiben.
   6.23: großes Feld 15 % kleiner (1,36 statt 1,6), so breit wie Lager und Bäckerei. */
const DRAWSC = {feld: 1.36, lager: 1, ziegelei: 1, schmiede: 1, baecker: 1, goldschmiede: 1, eisenhuette: 1, muehle: 1, saegewerk: 1, schule: 180 / 158};
const bscale = o => {
  const k = o.want || (o.id && S && S.build[o.id]), big = (o.w || 1) > 1;
  if (k in DRAWSC) return big ? DRAWSC[k] : 1;
  return 1 + ((o.w || 1) - 1) * .45 + ((o.h || 1) - 1) * .15;
};
const SIZENAME = {'1x1': 'Klein: 1 Feld', '2x1': 'Mittel: 2×1 Felder', '2x2': 'Groß: 2×2 Felder'};
const vwalk = (x, y) => vland(x, y) && !vobjAt(x, y);
const vC = (x, y) => [x * TS + TS / 2 - cam.ix, y * TS + TS - cam.iy];
const vInv = (sx, sy) => [Math.floor((sx + cam.ix) / TS), Math.floor((sy + cam.iy) / TS)];
/* Fußpunkt (Mitte unten) und Klickfläche eines Dorf-Objekts in Kacheln */
const OBJBOX = {chest: [1.1, 1.3], trader: [2, 2.6], tent: [1.2, 1.4], mine: [1.6, 1.8], castle: [2, 1.6], tree: [1.3, 2.3], plot: [1.3, 1.6]};
const BUILTBOX = [1.8, 2.7];
const builtBox = o => { const f = bscale(o); return [Math.max(BUILTBOX[0] * f, (o.w || 1) + .3), BUILTBOX[1] * f]; };   /* mindestens so breit wie die belegten Felder */
const builtAt = o => o.id ? S.build[o.id] : null;
/* Zeichen-Maßstab eines Objekts: große Gebäude werden größer gezeichnet */
const osc = o => TS / 64 * (o.k === 'plot' ? bscale(o) : 1);
/* Wo darf gebaut werden? Wiese, nicht am Strand, mit Abstand zu allem anderen, alles bleibt erreichbar, und das Gebäude passt ganz hin (w x h Felder). */
function findSpots(w = 1, h = 1) {
  okSpots = new Set(); ANCH = [];
  /* die Burg ist größer als ihr Platz: dort mehr Abstand lassen */
  const near = (x, y) => VOBJ.some(o => o.k === 'castle' ? x >= o.x - 2 && x <= o.x + o.w + 1 && y >= o.y - 3 && y <= o.y + 1 : x >= o.x - 1 && x <= o.x + o.w && y >= o.y - (o.h || 1) && y <= o.y + 1) ||
    VDECO.some(([, dx, dy]) => x >= Math.floor(dx - .5) && x <= Math.floor(dx + .45) && y >= Math.floor(dy - .75) && y <= Math.floor(dy + .2));   /* Schaf, Busch, Fels: so weit, wie man sie sieht */
  const good = new Uint8Array(VW * VH);
  for (let y = 1; y < VH - 1; y++) for (let x = 1; x < VW - 1; x++) {
    let shore = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!vland(x + dx, y + dy)) shore = true;
    if (!shore && seen(x, y) && !near(x, y) && !(x === VP.x && y === VP.y)) good[y * VW + x] = 1;
  }
  for (let y = h; y < VH - 1; y++) for (let x = 1; x + w < VW; x++) {
    let ok = true;
    for (let j = 0; j < h && ok; j++) for (let i = 0; i < w && ok; i++) if (!good[(y - j) * VW + x + i]) ok = false;
    if (!ok || !reachAll({x, y, w, h})) continue;
    ANCH.push([x, y]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) okSpots.add((x + i) + ',' + (y - j));
  }
}
/* Bleibt alles erreichbar, wenn hier das neue Gebäude b steht? */
function reachAll(b) {
  const seen = new Uint8Array(VW * VH), q = [[VP.x, VP.y]]; seen[VP.y * VW + VP.x] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [a, c] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (inObj(b, a, c) || !vwalk(a, c) || seen[c * VW + a]) continue;
      seen[c * VW + a] = 1; q.push([a, c]);
    }
  }
  const ok = ([x, y]) => x >= 0 && y >= 0 && x < VW && y < VH && seen[y * VW + x] && !inObj(b, x, y);
  return [...VOBJ, b].every(o => around(o).some(ok));
}
/* Bau-Modus: k = Gebäudeart (dann leuchten die Plätze, an denen sie ganz passt), false = aus */
function setBuildMode(k) {
  buildMode = k || false; site = null; ghost = null; rebuildObjs();
  if (buildMode) {
    const [w, h] = bsize(k);
    findSpots(w, h);
    toast(ANCH.length ? 'Tippe auf ein helles Feld. Dort passt ' + einB(k) + ' hin.' : 'Kein Platz frei für: ' + BUILDINGS[k].n + '. Erforsche mehr von der Insel!');
    if (!ANCH.length) buildMode = false;
  }
  sceneUi();
}
/* Welcher Platz gehört zum angetippten Feld? Der, dessen Mitte am nächsten liegt. */
function anchorAt(fx, fy) {
  const [w, h] = bsize(buildMode);
  let best = null, bd = 1e9;
  for (const [x, y] of ANCH) {
    if (!inObj({x, y, w, h}, Math.floor(fx), Math.floor(fy))) continue;
    const d = (x + w / 2 - fx) ** 2 + (y + 1 - h / 2 - fy) ** 2;
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return best;
}
/* Umriss für das Feld unter dem Finger: passt das Gebäude, dann am passenden Platz (grün), sonst rund um das Feld (rot) */
function footAt(fx, fy) {
  const [w, h] = bsize(buildMode), at = okSpots.has(Math.floor(fx) + ',' + Math.floor(fy)) && anchorAt(fx, fy);
  if (at) return {x: at[0], y: at[1], w, h, ok: true};
  return {x: Math.round(fx - w / 2), y: Math.round(fy + h / 2) - 1, w, h, ok: false};
}
const newSpotId = () => { let i = 1; while (S.build['p' + i] || S.spots['p' + i]) i++; return 'p' + i; };
function objFoot(o) { return [(o.x + o.w / 2) * TS - cam.ix, (o.y + 1) * TS - cam.iy - TS * .12]; }
function vbfs(Q = VP) {
  const prev = new Int32Array(VW * VH).fill(-2), q = [Q.y * VW + Q.x];
  prev[q[0]] = -1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % VW, y = (i / VW) | 0;
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (!vwalk(a, b)) continue;
      const j = b * VW + a; if (prev[j] !== -2) continue;
      prev[j] = i; q.push(j);
    }
  }
  return prev;
}
function vpath(prev, x, y) {
  if (x < 0 || y < 0 || x >= VW || y >= VH) return null;
  let i = y * VW + x; if (prev[i] === -2) return null;
  const out = []; while (prev[i] !== -1) { out.push([i % VW, (i / VW) | 0]); i = prev[i]; }
  return out.reverse();
}
