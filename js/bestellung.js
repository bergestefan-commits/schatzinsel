/* Schatzinsel – 3.10 Bestellungen: Ab Stufe 4 (Dorf) legt ein Schiff am Südstrand an und bestellt Waren.
   Vor der Burg ein kleiner Auftrag, danach bis zu zwei (auch mittlere und große). Neue Aufträge kommen am nächsten Spieltag.
   Frist: ORDER_DAYS Spieltage (gezählt werden nur Tage, an denen gespielt wird). Belohnung: Warenwert + 50 % und 1 bis 3 Sterne.
   Abgelaufen oder abgelehnt: Schon Geliefertes wird zum Händlerpreis bezahlt, sonst passiert nichts.
   Gespeichert: S.orders = [{id, size, from, need: {ding: n}, got: {ding: n}, days}], S.orderDay (letzter gezählter Spieltag), S.sterne.
   Wird als normales Skript geladen (nach werkstatt.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
const ORDER_DAYS = 3, ORDER_PLUS = 1.5;
const ORDER_SIZES = [{n: 'Kleiner Auftrag', wert: 150}, {n: 'Mittlerer Auftrag', wert: 300}, {n: 'Großer Auftrag', wert: 500}];
const ORDER_FROM = ['Ritter Kunibert', 'Kapitänin Frieda', 'Graf Balduin', 'Die Königin', 'Seefahrer Hannes', 'Burgfräulein Adele'];
/* Höchstmenge pro Auftrag, damit alles in der Frist zu schaffen ist */
const ORDER_MAX = {salz: 15, kohle: 10, eisen: 10, gold: 3, rubin: 2, saphir: 2, smaragd: 2, diamant: 1, amethyst: 2,
  barren: 5, werkzeug: 2, kette: 2, ring: 2, diaring: 1, krone: 1, ziegel: 10, bretter: 10, essen: 20};

const orderPrice = k => ITEMS[k] ? ITEMS[k].p : k === 'essen' ? MATBUY.essen.p : warePrice(k);
const orderName = k => k === 'essen' ? 'Brot' : wareName(k);
/* Was kann gerade auf der Insel entstehen? Nur das wird bestellt. */
function orderCan(k) {
  const has = b => Object.values(S.build).includes(b), mit = job => S.folk.some(f => f.job === job);
  const need = {salz: 0, kohle: 1, eisen: 1, gold: 2, rubin: 3, saphir: 3, smaragd: 3, diamant: 4}[k];
  if (need != null) return S.pick >= need;
  if (k === 'amethyst') return !!S.spreng && S.pick >= 4;
  if (k === 'barren') return has('eisenhuette') && mit('huette');
  if (k === 'werkzeug') return orderCan('barren') && has('schmiede') && mit('schmied');
  if (k === 'krone') return has('goldschmiede') && S.folk.some(f => f.job === 'gold' && f.skill);
  if (['kette', 'ring', 'diaring'].includes(k)) return has('goldschmiede') && mit('gold');
  if (k === 'ziegel') return has('ziegelei');
  if (k === 'bretter') return has('saegewerk') && mit('saeger');
  if (k === 'essen') return S.folk.some(f => JOBS[f.job] && JOBS[f.job].food);
  return false;
}
const orderValue = o => Object.entries(o).reduce((a, [k, n]) => a + n * orderPrice(k), 0);
const orderLohn = o => Math.round(orderValue(o.need) * ORDER_PLUS / 5) * 5;

/* Bis zu 3 verschiedene Waren, zusammen etwa so viel wert wie die Größe vorgibt */
function orderGoods(size) {
  const pool = Object.keys(ORDER_MAX).filter(orderCan), ziel = ORDER_SIZES[size].wert, need = {};
  for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  /* Große Aufträge verlangen oft etwas, das nur du selbst graben kannst */
  if (size === 2 && pool.includes('amethyst') && Math.random() < .5) pool.unshift(...pool.splice(pool.indexOf('amethyst'), 1));
  let wert = 0;
  for (const k of pool) {
    if (wert >= ziel * .85 || Object.keys(need).length >= 3) break;
    const p = orderPrice(k), n = Math.min(ORDER_MAX[k], Math.max(1, Math.round((ziel - wert) / (3 - Object.keys(need).length) / p)));
    if (wert + n * p > ziel * 1.4) continue;
    need[k] = n; wert += n * p;
  }
  /* noch zu wenig: die Mengen bis zur Höchstmenge erhöhen */
  for (let mehr = true; mehr && wert < ziel * .85;) {
    mehr = false;
    for (const k in need) if (wert < ziel * .85 && need[k] < ORDER_MAX[k] && wert + orderPrice(k) <= ziel * 1.4) { need[k]++; wert += orderPrice(k); mehr = true; }
  }
  return need;
}
function orderNew(size) {
  let need = orderGoods(size);
  while (size > 0 && orderValue(need) < ORDER_SIZES[size].wert * .6) need = orderGoods(--size);   /* noch nicht genug Werkstätten */
  if (!Object.keys(need).length) return null;
  const used = S.orders.map(o => o.from), from = ORDER_FROM.filter(n => !used.includes(n));
  return {id: newId(), size, from: from[(Math.random() * from.length) | 0], need, got: {}, days: ORDER_DAYS};
}
const orderSlots = () => stageOf() < 4 ? 0 : castleDone() ? 2 : 1;
function orderFill() {
  let neu = 0;
  while (S.orders.length < orderSlots()) {
    const size = !castleDone() ? 0 : S.orders.some(o => o.size === 2) ? (Math.random() < .5 ? 0 : 1) : Math.random() < .5 ? 1 : 2;
    const o = orderNew(size); if (!o) break;
    S.orders.push(o); neu++;
  }
  return neu;
}
/* Was schon geliefert ist, wird zum Händlerpreis bezahlt */
function orderCancel(o) {
  const taler = orderValue(o.got);
  if (taler) { S.money += taler; buche('bestellung', taler); }
  S.orders.splice(S.orders.indexOf(o), 1); dirty = true;
  return taler;
}
/* Einmal pro Bild: erstes Schiff ab dem Dorf, danach am neuen Spieltag Fristen zählen und neue Aufträge holen */
function stepOrders() {
  if (!S.orders) { S.orders = []; S.sterne = 0; S.orderDay = ''; }
  if (stageOf() < 4 || !$('#panel').hidden || S.orderDay === today()) return;
  const erster = !S.orderDay, alt = [];
  S.orderDay = today(); dirty = true;
  for (const o of [...S.orders]) if (--o.days <= 0) { const t = orderCancel(o); alt.push(o.from + (t ? ' zahlt ' + t + ' Taler für das Gelieferte' : ' ist weitergefahren')); }
  const neu = orderFill();
  if (neu) { SHIP.t = 0; toast(erster ? 'Ein Handelsschiff liegt am Südstrand! Tippe darauf und sieh dir die Bestellung an.' : 'Am Südstrand wartet eine neue Bestellung!'); }
  else if (alt.length) toast('Zu spät: ' + alt.join(', ') + '.');
}

/* ---------- Liefern ---------- */
const orderHave = k => k === 'essen' ? S.food : k === 'ziegel' ? S.brick : k === 'bretter' ? S.bretter || 0 : (S.inv[k] || 0) + (S.store[k] || 0) + (S.chest[k] || 0);
const orderRest = (o, k) => o.need[k] - (o.got[k] || 0);
function orderTake(k, n) {
  if (k === 'essen') S.food -= n; else if (k === 'ziegel') S.brick -= n; else if (k === 'bretter') S.bretter -= n;
  else for (const box of [S.inv, S.chest, S.store]) { const t = Math.min(n, box[k] || 0); if (t) { box[k] -= t; n -= t; if (!box[k]) delete box[k]; } }
}
function orderDeliver(o) {
  let n = 0;
  for (const k in o.need) {
    const t = Math.min(orderRest(o, k), orderHave(k)); if (!t) continue;
    orderTake(k, t); o.got[k] = (o.got[k] || 0) + t; zaehle(k, 'h', t); n += t;
  }
  if (!n) return;
  dirty = true;
  if (Object.keys(o.need).every(k => !orderRest(o, k))) {
    const taler = orderLohn(o), sterne = o.size + 1;
    S.money += taler; buche('bestellung', taler); S.sterne += sterne; S.stats.orders = (S.stats.orders || 0) + 1;
    S.orders.splice(S.orders.indexOf(o), 1); confetti();
    toast(o.from + ' freut sich! +' + taler + ' Taler und ' + sterne + (sterne > 1 ? ' Sterne.' : ' Stern.'));
  } else toast('Eingeladen! Den Rest kannst du später bringen.');
  checkTasks(); hud();
}
/* 3.9/3.10: Was noch bestellt ist, verkaufen die Händlergehilfen nicht */
function orderReserve(out) {
  for (const o of S.orders || []) for (const k in o.need) if (orderRest(o, k) > 0) out[k] = (out[k] || 0) + orderRest(o, k);
  return out;
}

/* ---------- Fenster ---------- */
const starSvg = (s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true" style="vertical-align:-3px"><path d="M14 3L17.4 10.2L25 11.2L19.4 16.6L20.8 24.4L14 20.6L7.2 24.4L8.6 16.6L3 11.2L10.6 10.2Z" fill="#ffcc33" stroke="#2a1d12" stroke-width="2" stroke-linejoin="round"/></svg>`;
const orderIcon = k => ITEMS[k] ? itemSvg(k) : blobSvg((dingInfo(k) || {c: '#b07a45'}).c);
let orderAsk = '';   /* Ablehnen erst beim zweiten Tippen */
function openOrders() {
  const karten = (S.orders || []).map(o => {
    const rows = Object.keys(o.need).map(k => {
      const got = o.got[k] || 0, da = orderHave(k), fertig = !orderRest(o, k);
      return `<div class="task"><span class="dot ${fertig ? 'ok' : ''}">${fertig ? '✓' : ''}</span><span style="flex:1">${orderIcon(k)} ${o.need[k]} × ${orderName(k)}<small>${fertig ? 'Ist an Bord.' : 'An Bord: ' + got + ' · Du hast: ' + da}</small></span></div>`;
    }).join('');
    const kann = Object.keys(o.need).some(k => orderRest(o, k) && orderHave(k));
    const lohn = orderLohn(o), frist = o.days > 1 ? 'Noch ' + o.days + ' Spieltage' : 'Nur noch heute';
    return `<h3>${o.from}</h3><p>${ORDER_SIZES[o.size].n}. ${frist}.<br>Belohnung: <b>${lohn} Taler</b> und ${starSvg().repeat(o.size + 1)}</p>${rows}
      <button class="btn small" data-act="order:${o.id}" ${kann ? '' : 'disabled'}>Einladen</button>
      <button class="btn small soft" data-act="ordernein:${o.id}">${orderAsk === o.id ? 'Wirklich ablehnen?' : 'Ablehnen'}</button>`;
  }).join('');
  openPanel(`<h2>Handelsschiff</h2><p>Du hast ${starSvg()} <b>${S.sterne || 0} Sterne</b>.</p>
    ${karten || '<p>Alles geliefert! Am nächsten Spieltag kommt eine neue Bestellung.</p>'}`);
}
function orderAct(a) {
  if (!a.startsWith('order')) return false;
  const [cmd, id] = a.split(':'), o = S.orders.find(x => x.id === id);
  if (o && cmd === 'order') orderDeliver(o);
  if (o && cmd === 'ordernein') {
    if (orderAsk !== id) { orderAsk = id; openOrders(); return true; }
    const t = orderCancel(o);
    toast(t ? o.from + ' zahlt ' + t + ' Taler für das Gelieferte.' : 'Abgelehnt. Bald kommt eine neue Bestellung.'); hud();
  }
  orderAsk = ''; openOrders();
  return true;
}

/* Kurzer Überblick in der Aufgaben-Liste; geliefert wird nur am Schiff */
function orderSummary() {
  if (!shipOn()) return '';
  return '<h3>Bestellungen am Südstrand</h3>' + S.orders.map(o => `<p><b>${o.from}</b> (${o.days > 1 ? 'noch ' + o.days + ' Spieltage' : 'nur noch heute'}): ${Object.keys(o.need).map(k => o.need[k] + ' ' + orderName(k)).join(', ')}</p>`).join('');
}

/* ---------- Schiff am Strand ---------- */
const SHIP = {t: 9};   /* Sekunden seit der Ankunft, für das Heransegeln */
const shipOn = () => !!(S.orders && S.orders.length);
/* Anlegestelle neben der Stelle, an der das Boot mit neuen Bewohnern anlegt */
let shipSpot = null;
function shipPlace() {
  if (hafenStufe()) return [HAFEN.x, HAFEN.y];   /* 5.6: am eigenen Steg */
  if (shipSpot && vwalk(shipSpot[0], shipSpot[1])) return shipSpot;
  const [lx] = landing(), prev = vbfs();
  let best = null;
  for (let x = 3; x <= 15; x++) for (let y = OLDVH - 1; y > 0; y--) {
    if (!vland(x, y)) continue;
    const d = Math.abs(x - (lx + 3));
    if (vwalk(x, y) && !vland(x, y + 1) && !vland(x, y + 2) && vpath(prev, x, y) && Math.abs(x - lx) >= 2 && (!best || d < Math.abs(best[0] - (lx + 3)))) best = [x, y];
    break;
  }
  return (shipSpot = best || landing());
}
/* Fußpunkt des Schiffs in Dorf-Feldern */
function shipPos() {
  const [x, y] = shipPlace(), f = Math.max(0, 1 - SHIP.t / 4), [sx, sy] = hafenStufe() ? hafenLiegeplatz() : [x + .5, y + 1.55];
  return [sx, sy + f * f * 6];
}
function drawShip(sc) {
  const [sx, sy] = shipPos(), s = sc * 1.3;
  const cx = sx * TS - cam.ix, cy = sy * TS - cam.iy + Math.sin(clock * 2) * 2 * sc;
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx, cy + 2 * sc, 52 * sc, 9 * sc, 0, 0, Math.PI * 2); g.fill();
  if (!gebBoat(cx, cy, s, null)) {
    g.lineWidth = 2.5 * sc; g.strokeStyle = INK;
    g.fillStyle = '#8a5a34'; g.beginPath(); g.moveTo(cx - 46 * sc, cy - 20 * sc); g.lineTo(cx + 46 * sc, cy - 20 * sc); g.lineTo(cx + 30 * sc, cy); g.lineTo(cx - 30 * sc, cy); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fbf3e2'; g.fillRect(cx - 4 * sc, cy - 84 * sc, 34 * sc, 46 * sc); g.strokeRect(cx - 4 * sc, cy - 84 * sc, 34 * sc, 46 * sc);
  }
  /* Schild mit Stern: hier gibt es eine Bestellung */
  const bx = cx, by = cy - 112 * sc + Math.sin(clock * 4) * 3 * sc, r = 17 * sc;
  g.lineWidth = 2.5 * sc; g.strokeStyle = INK; g.fillStyle = '#fbf3e2';
  circle(bx, by, r); g.stroke();
  g.fillStyle = '#ffcc33'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .34 : r * .74; g.lineTo(bx + Math.cos(a) * q, by + Math.sin(a) * q); }
  g.closePath(); g.fill(); g.stroke();
}
/* Schiff angetippt? Dann läuft die Figur zum Strand und öffnet die Bestellung. */
function shipTap(sx, sy) {
  if (!shipOn() || buildMode) return false;
  const [x, y] = shipPos(), px = x * TS - cam.ix, py = y * TS - cam.iy;
  if (Math.abs(sx - px) > TS * 1.1 || sy < py - TS * 2.1 || sy > py + TS * .3) return false;
  const [lx, ly] = shipPlace(), p = vpath(vbfs(), lx, ly);
  if (!p) return false;
  VP.path = p; VP.pending = {type: 'ship', o: {x: lx, y: ly, w: 1}}; cam.follow = true;
  return true;
}
