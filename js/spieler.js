/* Schatzinsel – mehrere Spieler auf einem iPad (z. B. Moritz und Clara): Auswahl beim Start (neue Spieler nur im Eltern-Bereich), je eigener Spielstand und eigene Minuten pro Tag,
   dazu der Eltern-Bereich (Namen, Minuten, Cloud-Anmeldung). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Gespeichert wird pro Spieler unter KEY + ':' + id und DAYKEY + ':' + id. Es werden nur Vornamen gespeichert. */
const PKEY = KEY + '-spieler', MAXPLAYERS = 6, MINUTES = [0, 10, 15, 20, 30, 45, 60, 90, 120, 180];
const minLabel = m => !m ? 'heute nicht' : m < 60 ? m + ' Minuten' : m === 60 ? '1 Stunde' : (m / 60).toString().replace('.', ',') + ' Stunden';
let PLAYERS = [], fromGame = false, frei = null; /* frei = id des Spielers, dessen PIN gerade eingegeben wurde */
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 20);
function loadPlayers() { PLAYERS = []; try { PLAYERS = JSON.parse(localStorage.getItem(PKEY) || '[]'); } catch (e) {} if (!Array.isArray(PLAYERS)) PLAYERS = []; }
function savePlayers() { try { localStorage.setItem(PKEY, JSON.stringify(PLAYERS)); } catch (e) {} }
const newId = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
function addPlayer(name) { const p = {id: newId(), name, min: 15}; PLAYERS.push(p); savePlayers(); wolkeMerken(p.id); return p; }
/* Spielstand von vor den Spielerprofilen: gehört Moritz. Die alte Kopie bleibt zur Sicherheit liegen. */
function takeOldSave() {
  if (PLAYERS.length) return;
  let old = null; try { old = localStorage.getItem(KEY); } catch (e) {}
  if (!old) return;
  const p = addPlayer('Moritz');
  try { localStorage.setItem(KEY + ':' + p.id, old); const d = localStorage.getItem(DAYKEY); if (d) localStorage.setItem(DAYKEY + ':' + p.id, d); } catch (e) {}
}
const dayOf = p => { const d = lesen(DAYKEY + ':' + p.id); return d && d.date === today() ? d.played : 0; };
/* Spieltage: p.tage = 7 Häkchen Montag bis Sonntag (fehlt = jeden Tag). An anderen Tagen wird nicht gespielt. */
const WTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], WTAGLANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const wtag = (d = new Date()) => (d.getDay() + 6) % 7;
const tagErlaubt = (p, i = wtag()) => !Array.isArray(p.tage) || !!p.tage[i];
function naechsterSpieltag(p) {
  if (!Array.isArray(p.tage) || !p.tage.some(Boolean)) return null;
  for (let k = 1; k <= 7; k++) { const i = (wtag() + k) % 7; if (p.tage[i]) return k === 1 ? 'morgen' : 'am ' + WTAGLANG[i]; }
  return null;
}
const minsLeft = p => tagErlaubt(p) ? Math.max(0, Math.ceil((p.min * 60 - dayOf(p)) / 60)) : 0;

function pause() {
  if (ME && S && !picking) save();
  picking = true;
  if (S) { P.path = []; P.pending = null; P.act = null; VP.path = []; VP.pending = null; VP.act = null; buildMode = false; site = null; rebuildObjs(); }
}
function openPicker() {
  pause(); fromGame = false; frei = null;
  showPicker();
  wolkeAbgleich().then(ok => { if (ok && picking && $('#whoList')) showPicker(); });
}
function showPicker() {
  const list = PLAYERS.map(p => { const m = minsLeft(p);
    return `<button class="btn who" data-who="${esc(p.id)}"><b>${esc(p.name)}</b><small>${!tagErlaubt(p) ? 'Heute kein Spieltag' : m ? 'Heute noch ' + m + ' Min.' : 'Schläft bis morgen'}${p.pin ? ' · mit PIN' : ''}</small></button>`; }).join('');
  openPanel(`<h2>Wer spielt?</h2>${PLAYERS.length ? '<p>Tippe auf deinen Namen. Neue Spieler legen Mama oder Papa unter „Für Eltern“ an.</p>' : '<p>Hier gibt es noch keine Spieler. Mama oder Papa legen dich unter „Für Eltern“ an.</p>'}
    <div class="whos" id="whoList">${list}</div>
    <p style="margin-top:18px"><button class="btn small soft" data-act="eltern">Für Eltern</button></p>`);
  $('#close').hidden = true;
}
function openKeinSpieltag(p) {
  const n = naechsterSpieltag(p);
  openPanel(`<h2>Heute ist frei, ${esc(p.name)}!</h2><p>Heute ist kein Spieltag auf der Schatzinsel.</p>
    <p>${n ? 'Der nächste Spieltag ist ' + n + '.' : 'Frag Mama oder Papa, wann du wieder spielen darfst.'}</p>
    <p style="margin-top:14px"><button class="btn small soft" data-act="who">Zurück</button></p>`);
  $('#close').hidden = true;
}
function playAs(p) {
  /* Ein Spieler mit PIN kommt nur hinein, wenn seine PIN eingegeben wurde – egal über welchen Knopf (Zurück, Fertig, Gute-Nacht-Tafel …) */
  if (p.pin && frei !== p.id) return openPlayerPin(p);
  if (!tagErlaubt(p)) return openKeinSpieltag(p);
  ME = p; DAY_LIMIT = p.min * 60; warned = 0;
  DAY = {date: today(), played: dayOf(p)};
  load(); checkTasks(); hud();
  picking = false; $('#close').hidden = false; $('#panel').hidden = true;
  toast('Hallo ' + p.name + '!'); $('#btnWho').textContent = p.name + ' abmelden';
  if (asleep()) openSleep(); else if (!S.intro) openIntro();
  startLoop();
}

/* Eltern-Bereich aus dem Menü: danach geht es mit demselben Spieler weiter */
function openParentsFromGame() { pause(); fromGame = true; openGate(); }
function back() { const p = fromGame && ME && PLAYERS.find(x => x.id === ME.id); if (p) playAs(p); else openPicker(); }
/* Eltern-Bereich: geschützt mit einer Eltern-PIN (4 bis 8 Ziffern). Gespeichert wird nur ein Hash (SHA-256 mit Salz) auf diesem Gerät.
   Festlegen und "PIN vergessen?" gehen nur mit dem Passwort des Eltern-Kontos. Nach 3 falschen Versuchen 1 Minute Pause (überlebt Neuladen). */
const PINKEY = KEY + '-pin', LOCKKEY = KEY + '-pin-sperre';
const pinData = () => lesen(PINKEY);
const pinOk = p => /^\d{4,8}$/.test(p);
async function pinHash(pin, salt) {
  const txt = salt + ':' + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let h = 2166136261; for (let i = 0; i < 2000; i++) for (const c of txt) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return 'f' + h.toString(16);
}
async function setPin(pin) { const salt = newId(); schreiben(PINKEY, {salt, hash: await pinHash(pin, salt)}); schreiben(LOCKKEY, {tries: 0, until: 0}); }
const pinLock = () => Object.assign({tries: 0, until: 0}, lesen(LOCKKEY));
const msgP = msg => msg ? `<p><b>${esc(msg)}</b></p>` : '';
const backBtn = '<p style="margin-top:14px"><button class="btn small soft" data-act="back">Zurück</button></p>';
const pinIn = (id, ph) => `<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="${ph}" autocomplete="off">`;
function openGate(msg) {
  if (!pinData()) return openPinSetup(msg, 'neu');
  openPanel(`<h2>Für Eltern</h2>${msgP(msg)}<p>Bitte die Eltern-PIN eingeben.</p>
    <div class="newwho">${pinIn('gateIn', 'PIN')}<button class="btn small" data-act="gate">Weiter</button></div>
    ${wolkeAn() ? '<p style="margin-top:12px"><button class="btn small soft" data-act="pinreset">PIN vergessen?</button></p>' : ''}${backBtn}`);
  $('#close').hidden = true;
}
/* mode: neu = erste PIN, vergessen = mit Passwort neu setzen, aendern = schon im Eltern-Bereich */
function openPinSetup(msg, mode) {
  let pw = '';
  if (mode !== 'aendern' && wolkeAn()) pw = SESSION
    ? `<p style="flex-basis:100%;margin:0">Zur Sicherheit das Passwort des Eltern-Kontos (${esc(SESSION.email)}) eingeben:</p><input id="pw" type="password" placeholder="Passwort" autocomplete="current-password">`
    : `<p style="flex-basis:100%;margin:0">Zur Sicherheit mit dem Eltern-Konto anmelden:</p><input id="mail" type="email" placeholder="E-Mail" autocomplete="username" autocapitalize="off"><input id="pw" type="password" placeholder="Passwort" autocomplete="current-password">`;
  openPanel(`<h2>${mode === 'neu' ? 'Eltern-PIN festlegen' : 'Neue Eltern-PIN'}</h2>${msgP(msg)}
    <p>Mit der PIN kommen nur Eltern in diesen Bereich. 4 bis 8 Ziffern, die die Kinder nicht kennen.</p>
    <div class="login">${pw}</div><div class="login" style="margin-top:10px">${pinIn('pin1', 'Neue PIN')}${pinIn('pin2', 'PIN wiederholen')}<button class="btn small" data-act="pinsave" data-mode="${mode}">Speichern</button></div>
    ${mode === 'aendern' ? '<p style="margin-top:14px"><button class="btn small soft" data-act="parents">Zurück</button></p>' : backBtn}`);
  $('#close').hidden = true;
}
async function checkPin() {
  const l = pinLock();
  if (Date.now() < l.until) return openGate('Zu oft falsch. Bitte noch ' + Math.ceil((l.until - Date.now()) / 1000) + ' Sekunden warten.');
  const d = pinData(), v = ($('#gateIn').value || '').trim();
  if (d && await pinHash(v, d.salt) === d.hash) { schreiben(LOCKKEY, {tries: 0, until: 0}); return openParents(); }
  l.tries++;
  if (l.tries >= 3) { l.tries = 0; l.until = Date.now() + 60000; }
  schreiben(LOCKKEY, l);
  openGate(l.until > Date.now() ? 'Zu oft falsch. Bitte 1 Minute warten.' : 'Die PIN stimmt nicht.');
}
async function savePin(b) {
  const mode = b.dataset.mode, p1 = $('#pin1').value.trim(), p2 = $('#pin2').value.trim();
  if (!pinOk(p1)) return toast('Die PIN braucht 4 bis 8 Ziffern.');
  if (p1 !== p2) return toast('Die beiden PINs sind verschieden.');
  if (mode !== 'aendern' && wolkeAn()) {
    b.disabled = true; b.textContent = 'Moment …';
    try { if (SESSION) await pruefePasswort($('#pw').value); else await wolkeAnmelden($('#mail').value.trim(), $('#pw').value); }
    catch (err) { return openPinSetup(err.status === 400 ? 'E-Mail oder Passwort stimmt nicht.' : 'Prüfen ging nicht: ' + (err.message || 'keine Verbindung'), mode); }
  }
  await setPin(p1);
  openParents('Die Eltern-PIN ist gespeichert.');
}
/* PIN pro Spieler (z. B. für das Spielerkonto eines Erwachsenen): wird nur im Eltern-Bereich festgelegt, als Hash im Spieler gespeichert
   und mit der Cloud abgeglichen, damit sie auf jedem Gerät gilt. Vergessen? Eltern-Bereich -> PIN entfernen.
   Wer die App verlässt oder das iPad sperrt, muss beim Zurückkommen die PIN wieder eingeben (sperren() in start.js). */
const plockKey = id => LOCKKEY + ':' + id;
function openPlayerPin(p, msg) {
  openPanel(`<h2>${esc(p.name)}</h2>${msgP(msg)}<p>Bitte die PIN von ${esc(p.name)} eingeben.</p>
    <div class="newwho">${pinIn('ppinIn', 'PIN')}<button class="btn small" data-act="ppin" data-id="${esc(p.id)}">Los geht's</button></div>
    <p style="margin-top:14px"><button class="btn small soft" data-act="who">Zurück</button></p>`);
  $('#close').hidden = true;
}
async function checkPlayerPin(id) {
  const p = PLAYERS.find(x => x.id === id); if (!p) return openPicker();
  const l = Object.assign({tries: 0, until: 0}, lesen(plockKey(id)));
  if (Date.now() < l.until) return openPlayerPin(p, 'Zu oft falsch. Bitte noch ' + Math.ceil((l.until - Date.now()) / 1000) + ' Sekunden warten.');
  if (!p.pin || await pinHash(($('#ppinIn').value || '').trim(), p.pin.salt) === p.pin.hash) { schreiben(plockKey(id), {tries: 0, until: 0}); frei = p.id; return playAs(p); }
  l.tries++; if (l.tries >= 3) { l.tries = 0; l.until = Date.now() + 60000; }
  schreiben(plockKey(id), l);
  openPlayerPin(p, l.until > Date.now() ? 'Zu oft falsch. Bitte 1 Minute warten.' : 'Die PIN stimmt nicht.');
}
function openSetPlayerPin(p) {
  openPanel(`<h2>PIN für ${esc(p.name)}</h2><p>Dann kann nur spielen, wer die PIN kennt. 4 bis 8 Ziffern.</p>
    <div class="login">${pinIn('pp1', 'Neue PIN')}${pinIn('pp2', 'PIN wiederholen')}<button class="btn small" data-act="psavepin" data-id="${esc(p.id)}">Speichern</button></div>
    <p style="margin-top:14px"><button class="btn small soft" data-act="parents">Zurück</button></p>`);
  $('#close').hidden = true;
}
async function savePlayerPin(id) {
  const p = PLAYERS.find(x => x.id === id), p1 = $('#pp1').value.trim(), p2 = $('#pp2').value.trim();
  if (!p) return openParents();
  if (!pinOk(p1)) return toast('Die PIN braucht 4 bis 8 Ziffern.');
  if (p1 !== p2) return toast('Die beiden PINs sind verschieden.');
  const salt = newId(); p.pin = {salt, hash: await pinHash(p1, salt)}; p.pinT = Date.now(); playerChanged(p); wolkeAbgleich();
  openParents('PIN für ' + p.name + ' gespeichert.');
}
function openParents(msg) {
  const opts = p => (MINUTES.includes(p.min) ? MINUTES : [...MINUTES, p.min].sort((a, b) => a - b)).map(m => `<option value="${m}"${m === p.min ? ' selected' : ''}>${minLabel(m)}</option>`).join('');
  const rows = PLAYERS.map(p => `<div class="row prow" data-pid="${esc(p.id)}"><input class="pname" value="${esc(p.name)}" maxlength="20">
    <select class="pmin">${opts(p)}</select><span class="sb"><button class="btn small soft" data-act="free">Zeit zurücksetzen</button><button class="btn small soft" data-act="psetpin">${p.pin ? 'PIN ändern' : 'PIN festlegen'}</button>${p.pin ? '<button class="btn small soft" data-act="pdelpin">PIN entfernen</button>' : ''}<button class="btn small soft" data-act="del">Löschen</button></span>
    <span class="tage">${WTAGE.map((t, i) => `<button class="tag${tagErlaubt(p, i) ? ' on' : ''}" data-act="ptag" data-i="${i}" aria-pressed="${tagErlaubt(p, i)}">${t}</button>`).join('')}</span>
    <span class="nm"><small>Heute gespielt: ${Math.floor(dayOf(p) / 60)} Min.${p.pin ? ' · Spielen nur mit PIN' : ''}</small></span></div>`).join('');
  let cloud;
  if (!wolkeAn()) cloud = '<p>Die Cloud-Speicherung ist noch nicht eingerichtet. Die Spielstände liegen nur auf diesem Gerät.</p>';
  else if (SESSION) cloud = `<p>Angemeldet als <b>${esc(SESSION.email)}</b>. ${wolkeZeit ? 'Zuletzt gesichert um ' + new Date(wolkeZeit).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}) + ' Uhr.' : 'Noch nicht gesichert.'}
    ${wolkeFehler ? '<br>Hinweis: ' + esc(wolkeFehler) : ''}</p><button class="btn small" data-act="sync">Jetzt sichern</button> <button class="btn small soft" data-act="logout">Abmelden</button>`;
  else cloud = `<p>Mit dem Eltern-Konto anmelden, dann werden alle Spielstände zusätzlich in der Cloud gesichert.</p>
    <div class="login"><input id="mail" type="email" placeholder="E-Mail" autocomplete="username" autocapitalize="off"><input id="pw" type="password" placeholder="Passwort" autocomplete="current-password">
    <button class="btn small" data-act="login">Anmelden</button></div>`;
  const add = PLAYERS.length < MAXPLAYERS ? `<h3>Neuer Spieler</h3><div class="newwho"><input id="newName" maxlength="20" placeholder="Vorname" autocomplete="off" autocapitalize="words"><button class="btn small" data-act="addwho">Anlegen</button></div>` : '';
  openPanel(`<h2>Für Eltern</h2>${msg ? `<p><b>${esc(msg)}</b></p>` : ''}<h3>Spieler, Minuten pro Tag und Spieltage</h3>${rows || '<p>Noch keine Spieler.</p>'}${add}
    <h3>Eltern-PIN</h3><button class="btn small soft" data-act="pinchange">PIN ändern</button>
    <h3>Cloud-Sicherung</h3>${cloud}<p style="margin-top:18px"><button class="btn small" data-act="back">Fertig</button></p>`);
  $('#close').hidden = true;
}
const rowPlayer = el => { const r = el.closest('[data-pid]'); return r && PLAYERS.find(p => p.id === r.dataset.pid); };
function playerChanged(p) { savePlayers(); wolkeMerken(p.id); }

$('#pbody').addEventListener('change', e => {
  const p = rowPlayer(e.target); if (!p) return;
  if (e.target.classList.contains('pname')) { const n = cleanName(e.target.value); if (n) p.name = n; e.target.value = p.name; }
  if (e.target.classList.contains('pmin')) p.min = +e.target.value;
  playerChanged(p);
});
$('#pbody').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const b = {newName: 'addwho', gateIn: 'gate', pw: 'login', pin2: 'pinsave', ppinIn: 'ppin', pp2: 'psavepin'}[e.target.id];
  const btn = b && $(`[data-act="${b}"]`);
  if (btn) { e.preventDefault(); btn.click(); }
});
$('#pbody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.who) { const p = PLAYERS.find(x => x.id === b.dataset.who); if (p) { frei = null; playAs(p); } return; }
  const a = b.dataset.act;
  if (a === 'who') openPicker();
  if (a === 'back') back();
  if (a === 'elternmenu') openParentsFromGame();
  if (a === 'addwho') {
    const n = cleanName($('#newName').value);
    if (!n) return toast('Bitte zuerst einen Vornamen eintragen.');
    if (PLAYERS.some(p => p.name.toLowerCase() === n.toLowerCase())) return toast('Diesen Namen gibt es schon.');
    if (PLAYERS.length >= MAXPLAYERS) return;
    addPlayer(n); wolkeAbgleich(); openParents(n + ' ist angelegt.');
  }
  if (a === 'eltern') openGate();
  if (a === 'gate') checkPin();
  if (a === 'ppin') checkPlayerPin(b.dataset.id);
  if (a === 'psetpin') openSetPlayerPin(rowPlayer(b));
  if (a === 'psavepin') savePlayerPin(b.dataset.id);
  if (a === 'ptag') {
    const p = rowPlayer(b), i = +b.dataset.i;
    p.tage = Array.isArray(p.tage) ? p.tage.slice() : [1, 1, 1, 1, 1, 1, 1].map(Boolean);
    p.tage[i] = !p.tage[i];
    if (p.tage.every(Boolean)) delete p.tage;
    playerChanged(p); b.classList.toggle('on', tagErlaubt(p, i)); b.setAttribute('aria-pressed', tagErlaubt(p, i));
    return;
  }
  if (a === 'pdelpin') { const p = rowPlayer(b); delete p.pin; p.pinT = Date.now(); playerChanged(p); wolkeAbgleich(); openParents('PIN für ' + p.name + ' entfernt.'); }
  if (a === 'pinreset') openPinSetup('', 'vergessen');
  if (a === 'pinchange') openPinSetup('', 'aendern');
  if (a === 'pinsave') savePin(b);
  if (a === 'parents') openParents();
  if (a === 'free') { const p = rowPlayer(b); schreiben(DAYKEY + ':' + p.id, {date: today(), played: 0}); playerChanged(p); openParents('Zeit für ' + p.name + ' zurückgesetzt.'); }
  if (a === 'del') {
    const p = rowPlayer(b);
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich? Alles weg.'; return; }
    PLAYERS = PLAYERS.filter(x => x !== p); savePlayers(); wolkeVergessen(p.id);
    try { localStorage.removeItem(KEY + ':' + p.id); localStorage.removeItem(DAYKEY + ':' + p.id); } catch (err) {}
    regalWeg(p.id);
    if (ME && ME.id === p.id) { ME = null; S = null; }
    wolkeAbgleich(); openParents(p.name + ' wurde gelöscht.');
  }
  if (a === 'login') {
    b.disabled = true; b.textContent = 'Moment …';
    try { await wolkeAnmelden($('#mail').value.trim(), $('#pw').value); openParents('Angemeldet.'); }
    catch (err) { openParents(err.status === 400 ? 'E-Mail oder Passwort stimmt nicht.' : 'Anmelden ging nicht: ' + (err.message || 'keine Verbindung')); }
  }
  if (a === 'sync') { b.disabled = true; b.textContent = 'Moment …'; const ok = await wolkeAbgleich(); openParents(ok ? 'Alles gesichert.' : 'Sichern ging gerade nicht.'); }
  if (a === 'logout') { wolkeAbmelden(); openParents('Abgemeldet. Die Spielstände bleiben auf diesem Gerät.'); }
});
