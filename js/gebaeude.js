/* Schatzinsel – 6.4 Neue Gebäude im Scenario-Stil (Seedream 5.5), schräg von oben über Eck (Iso-3D, Entscheidung 11.12.).
   Dazu Mineneingang, Bauplatz, Gerüst, Kisten, Boot und die Burg in 4 Stufen.
   Bilder in grafik/stil (freigestellt, aufbereitet mit tools/gebaeude.py). Ein Gebäude bekommt sein Bild über „neu“;
   bspr und der Schattenrahmen (schatten.js) nehmen dann das neue Bild statt Tiny Swords oder der Code-Zeichnung.
   Fehlt ein Bild, bleibt das alte. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach ausbau.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* Höhe des Bildes im Rahmen 128 x 192 (Maßstab 1, eine Kachel = 64). Das Haus aus 6.1 ist 150 hoch. */
const GEB_H = {haus: 140, zelt: 92, home: 135, home2: 158, steinhaus: 140, schule: 158, haendler: 120,
  lager: 135, ziegelei: 145, schmiede: 140, fischer: 135, baecker: 150, goldschmiede: 145, eisenhuette: 150, muehle: 175, saegewerk: 140, brunnen: 108, feld: 76};
/* Weitere Bilder (Fuß unten Mitte), Höhe bei Maßstab 1 */
const DING_H = {mine: 84, geruest: 150, kiste: 36, truhe: 40, boot: 96, bauplatz: 60};
for (const k of [...Object.keys(GEB_H).filter(k => k !== 'haus'), ...Object.keys(DING_H), 'burg1', 'burg2', 'burg3', 'burg4']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=2'; STIL[k] = im;
}
/* Zelt und Händlerhaus sind keine baubaren Gebäude, werden aber genauso gezeichnet */
const TENT = {n: 'Zelt', neu: 'zelt'}, TRADER = {n: 'Händler', neu: 'haendler'};
HOME.neu = 'home'; HOME2.neu = 'home2';
for (const k of ['steinhaus', 'schule', 'lager', 'ziegelei', 'schmiede', 'fischer', 'baecker', 'brunnen', 'feld', 'goldschmiede', 'eisenhuette', 'muehle', 'saegewerk']) BUILDINGS[k].neu = k;

/* ---------- Übergang Wiese – Gebäude (Iso-Gebäude stehen mit schrägen Kanten auf der Wiese) ----------
   Fußlinie = für jede Spalte des Gebäuderahmens der unterste deckende Pixel. Daran entlang:
   grüner Schimmer und weich ausblendende Unterkante (im Rahmen), weicher Kontaktschatten, Erdfleck und Grasbüschel. */
function footLine(x, c) {
  const W = c.width, H = c.height, d = x.getImageData(0, 0, W, H).data, raw = new Int16Array(W).fill(-1);
  for (let i = 0; i < W; i++) for (let y = H - 1; y >= 0; y--) if (d[(y * W + i) * 4 + 3] > 128) { raw[i] = y; break; }
  /* einzelne Spitzen (Pfosten, Fahnenstangen) glätten: Median über 7 Spalten */
  const foot = new Int16Array(W).fill(-1);
  for (let i = 0; i < W; i++) {
    if (raw[i] < 0) continue;
    const v = []; for (let j = i - 3; j <= i + 3; j++) if (j >= 0 && j < W && raw[j] >= 0) v.push(raw[j]);
    v.sort((a, b) => a - b); foot[i] = v[v.length >> 1];
  }
  let l = 0, r = W - 1; while (l < W && foot[l] < 0) l++; while (r > 0 && foot[r] < 0) r--;
  foot.l = l; foot.r = r; foot.bot = Math.max(...foot);
  /* vordere Ecke = Mitte der Spalten, die am tiefsten reichen */
  let c0 = -1, c1 = -1; for (let i = l; i <= r; i++) if (foot[i] >= foot.bot - 2) { if (c0 < 0) c0 = i; c1 = i; }
  foot.c = (c0 + c1) >> 1;
  /* Wandecken links und rechts: von der vorderen Ecke aus nach außen, bis die Fußlinie nach oben springt.
     Ganz außen hängt oft nur das Dach über, dessen Unterkante liegt viel höher und gehört nicht zur Grundfläche. */
  let wl = foot.c, wr = foot.c;
  while (wl > l && foot[wl - 1] >= 0 && foot[wl - 1] >= foot[wl] - 18) wl--;
  while (wr < r && foot[wr + 1] >= 0 && foot[wr + 1] >= foot[wr] - 18) wr++;
  foot.wl = wl; foot.wr = wr;
  return l < r ? foot : null;
}
function gebShimmer(x, foot) {
  const K = FR_K, H = 26 * K, F = 5 * K;
  x.save();
  for (let i = foot.l; i <= foot.r; i++) {
    const y = foot[i]; if (y < 0) continue;
    x.globalCompositeOperation = 'source-atop';               /* Licht von der Wiese */
    const gr = x.createLinearGradient(0, y - H, 0, y);
    gr.addColorStop(0, 'rgba(140,190,70,0)'); gr.addColorStop(1, 'rgba(140,190,70,.42)');
    x.fillStyle = gr; x.fillRect(i, y - H, 1, H + 1);
    x.globalCompositeOperation = 'destination-out';           /* Unterkante weich ausblenden, kein harter Schnitt */
    const fo = x.createLinearGradient(0, y - F, 0, y + 1);
    fo.addColorStop(0, 'rgba(0,0,0,0)'); fo.addColorStop(1, 'rgba(0,0,0,.55)');
    x.fillStyle = fo; x.fillRect(i, y - F, 1, F + 2);
  }
  x.restore();
}
/* Kontaktschatten entlang der Fußlinie, in Viertel-Auflösung gemalt: beim Vergrößern wird er von selbst weich */
function footAO(foot, W, H) {
  const q = 4, c = document.createElement('canvas'); c.width = Math.ceil(W / q); c.height = Math.ceil(H / q);
  const x = c.getContext('2d');
  for (let i = foot.l; i <= foot.r; i += q) {
    const y = foot[i] / q; if (y < 0) continue;
    const gr = x.createLinearGradient(0, y - 3, 0, y + 4);
    gr.addColorStop(0, `rgba(${SH_RGB},.75)`); gr.addColorStop(.45, `rgba(${SH_RGB},.6)`); gr.addColorStop(1, `rgba(${SH_RGB},0)`);
    x.fillStyle = gr; x.fillRect(i / q - .5, y - 3, 2, 7);
  }
  return c;
}
/* Welches neue Gebäude steht hier? [Gebäude, Maßstab] oder null */
function gebAt(o) {
  if (o.k === 'trader') return stilOk('haendler') ? [TRADER, 1.25] : null;
  if (o.k !== 'tent' && o.k !== 'plot') return null;
  if (siteOf(o)) return null;
  const k = builtAt(o), b = k ? bdef(k) : o.k === 'tent' ? TENT : null;
  return b && b.neu && stilOk(b.neu) ? [b, 1] : null;
}
/* Fußlinien-Bild am Bildschirm: {f: {c, foot, ao}, ox, oy, s}; Bildpunkt (i, y) -> (ox + i * s, oy + y * s) */
function gebFrame(o, sc) {
  if (o.k === 'castle') return burgFoot(o, sc);
  const a = gebAt(o); if (!a) return null;
  const f = bFrame(a[0]); if (!f || !f.foot) return null;
  const [cx, cy] = objFoot(o), s = sc * a[1] / FR_K;
  return {f, s, ox: cx - FR_X * FR_K * s, oy: cy - FR_Y * FR_K * s};
}
/* Erdfleck als Raute unter der Grundfläche (Iso): linke, vordere und rechte Ecke aus der Fußlinie,
   hintere Ecke ergänzt. Mehrere größer werdende Rauten mit wenig Deckkraft geben einen weichen Rand. */
function footGround(f, seed) {
  if (f.ground) return f.ground;
  const q = 2, ft = f.foot, c = document.createElement('canvas'); c.width = Math.ceil(f.c.width / q); c.height = Math.ceil(f.c.height / q);
  const x = c.getContext('2d'), r = rng(seed * 7919 + 11);
  const L = [ft.wl, ft[ft.wl]], F = [ft.c, ft.bot], R = [ft.wr, ft[ft.wr]], B = [ft.wl + ft.wr - ft.c, ft[ft.wl] + ft[ft.wr] - ft.bot];
  /* Raute um m Rahmenpixel nach außen vergrößert (Iso-Verhältnis: in y gut halb so viel) */
  const dia = m => { x.beginPath(); [[L[0] - m, L[1]], [F[0], F[1] + m * .55], [R[0] + m, R[1]], [B[0], B[1] - m * .55]].forEach(([px, py], i) => i ? x.lineTo(px / q, py / q) : x.moveTo(px / q, py / q)); x.closePath(); };
  for (let i = 0; i < 8; i++) { dia(44 - i * 3); x.fillStyle = 'rgba(196,186,104,.12)'; x.fill(); }      /* plattgetretenes Gras außen, weicher Rand */
  for (let i = 0; i < 7; i++) { dia(26 - i * 3); x.fillStyle = 'rgba(126,92,50,.22)'; x.fill(); }       /* Erde nah an den Wänden */
  x.save(); dia(26); x.clip();
  for (let i = 0; i < 40; i++) {                                                                                     /* Steinchen und Krümel */
    const u = r(), e = r() < .5, d = r() * 20, px = e ? L[0] + (F[0] - L[0]) * u : F[0] + (R[0] - F[0]) * u, py = (e ? L[1] + (F[1] - L[1]) * u : F[1] + (R[1] - F[1]) * u) + d * .5 - 4;
    x.fillStyle = r() < .55 ? 'rgba(216,204,170,.8)' : 'rgba(107,81,52,.7)'; x.fillRect(px / q, py / q + 2, r() < .4 ? 2 : 1.5, 1.5);
  }
  x.restore();
  return (f.ground = c);
}
function gebPatch(o, cx, cy, sc) {
  const r = gebFrame(o, sc); if (!r) return false;
  const {f, s, ox, oy} = r, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  g.drawImage(footGround(f, o.x * 5 + o.y), ox, oy, f.c.width * s, f.c.height * s);
  g.imageSmoothingEnabled = sm;
  return true;
}
function gebContact(o, cx, cy, sc) {
  const r = gebFrame(o, sc); if (!r) return false;
  const {f, s, ox, oy} = r, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  g.drawImage(f.ao, ox, oy, f.c.width * s, f.c.height * s);
  g.imageSmoothingEnabled = sm;
  if (o.k === 'trader') contact(cx + TS * 1.05, cy + TS * .1 - 2 * sc, 21 * sc, 6.5 * sc, .42);   /* Händler steht davor */
  return true;
}
/* Feine, weiche Grasbüschel (gemalt statt Pixelblock), passend zum Scenario-Stil */
const FTUFT = [];
function fineTuft(v) {
  if (FTUFT[v]) return FTUFT[v];
  const c = document.createElement('canvas'); c.width = 48; c.height = 36;
  const x = c.getContext('2d'), r = rng(v * 977 + 3), n = 5 + (v % 4);
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const bx = 12 + i * (24 / n) + r() * 4, h = 14 + r() * 18, lean = (bx - 24) * .5 + (r() - .5) * 8, w = 2.2 + r() * 1.6;
    const gr = x.createLinearGradient(0, 35, 0, 35 - h);
    gr.addColorStop(0, '#4f7428'); gr.addColorStop(.5, GRASS_COLS[1 + (i % 2)]); gr.addColorStop(1, '#bccd5a');
    x.strokeStyle = gr; x.lineWidth = w; x.beginPath(); x.moveTo(bx, 35); x.quadraticCurveTo(bx + lean * .2, 35 - h * .6, bx + lean, 35 - h); x.stroke();
  }
  return (FTUFT[v] = c);
}
/* Büschel entlang der schrägen Fußlinie verteilt, locker und unterschiedlich groß */
function gebTufts(o, cx, cy, sc, seed) {
  const r = gebFrame(o, sc); if (!r) return false;
  const {f, s, ox, oy} = r, w = f.foot.r - f.foot.l, n = Math.max(3, Math.round(w * s / (34 * sc)));
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  for (let i = 0; i < n; i++) {
    const col = Math.round(f.foot.l + w * (i + .5 + (hash(seed, i) - .5) * .7) / n), y = f.foot[col];
    if (y < 0) continue;
    const k = sc * (.42 + hash(seed + 1, i) * .3), px = ox + col * s, py = oy + y * s + (1 + hash(i, seed) * 3) * sc;
    g.drawImage(fineTuft(Math.floor(hash(i + 7, seed) * 8)), px - 24 * k, py - 35 * k, 48 * k, 36 * k);
  }
  for (const [col, d] of [[f.foot.l, -1], [f.foot.r, 1]]) {                       /* um die Ecken herum: Büschel an den Seitenecken */
    const k = sc * (.5 + hash(seed + col, 3) * .2), px = ox + col * s + d * 4 * sc, py = oy + f.foot[col] * s + 1 * sc;
    g.drawImage(fineTuft(Math.floor(hash(col, seed) * 8)), px - 24 * k, py - 35 * k, 48 * k, 36 * k);
  }
  g.imageSmoothingEnabled = sm;
  return true;
}

/* ---------- Dinge ohne Gebäuderahmen ---------- */
function dingBox(k, cx, cy, h) { const im = STIL[k], w = h * im.width / im.height; return {im, x: cx - w / 2, y: cy - h, w, h}; }
function dingDraw(k, cx, cy, h) { const b = dingBox(k, cx, cy, h), sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(b.im, b.x, b.y, b.w, b.h); g.imageSmoothingEnabled = sm; return b; }
function dingCast(k, cx, cy, h, fy) { const b = dingBox(k, cx, cy, h); castSil(silhouette('d:' + k, b.im, 0, 0, b.im.width, b.im.height), b.x, b.y, b.w, b.h, fy); }
/* Mineneingang: Felshügel mit Stollen, daneben der Goldfels aus 6.3 */
function gebMine(cx, cy, sc) {
  if (!stilOk('mine')) return false;
  if (stilOk('goldfels')) natDraw('goldfels', cx - 40 * sc, cy - 2 * sc, sc * .8);
  dingDraw('mine', cx + 10 * sc, cy + 6 * sc, DING_H.mine * sc); return true;
}
function gebMineCast(cx, cy, sc) {
  if (!stilOk('mine')) return false;
  if (stilOk('goldfels')) natCast('goldfels', cx - 40 * sc, cy - 2 * sc, sc * .8, cy - 4 * sc);
  dingCast('mine', cx + 10 * sc, cy + 6 * sc, DING_H.mine * sc, cy); return true;
}
/* Leerer Bauplatz: Pflöcke mit Seil und Fahne (Burgplatz doppelt so breit) */
function gebPlot(o, cx, cy, sc) {
  if (!stilOk('bauplatz')) return false;
  dingDraw('bauplatz', cx, cy + 4 * sc, DING_H.bauplatz * sc * (o.w > 1 ? 1.6 : 1)); return true;
}
/* Baustelle: das neue Gebäude wächst von unten, davor das Holzgerüst */
function gebSite(b, cx, cy, sc, f) {
  if (!stilOk('geruest')) return false;
  const x = cx - 64 * sc, y = cy - 172 * sc, w = 128 * sc, h = 192 * sc, top = cy - 150 * sc * f;
  g.save(); g.beginPath(); g.rect(x - 40 * sc, top, w + 80 * sc, h); g.clip(); bspr(b, x, y, w, h); g.restore();
  g.save(); g.globalAlpha = .92; dingDraw('geruest', cx, cy + 4 * sc, DING_H.geruest * sc); g.restore();
  return true;
}
/* Ertragskiste und Fundkisten (große Fundkiste = Schatztruhe) */
function gebChest(k, cx, cy, s) { if (!stilOk(k)) return false; dingDraw(k, cx, cy + 3 * s, DING_H[k] * s); return true; }
/* Boot mit Bewohner: erst das Boot, dann die Figur, dann der Rumpf noch einmal davor (sie sitzt im Boot) */
function gebBoat(cx, cy, sc, rider) {
  if (!stilOk('boot')) return false;
  const b = dingDraw('boot', cx, cy + 4 * sc, DING_H.boot * sc);
  if (rider) {
    rider();
    const hy = b.y + b.h * .68;
    g.save(); g.beginPath(); g.rect(b.x - 2, hy, b.w + 4, b.y + b.h - hy + 2); g.clip(); dingDraw('boot', cx, cy + 4 * sc, DING_H.boot * sc); g.restore();
  }
  return true;
}
/* Burg: fertige Abschnitte als Bild (burg1 bis burg4), der Abschnitt im Bau wächst von unten, davor das Gerüst */
const BURG_Q = 236 / 476;   /* Breite der fertigen Burg im Spiel (bei Maßstab 1) / Bildbreite */
const burgOk = () => ['burg1', 'burg2', 'burg3', 'burg4'].every(stilOk);
/* Burgbilder einmal mit Schimmer und weicher Unterkante vorbereiten, Fußlinie merken */
const BURGC = {};
function burgCv(i) {
  if (BURGC[i]) return BURGC[i];
  const im = STIL['burg' + i], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const foot = SCHATTEN ? footLine(x, c) : null;
  if (foot) gebShimmer(x, foot);
  return (BURGC[i] = {c, foot, ao: foot && footAO(foot, c.width, c.height)});
}
function burgFoot(o, sc) {
  const n = S.castle || 0; if (!burgOk() || !n) return null;
  const [cx, cy] = objFoot(o), b = burgBox(n, cx, cy, sc), f = burgCv(n);
  return f.foot ? {f, s: b.w / f.c.width, ox: b.x, oy: b.y} : null;
}
function burgBox(i, cx, cy, sc) { const im = STIL['burg' + i], w = im.width * BURG_Q * sc, h = im.height * BURG_Q * sc; return {im, x: cx - w / 2, y: cy + 10 * sc - h, w, h}; }
function gebCastle(o, cx, cy, sc) {
  if (!burgOk()) return false;
  const a = VP.act && VP.act.castle ? VP.act : null, n = S.castle || 0;
  if (!n && !a) { if (!gebPlot(o, cx, cy, sc)) drawPlot(o, cx, cy, sc); plank(cx, cy - TS * 1.55, 'Burgplatz', TS * .24); return true; }
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  if (n >= 1) { const b = burgBox(n, cx, cy, sc); g.drawImage(burgCv(n).c, b.x, b.y, b.w, b.h); }
  if (a && n < 4) {
    const b = burgBox(n + 1, cx, cy, sc), f = clamp(a.t / a.dur, 0, 1), top = b.y + b.h * (1 - f);
    g.save(); g.beginPath(); g.rect(b.x - 4, top, b.w + 8, b.y + b.h - top + 2); g.clip(); g.drawImage(b.im, b.x, b.y, b.w, b.h); g.restore();
    drawScaffold(cx, cy, sc, Math.max(TS * 1.2, b.h * Math.max(f, .35)));
  }
  g.imageSmoothingEnabled = sm;
  if (n >= 4 && !hatDeko('pokal')) plank(cx, cy + TS * .45, 'Burg', TS * .26);   /* sonst steht der Pokal davor */
  return true;
}
function gebCastleCast(cx, cy, sc) {
  const n = S.castle || 0; if (!burgOk() || !n) return !!burgOk();
  const b = burgBox(n, cx, cy, sc); castSil(silhouette('d:burg' + n, b.im, 0, 0, b.im.width, b.im.height), b.x, b.y, b.w, b.h, cy + 4 * sc);
  return true;
}

/* Namensschild knapp über dem Dach (Iso-Gebäude sind niedriger als die alten) */
function labelY(k, cy, sc) { const b = bdef(k); return b && b.neu && stilOk(b.neu) ? cy - (GEB_H[b.neu] + 6) * sc : cy - TS * 2.75; }
