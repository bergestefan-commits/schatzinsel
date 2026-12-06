/* Schatzinsel – mehrere Spieler auf einem iPad (z. B. Moritz und Clara): Auswahl beim Start (neue Spieler nur im Eltern-Bereich), je eigener Spielstand und eigene Minuten pro Tag,
   dazu der Eltern-Bereich (Namen, Minuten, Cloud-Anmeldung). Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Gespeichert wird pro Spieler unter KEY + ':' + id und DAYKEY + ':' + id. Es werden nur Vornamen gespeichert. */
const PKEY = KEY + '-spieler', MAXPLAYERS = 6, MINUTES = [0, 10, 15, 20, 30, 45, 60];
let PLAYERS = [], gate = 0, fromGame = false;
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
const minsLeft = p => Math.max(0, Math.ceil((p.min * 60 - dayOf(p)) / 60));

function pause() {
  if (ME && S && !picking) save();
  picking = true;
  if (S) { P.path = []; P.pending = null; P.act = null; VP.path = []; VP.pending = null; VP.act = null; buildMode = false; site = null; rebuildObjs(); }
}
function openPicker() {
  pause(); fromGame = false;
  showPicker();
  wolkeAbgleich().then(ok => { if (ok && picking && $('#whoList')) showPicker(); });
}
function showPicker() {
  const list = PLAYERS.map(p => { const m = minsLeft(p);
    return `<button class="btn who" data-who="${esc(p.id)}"><b>${esc(p.name)}</b><small>${m ? 'Heute noch ' + m + ' Min.' : 'Schläft bis morgen'}</small></button>`; }).join('');
  openPanel(`<h2>Wer spielt?</h2>${PLAYERS.length ? '<p>Tippe auf deinen Namen. Neue Spieler legen Mama oder Papa unter „Für Eltern“ an.</p>' : '<p>Hier gibt es noch keine Spieler. Mama oder Papa legen dich unter „Für Eltern“ an.</p>'}
    <div class="whos" id="whoList">${list}</div>
    <p style="margin-top:18px"><button class="btn small soft" data-act="eltern">Für Eltern</button></p>`);
  $('#close').hidden = true;
}
function playAs(p) {
  ME = p; DAY_LIMIT = p.min * 60; warned = 0;
  DAY = {date: today(), played: dayOf(p)};
  load(); checkTasks(); hud();
  picking = false; $('#close').hidden = false; $('#panel').hidden = true;
  toast('Hallo ' + p.name + '!');
  if (asleep()) openSleep(); else if (!S.intro) openIntro();
  startLoop();
}

/* Eltern-Bereich aus dem Menü: danach geht es mit demselben Spieler weiter */
function openParentsFromGame() { pause(); fromGame = true; openGate(); }
function back() { const p = fromGame && ME && PLAYERS.find(x => x.id === ME.id); if (p) playAs(p); else openPicker(); }
/* Eltern-Bereich: kleine Rechenaufgabe als Tür, damit Kinder nicht aus Versehen etwas verstellen */
function openGate() {
  const a = 12 + (Math.random() * 8 | 0), b = 3 + (Math.random() * 6 | 0); gate = a * b;
  openPanel(`<h2>Für Eltern</h2><p>Bitte rechnen: Wie viel ist ${a} × ${b}?</p>
    <div class="newwho"><input id="gateIn" inputmode="numeric" autocomplete="off"><button class="btn small" data-act="gate">Weiter</button></div>
    <p style="margin-top:14px"><button class="btn small soft" data-act="back">Zurück</button></p>`);
  $('#close').hidden = true;
}
function openParents(msg) {
  const opts = p => MINUTES.map(m => `<option value="${m}"${m === p.min ? ' selected' : ''}>${m ? m + ' Minuten' : 'heute nicht'}</option>`).join('');
  const rows = PLAYERS.map(p => `<div class="row prow" data-pid="${esc(p.id)}"><input class="pname" value="${esc(p.name)}" maxlength="20">
    <select class="pmin">${opts(p)}</select><span class="sb"><button class="btn small soft" data-act="free">Zeit zurücksetzen</button><button class="btn small soft" data-act="del">Löschen</button></span>
    <span class="nm"><small>Heute gespielt: ${Math.floor(dayOf(p) / 60)} Min.</small></span></div>`).join('');
  let cloud;
  if (!wolkeAn()) cloud = '<p>Die Cloud-Speicherung ist noch nicht eingerichtet. Die Spielstände liegen nur auf diesem Gerät.</p>';
  else if (SESSION) cloud = `<p>Angemeldet als <b>${esc(SESSION.email)}</b>. ${wolkeZeit ? 'Zuletzt gesichert um ' + new Date(wolkeZeit).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}) + ' Uhr.' : 'Noch nicht gesichert.'}
    ${wolkeFehler ? '<br>Hinweis: ' + esc(wolkeFehler) : ''}</p><button class="btn small" data-act="sync">Jetzt sichern</button> <button class="btn small soft" data-act="logout">Abmelden</button>`;
  else cloud = `<p>Mit dem Eltern-Konto anmelden, dann werden alle Spielstände zusätzlich in der Cloud gesichert.</p>
    <div class="login"><input id="mail" type="email" placeholder="E-Mail" autocomplete="username" autocapitalize="off"><input id="pw" type="password" placeholder="Passwort" autocomplete="current-password">
    <button class="btn small" data-act="login">Anmelden</button></div>`;
  const add = PLAYERS.length < MAXPLAYERS ? `<h3>Neuer Spieler</h3><div class="newwho"><input id="newName" maxlength="20" placeholder="Vorname" autocomplete="off" autocapitalize="words"><button class="btn small" data-act="addwho">Anlegen</button></div>` : '';
  openPanel(`<h2>Für Eltern</h2>${msg ? `<p><b>${esc(msg)}</b></p>` : ''}<h3>Spieler und Minuten pro Tag</h3>${rows || '<p>Noch keine Spieler.</p>'}${add}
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
  const b = {newName: 'addwho', gateIn: 'gate', pw: 'login'}[e.target.id];
  if (b) { e.preventDefault(); $(`[data-act="${b}"]`).click(); }
});
$('#pbody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.who) { const p = PLAYERS.find(x => x.id === b.dataset.who); if (p) playAs(p); return; }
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
  if (a === 'gate') { if (+$('#gateIn').value === gate) openParents(); else { toast('Das stimmt leider nicht.'); openGate(); } }
  if (a === 'free') { const p = rowPlayer(b); schreiben(DAYKEY + ':' + p.id, {date: today(), played: 0}); playerChanged(p); openParents('Zeit für ' + p.name + ' zurückgesetzt.'); }
  if (a === 'del') {
    const p = rowPlayer(b);
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich? Alles weg.'; return; }
    PLAYERS = PLAYERS.filter(x => x !== p); savePlayers(); wolkeVergessen(p.id);
    try { localStorage.removeItem(KEY + ':' + p.id); localStorage.removeItem(DAYKEY + ':' + p.id); } catch (err) {}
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
