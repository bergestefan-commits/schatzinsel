/* Schatzinsel – Häuser ausbauen (1.17). Ein gebautes Haus antippen, dann „Ausbauen“:
   Holzhaus (1 Bewohner) wird am selben Platz zum Steinhaus (2 Bewohner).
   Dein eigenes Haus wird zum großen Haus mit Gästezimmer (1 Bewohner wohnt bei dir).
   Gespeichert: S.build[id] bekommt die neue Art ('steinhaus' bzw. 'home2'), S.stats.up zählt Ausbauten. Alte Spielstände brauchen nichts Neues.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* Selbst gezeichnet: dein großes Haus = Haus-Bild etwas größer, mit Fahne und Blumenkästen */
function drawHome2(x, cx, cy, sc) {
  if (!artReady) return;
  const k = 1.12, w = 128 * sc * k, h = 192 * sc * k;
  x.drawImage(sprCanvas('b_house1'), cx - w / 2, cy - 172 * sc * k, w, h);
  x.lineJoin = 'round'; x.lineWidth = 2 * sc; x.strokeStyle = INK;
  const fx = cx + 30 * sc, fy = cy - 150 * sc;
  x.fillStyle = '#7a4a26'; x.fillRect(fx - 2 * sc, fy - 34 * sc, 4 * sc, 34 * sc);
  x.fillStyle = '#e8b830'; x.beginPath(); x.moveTo(fx + 2 * sc, fy - 34 * sc); x.lineTo(fx + 24 * sc, fy - 27 * sc); x.lineTo(fx + 2 * sc, fy - 20 * sc); x.closePath(); x.fill(); x.stroke();
  for (const bx of [cx - 40 * sc, cx + 22 * sc]) {
    const by = cy - 48 * sc;
    x.fillStyle = '#8a5a34'; x.fillRect(bx, by, 18 * sc, 6 * sc); x.strokeRect(bx, by, 18 * sc, 6 * sc);
    for (let i = 0; i < 3; i++) { x.fillStyle = ['#e0453a', '#f2d04b', '#e77bb4'][i]; x.beginPath(); x.arc(bx + (4 + i * 5) * sc, by - 2 * sc, 2.6 * sc, 0, Math.PI * 2); x.fill(); }
  }
}
const HOME2 = {n: 'Dein großes Haus', d: 'Mit Gästezimmer: Hier wohnt 1 Bewohner bei dir.', draw: drawHome2};
BEDS.home2 = 1;
/* Was aus welchem Haus werden kann */
const UPGRADES = {
  haus: {to: 'steinhaus', d: 'Aus Holz wird Stein. Dann wohnen hier 2 Bewohner.', cost: {bretter: 5, stein: 20, ziegel: 20, taler: 150}},
  home: {to: 'home2', d: 'Dein Haus wird größer und bekommt ein Gästezimmer. Dann wohnt 1 Bewohner bei dir.', cost: {holz: 20, stein: 20, ziegel: 20, taler: 120}}
};
const bdef = k => k === 'home' ? HOME : k === 'home2' ? HOME2 : BUILDINGS[k];
TASKS.splice(TASKS.findIndex(t => t.id === 'ziegel') + 1, 0,
  {id: 'ausbau', t: 'Baue ein Haus aus', d: 'Tippe auf ein Haus. Mit Ziegeln wird es größer.', ok: () => (S.stats.up || 0) >= 1});

function openHouse(o) {
  const id = o.id, k = S.build[id], b = bdef(k), u = UPGRADES[k], mine = id === 'home';
  const live = livesIn(id).map(f => f.n), beds = BEDS[k] || 0;
  const who = mine ? 'Hier schläfst du.' + (live.length ? ' ' + live[0] + ' wohnt bei dir.' : beds ? ' Im Gästezimmer ist noch Platz.' : '') : houseText(id);
  let up = '';
  if (u) {
    const nb = bdef(u.to), ok = canPay(u.cost);
    up = `<h3>Ausbauen</h3><div class="row"${ok ? '' : ' style="opacity:.55"'}>${bimg(nb, 56)}<span class="nm">${nb.n}<small>${u.d}</small><small>${costHtml(u.cost)}</small></span><button class="btn small" data-act="up:${id}" ${ok ? '' : 'disabled'}>Ausbauen</button></div>`;
  } else up = '<p>Dieses Haus ist schon ganz ausgebaut.</p>';
  openPanel(`<h2>${b.n}</h2><div class="row">${bimg(b, 56)}<span class="nm">${esc(who)}${beds ? `<small>Platz für ${beds} Bewohner.</small>` : ''}</span></div>
    ${up}<p>Du hast: <b>${S.wood} Holz</b>, <b>${S.bretter || 0} Bretter</b>, <b>${S.stone} Stein</b>, <b>${S.brick} Ziegel</b>, <b>${S.money} Taler</b>.</p>${abrissKnopf(id)}`);
}
for (const k of ['home', 'home2', 'haus', 'steinhaus']) OPEN[k] = o => openHouse(o);

function upgradeHouse(id) {
  const k = S.build[id], u = UPGRADES[k], o = VOBJ.find(v => v.id === id);
  if (!u || !o || VP.act || !canPay(u.cost)) return;
  pay(u.cost); S.build[id] = u.to; S.stats.up = (S.stats.up || 0) + 1; dirty = true;
  $('#panel').hidden = true; hud();
  VP.act = {type: 'build', o, b: bdef(u.to), t: 0, dur: BUILD_TIME, dust: 0, up: true};
}
function upAct(a) {
  if (!a.startsWith('up:')) return false;
  upgradeHouse(a.slice(3)); return true;
}
