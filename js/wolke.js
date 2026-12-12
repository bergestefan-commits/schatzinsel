/* Schatzinsel – Spielstände zusätzlich in Supabase sichern. Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Das Spiel speichert immer zuerst auf dem Gerät. Ist ein Elternteil angemeldet und Internet da, wird zusätzlich in die Cloud kopiert.
   Ohne Internet läuft alles weiter; was noch fehlt, wird beim nächsten Mal nachgeholt (Liste WQ.offen).
   Kein Zusatz-Paket: Anmeldung (/auth/v1) und Tabelle "spieler" (/rest/v1) werden direkt per fetch angesprochen. */
const SKEY = KEY + '-eltern', QKEY = KEY + '-wolke';
const wolkeAn = () => !!(WOLKE.url && WOLKE.key);
let SESSION = null, WQ = {offen: [], weg: []}, wolkeZeit = 0, wolkeFehler = '', wolkeLaeuft = false, refreshing = null;
try { SESSION = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) {}
try { WQ = Object.assign({offen: [], weg: []}, JSON.parse(localStorage.getItem(QKEY) || '{}')); } catch (e) {}
const wqSave = () => { try { localStorage.setItem(QKEY, JSON.stringify(WQ)); } catch (e) {} };
/* Spieler hat sich geändert und muss in die Cloud */
function wolkeMerken(id) { if (!WQ.offen.includes(id)) { WQ.offen.push(id); wqSave(); } }
/* Spieler wurde gelöscht: auch in der Cloud löschen */
function wolkeVergessen(id) { WQ.offen = WQ.offen.filter(x => x !== id); if (!WQ.weg.includes(id)) WQ.weg.push(id); wqSave(); }

async function api(path, opt = {}) {
  const h = Object.assign({apikey: WOLKE.key, 'Content-Type': 'application/json'}, opt.headers || {});
  if (opt.auth !== false) { const t = await token(); if (!t) throw new Error('Nicht angemeldet'); h.Authorization = 'Bearer ' + t; }
  const r = await fetch(WOLKE.url.replace(/\/+$/, '') + path, {method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, keepalive: !!opt.keepalive});
  const txt = await r.text(); let j = null;
  try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!r.ok) { const err = new Error((j && (j.error_description || j.msg || j.message)) || ('Fehler ' + r.status)); err.status = r.status; throw err; }
  return j;
}
function setSession(j) {
  SESSION = j ? {access: j.access_token, refresh: j.refresh_token, exp: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    email: (j.user && j.user.email) || (SESSION && SESSION.email) || ''} : null;
  try { if (SESSION) localStorage.setItem(SKEY, JSON.stringify(SESSION)); else localStorage.removeItem(SKEY); } catch (e) {}
}
/* Gültiger Zugangsschlüssel; läuft er bald ab, wird er erneuert. Fehlt das Internet, bleibt man trotzdem angemeldet. */
async function token() {
  if (!SESSION) return null;
  if (SESSION.exp - 60 > Date.now() / 1000) return SESSION.access;
  if (!refreshing) refreshing = api('/auth/v1/token?grant_type=refresh_token', {method: 'POST', auth: false, body: {refresh_token: SESSION.refresh}})
    .then(setSession, e => { if (e.status >= 400 && e.status < 500) setSession(null); throw e; })
    .finally(() => { refreshing = null; });
  await refreshing;
  return SESSION && SESSION.access;
}
async function wolkeAnmelden(email, pw) {
  setSession(await api('/auth/v1/token?grant_type=password', {method: 'POST', auth: false, body: {email, password: pw}}));
  for (const p of PLAYERS) wolkeMerken(p.id);
  await wolkeAbgleich();
}
/* Passwort des angemeldeten Eltern-Kontos prüfen (für Eltern-PIN festlegen oder vergessen) */
async function pruefePasswort(pw) {
  setSession(await api('/auth/v1/token?grant_type=password', {method: 'POST', auth: false, body: {email: SESSION.email, password: pw}}));
}
function wolkeAbmelden() {
  const s = SESSION; setSession(null); wolkeZeit = 0;
  if (s) fetch(WOLKE.url.replace(/\/+$/, '') + '/auth/v1/logout', {method: 'POST', headers: {apikey: WOLKE.key, Authorization: 'Bearer ' + s.access}}).catch(() => {});
}

const lesen = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const schreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
/* Zeitpunkt der letzten PIN-Änderung; PINs von vor diesem Feld zählen als 1 */
const pinZeit = p => p.pinT || (p.pin ? 1 : 0);
const aktiv = id => ME && ME.id === id && !picking;
/* Eine Zeile der Tabelle "spieler": Vorname, Minuten pro Tag, Spielstand und heutige Spielzeit */
function zeile(p) {
  const r = {id: p.id, name: p.name, minuten: p.min, updated_at: new Date().toISOString()};
  const st = aktiv(p.id) && S ? S : lesen(KEY + ':' + p.id), tg = aktiv(p.id) ? DAY : lesen(DAYKEY + ':' + p.id);
  if (st) r.stand = st;
  /* Spieltage und PIN-Hash (nie die PIN selbst) reisen im Feld "tag" mit (kein eigenes Feld in der Tabelle nötig) */
  if (tg || p.tage || p.pin || p.pinT) r.tag = Object.assign({}, tg || {}, {tage: p.tage || null, pin: p.pin || null, pinT: pinZeit(p)});
  return r;
}
async function hochladen(p, keepalive) {
  await api('/rest/v1/spieler?on_conflict=id', {method: 'POST', keepalive, headers: {Prefer: 'resolution=merge-duplicates,return=minimal'}, body: zeile(p)});
  await statHoch(p, keepalive);
}

/* 2.15: Statistik in eigener Tabelle "statistik", eine Zeile pro Spieler, Spiel (4.22) und Tag. Im Spiel stehen nur die letzten 7 Tage (S.konto, S.waren),
   in der Cloud bleibt jeder Tag. Hochgeladen werden die Tage, die das Gerät kennt. Beim Abgleich werden die Zahlen von anderen Geräten
   dazugenommen: pro Tag und Sorte gilt die größere Zahl, damit nichts verloren geht, wenn der Spielstand eines anderen Geräts gewinnt.
   Fehlt die Tabelle noch (supabase/schema.sql nicht neu ausgeführt), läuft der Rest der Sicherung trotzdem. */
const isoTag = d => d.split('-').map((x, i) => i ? x.padStart(2, '0') : x).join('-');
const spielTag = d => d.split('-').map(Number).join('-');
let statFehler = '';
const statStand = id => aktiv(id) && S ? S : lesen(KEY + ':' + id);
function statZeilen(p) {
  const st = statStand(p.id); if (!st) return [];
  const tage = new Set([...Object.keys(st.konto || {}), ...Object.keys(st.waren || {})]);
  return [...tage].map(d => ({spieler: p.id, spiel: spielId(st, p.id), tag: isoTag(d), taler: (st.konto || {})[d] || {}, dinge: (st.waren || {})[d] || {}, updated_at: new Date().toISOString()}));
}
async function statHoch(p, keepalive) {
  const rows = statZeilen(p); if (!rows.length) return;
  try { await api('/rest/v1/statistik?on_conflict=spieler,spiel,tag', {method: 'POST', keepalive, headers: {Prefer: 'resolution=merge-duplicates,return=minimal'}, body: rows}); statFehler = ''; }
  catch (e) { statFehler = 'Statistik: ' + (e.message || 'Fehler') + (e.status === 404 ? ' (supabase/schema.sql noch einmal ausführen)' : ''); }
}
/* Größere Zahl gewinnt, je Tag und Sorte (Dinge: je Ding und Art). Gibt true zurück, wenn sich lokal etwas geändert hat. */
function statMischen(st, r) {
  const d = spielTag(r.tag); let neu = false;
  const max = (ziel, quelle) => { for (const k in quelle) { if (quelle[k] && typeof quelle[k] === 'object') max(ziel[k] || (ziel[k] = {}), quelle[k]); else if ((quelle[k] || 0) > (ziel[k] || 0)) { ziel[k] = quelle[k]; neu = true; } } };
  if (r.taler && Object.keys(r.taler).length) max((st.konto || (st.konto = {}))[d] || (st.konto[d] = {}), r.taler);
  if (r.dinge && Object.keys(r.dinge).length) max((st.waren || (st.waren = {}))[d] || (st.waren[d] = {}), r.dinge);
  return neu;
}
async function statRunter() {
  const ab = new Date(); ab.setDate(ab.getDate() - 6);
  let rows;
  try { rows = await api('/rest/v1/statistik?select=spieler,spiel,tag,taler,dinge&tag=gte.' + isoTag(ab.getFullYear() + '-' + (ab.getMonth() + 1) + '-' + ab.getDate())); }
  catch (e) { statFehler = 'Statistik: ' + (e.message || 'Fehler') + (e.status === 404 ? ' (supabase/schema.sql noch einmal ausführen)' : ''); return; }
  /* 4.22: Statistik gehört zu einem Spiel (r.spiel). Gemischt wird nur in genau dieses Spiel, laufend oder im Regal. */
  for (const r of rows || []) {
    if (aktiv(r.spieler) && spielId(S, r.spieler) === r.spiel) { if (statMischen(S, r)) dirty = true; continue; }
    const st = lesen(KEY + ':' + r.spieler);
    if (st && !aktiv(r.spieler) && spielId(st, r.spieler) === r.spiel) { if (statMischen(st, r)) schreiben(KEY + ':' + r.spieler, st); continue; }
    const ab = regal(r.spieler).some(e => e.id === r.spiel) && lesen(spielKey(r.spiel));
    if (ab && statMischen(ab, r)) schreiben(spielKey(r.spiel), ab);
  }
}

/* Abgleich: Gelöschtes löschen, neue Spieler und weitergespielte Stände holen, Geändertes hochladen.
   Regel: Der Spielstand mit mehr Spielzeit gewinnt. Bei der heutigen Spielzeit zählt die größere Zahl. */
async function wolkeAbgleich() {
  if (!wolkeAn() || !SESSION || wolkeLaeuft || !navigator.onLine) return false;
  wolkeLaeuft = true;
  try {
    if (ME && S && !picking) save();
    for (const id of [...WQ.weg]) {
      await api('/rest/v1/spieler?id=eq.' + encodeURIComponent(id), {method: 'DELETE', headers: {Prefer: 'return=minimal'}});
      WQ.weg = WQ.weg.filter(x => x !== id); wqSave();
    }
    const rows = await api('/rest/v1/spieler?select=*&order=name');
    for (const r of rows || []) {
      let p = PLAYERS.find(x => x.id === r.id);
      if (!p) { p = {id: r.id, name: r.name, min: r.minuten}; PLAYERS.push(p); }
      else if (!WQ.offen.includes(r.id)) { p.name = r.name; p.min = r.minuten; }
      if (r.tag && 'tage' in r.tag && !WQ.offen.includes(r.id)) { if (Array.isArray(r.tag.tage)) p.tage = r.tag.tage; else delete p.tage; }
      /* PIN: Cloud gilt, außer hier wurde gerade etwas geändert. Kennt die Cloud die PIN noch nicht (Stand vor diesem Update), wird sie hochgeladen. */
      /* PIN: Die jüngere Änderung (Festlegen oder Entfernen, Zeit pinT) gewinnt. Ein Gerät, das die PIN nie kannte (pinT 0), löscht sie nie. */
      const cz = r.tag ? (r.tag.pinT || (r.tag.pin && r.tag.pin.hash ? 1 : 0)) : 0, lz = pinZeit(p);
      if (cz > lz) { if (r.tag.pin && r.tag.pin.hash) p.pin = r.tag.pin; else delete p.pin; p.pinT = cz; }
      else if (lz > cz || (p.pin && !(r.tag && r.tag.pin))) wolkeMerken(r.id);
      if (aktiv(r.id)) { DAY_LIMIT = p.min * 60; if (r.tag && r.tag.date === DAY.date && r.tag.played > DAY.played) DAY.played = r.tag.played; laufendMischen(r.id, r.stand, S); continue; }
      const st = lesen(KEY + ':' + r.id), lm = laufendMischen(r.id, r.stand, st);   /* 4.21: anderes Spiel in der Cloud? siehe spiele.js */
      if (r.stand && (lm === 'neu' || (lm && (!st || (r.stand.time || 0) > (st.time || 0) + 1)))) schreiben(KEY + ':' + r.id, r.stand);
      const tg = lesen(DAYKEY + ':' + r.id);
      if (r.tag && r.tag.date === today() && (!tg || tg.date !== r.tag.date || r.tag.played > tg.played)) schreiben(DAYKEY + ':' + r.id, r.tag);
    }
    savePlayers();
    await statRunter();
    for (const id of [...WQ.offen]) {
      WQ.offen = WQ.offen.filter(x => x !== id); wqSave();
      const p = PLAYERS.find(x => x.id === id); if (!p) continue;
      try { await hochladen(p); } catch (e) { wolkeMerken(id); throw e; }
    }
    await spieleAbgleich();
    wolkeZeit = Date.now(); wolkeFehler = statFehler || spFehler;
    return true;
  } catch (e) {
    wolkeFehler = SESSION ? (e.message || 'Keine Verbindung') : 'Bitte neu anmelden.';
    return false;
  } finally { wolkeLaeuft = false; }
}
/* Beim Weglegen des iPads: aktuellen Spieler schnell noch hochladen (nur wenn kein neuer Schlüssel nötig ist) */
function wolkeSchnell() {
  if (!wolkeAn() || !SESSION || !ME || SESSION.exp - 60 < Date.now() / 1000 || !navigator.onLine) return;
  hochladen(ME, true).then(() => { WQ.offen = WQ.offen.filter(x => x !== ME.id); wqSave(); wolkeZeit = Date.now(); }, () => {});
}
setInterval(() => { if (WQ.offen.length || WQ.weg.length || WQ.spOffen.length || WQ.spWeg.length) wolkeAbgleich(); }, 60000);
addEventListener('online', () => wolkeAbgleich());
