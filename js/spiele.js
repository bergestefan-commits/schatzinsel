/* Schatzinsel – 4.21 Meine Spiele: Jeder Spieler kann mehrere Spiele mit eigenem Namen haben und zwischen ihnen wechseln.
   Wird als normales Skript geladen; alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html).
   Das laufende Spiel steht wie bisher unter KEY + ':' + Spieler-Id (und in der Cloud in spieler.stand). Es trägt S.sid (Id des Spiels),
   S.sname (Name) und S.sw (Zeitpunkt, seit dem es das laufende Spiel ist). Ältere Spielstände ohne sid bekommen die Spieler-Id als sid,
   damit zwei Geräte demselben Spiel dieselbe Id geben.
   Die anderen Spiele eines Spielers liegen im "Regal": Liste KEY + '-spiele:' + Spieler-Id = [{id, name, time, t, money, stage, w}],
   der Spielstand selbst unter KEY + '-spiel:' + Spiel-Id. w = schon in der Cloud (Tabelle spielstaende).
   Getrennt pro Spieler: Jeder sieht nur sein eigenes Regal; in die fremden Spieler kommt man nur über "Wer spielt?" (und deren PIN). */
const MAXSPIELE = 8, SNAME = 20;
const regalKey = pid => KEY + '-spiele:' + pid, spielKey = gid => KEY + '-spiel:' + gid;
const regal = pid => { const l = lesen(regalKey(pid)); return Array.isArray(l) ? l : []; };
const regalSave = (pid, l) => schreiben(regalKey(pid), l);
const spielId = (s, pid) => (s && s.sid) || pid;
const spielName = s => (s && s.sname) || 'Mein Spiel';
/* Laufendes Spiel eines Spielers (auch wenn er gerade nicht spielt) */
const laufend = pid => aktiv(pid) && S ? S : lesen(KEY + ':' + pid);
function spielMarke(s, pid) { if (!s.sid) s.sid = pid; if (!s.sname) s.sname = 'Mein Spiel'; if (!s.sw) s.sw = 0; return s; }

/* Ein Spiel ins Regal legen (oder dort auf den neueren Stand bringen). Gibt true zurück, wenn sich etwas geändert hat. */
function insRegal(pid, s, opt = {}) {
  const gid = spielId(s, pid), l = regal(pid), e = l.find(x => x.id === gid);
  if (!opt.immer && e && (e.time || 0) >= (s.time || 0)) return false;
  try { localStorage.setItem(spielKey(gid), JSON.stringify(s)); } catch (err) { return false; }
  const neu = {id: gid, name: spielName(s), time: s.time || 0, t: Date.now(), money: s.money || 0, stage: s.stage || 1, w: e ? e.w : false};
  regalSave(pid, e ? l.map(x => x.id === gid ? neu : x) : l.concat(neu));
  spielMerken(gid, pid);
  return true;
}
/* Ein Spiel aus dem Regal nehmen (es wird zum laufenden Spiel oder gelöscht) */
function ausRegal(pid, gid) {
  regalSave(pid, regal(pid).filter(x => x.id !== gid));
  try { localStorage.removeItem(spielKey(gid)); } catch (err) {}
  spielVergessen(gid);
}
/* Alle Spiele eines gelöschten Spielers entfernen (in der Cloud löscht die Datenbank sie mit dem Spieler) */
function regalWeg(pid) {
  for (const e of regal(pid)) { try { localStorage.removeItem(spielKey(e.id)); } catch (err) {} WQ.spOffen = WQ.spOffen.filter(x => x.id !== e.id); }
  try { localStorage.removeItem(regalKey(pid)); } catch (err) {}
  wqSave();
}

/* Wechseln: laufendes Spiel ins Regal, das gewählte wird das laufende */
function spielWechseln(gid) {
  const st = lesen(spielKey(gid)); if (!st || !ME) return toast('Das Spiel ist nicht mehr da.');
  save(); insRegal(ME.id, S, {immer: true});
  ausRegal(ME.id, gid);
  S = migrate(st); if (!S) { load(); return toast('Das Spiel ließ sich nicht öffnen.'); }
  spielMarke(S, ME.id); S.sw = Date.now();
  applyState(); save(); checkTasks(); hud(); closePanel(); toast('Weiter mit „' + spielName(S) + '“!');
  if (!S.intro) openIntro();
}
function spielNeu(name) {
  if (!ME) return;
  save(); insRegal(ME.id, S, {immer: true});
  S = newState(); S.sid = newId(); S.sname = name; S.sw = Date.now();
  applyState(); save(); hud(); closePanel(); openIntro();
}
function spielKopie(name) {
  if (!ME) return;
  save(); const k = JSON.parse(JSON.stringify(S)); k.sid = newId(); k.sname = name; k.sw = 0;
  insRegal(ME.id, k, {immer: true}); toast('„' + name + '“ ist gespeichert.'); openSpiele();
}
const nameFrei = (name, ausser) => ![spielName(S), ...regal(ME.id).map(e => e.name)].some(n => n.toLowerCase() === name.toLowerCase() && n !== ausser);
function nameAus(id) {
  const name = cleanName(($('#' + id) || {}).value).slice(0, SNAME);
  if (!name) { toast('Bitte gib dem Spiel einen Namen.'); return ''; }
  if (!nameFrei(name)) { toast('Den Namen gibt es schon.'); return ''; }
  return name;
}

const wann = t => { if (!t) return ''; const d = new Date(t), h = new Date(); const tag = d.toDateString() === h.toDateString() ? 'heute' : d.getDate() + '.' + (d.getMonth() + 1) + '.'; return tag + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
function openSpiele() {
  const l = regal(ME.id).sort((a, b) => (b.t || 0) - (a.t || 0)), voll = l.length >= MAXSPIELE;
  const rows = l.map(e => `<div class="row"><span class="nm">${esc(e.name)}<small>Stufe ${e.stage || 1} · ${e.money || 0} Taler · ${wann(e.t)}</small></span>
    <button class="btn small" data-spiel="${esc(e.id)}">Spielen</button><button class="btn small soft" data-spielweg="${esc(e.id)}">Löschen</button></div>`).join('');
  const neuIn = (id, ph) => `<input id="${id}" type="text" maxlength="${SNAME}" placeholder="${ph}" autocomplete="off">`;
  openPanel(`<h2>Meine Spiele</h2>
    <p>Du spielst gerade: <b>${esc(spielName(S))}</b>. Es wird von selbst gespeichert.</p>
    <div class="newwho">${neuIn('spName', 'Neuer Name')}<button class="btn small soft" data-act="spumbenennen">Umbenennen</button></div>
    <h3>Andere Spiele</h3>${rows || '<p>Noch keine. Starte unten ein neues Spiel oder speichere eine Kopie.</p>'}
    ${voll ? '<p><b>Dein Regal ist voll (' + MAXSPIELE + ' Spiele). Lösche erst ein Spiel.</b></p>' : `
    <h3>Neues Spiel</h3><p>Dein jetziges Spiel bleibt hier gespeichert.</p>
    <div class="newwho">${neuIn('spNeu', 'Name')}<button class="btn small" data-act="spneu">Starten</button></div>
    <h3>Kopie speichern</h3><p>Merkt sich dein Spiel, wie es jetzt ist.</p>
    <div class="newwho">${neuIn('spKopie', 'Name')}<button class="btn small soft" data-act="spkopie">Speichern</button></div>`}
    <p style="margin-top:14px"><button class="btn small soft" data-act="spzurueck">Zurück</button></p>`);
}
$('#pbody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !ME || !S || picking) return;
  if (b.dataset.spiel) return spielWechseln(b.dataset.spiel);
  if (b.dataset.spielweg) {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich löschen?'; return; }
    ausRegal(ME.id, b.dataset.spielweg); wolkeAbgleich(); return openSpiele();
  }
  const a = b.dataset.act;
  if (a === 'spiele') openSpiele();
  if (a === 'spzurueck') openMenu();
  if (a === 'spneu') { const n = nameAus('spNeu'); if (n && regal(ME.id).length < MAXSPIELE) spielNeu(n); }
  if (a === 'spkopie') { const n = nameAus('spKopie'); if (n && regal(ME.id).length < MAXSPIELE) spielKopie(n); }
  if (a === 'spumbenennen') { const n = nameAus('spName'); if (n) { S.sname = n; save(); toast('Dein Spiel heißt jetzt „' + n + '“.'); openSpiele(); } }
});

/* Cloud: Tabelle "spielstaende" (id, spieler, owner, name, stand). Fehlt sie noch (supabase/schema.sql nicht neu ausgeführt),
   bleiben die Spiele nur auf dem Gerät und der Rest der Sicherung läuft weiter. */
let spFehler = '';
WQ.spOffen = Array.isArray(WQ.spOffen) ? WQ.spOffen : []; WQ.spWeg = Array.isArray(WQ.spWeg) ? WQ.spWeg : [];
function spielMerken(gid, pid) { if (!WQ.spOffen.some(x => x.id === gid)) { WQ.spOffen.push({id: gid, p: pid}); wqSave(); } }
function spielVergessen(gid) { WQ.spOffen = WQ.spOffen.filter(x => x.id !== gid); if (!WQ.spWeg.includes(gid)) WQ.spWeg.push(gid); wqSave(); }
/* Laufendes Spiel aus der Cloud (spieler.stand) mit dem hier abgleichen. Zeigen beide verschiedene Spiele, gilt das zuletzt
   gewechselte (größeres sw) als laufend; das andere wandert ins Regal, damit nichts verloren geht. Gibt true zurück, wenn r.stand übernommen werden darf. */
function laufendMischen(pid, rs, st) {
  if (!rs || !st || spielId(rs, pid) === spielId(st, pid)) return true;
  spielMarke(rs, pid);
  if (WQ.spWeg.includes(rs.sid)) { wolkeMerken(pid); return false; }   /* hier gerade gelöscht: nicht wieder ins Regal holen */
  if (aktiv(pid) || (st.sw || 0) >= (rs.sw || 0)) { insRegal(pid, rs); wolkeMerken(pid); return false; }
  insRegal(pid, spielMarke(st, pid), {immer: true}); ausRegal(pid, spielId(rs, pid));
  return 'neu';
}
async function spieleAbgleich() {
  try {
    for (const gid of [...WQ.spWeg]) {
      await api('/rest/v1/spielstaende?id=eq.' + encodeURIComponent(gid), {method: 'DELETE', headers: {Prefer: 'return=minimal'}});
      WQ.spWeg = WQ.spWeg.filter(x => x !== gid); wqSave();
    }
    const rows = await api('/rest/v1/spielstaende?select=id,spieler,name,zeit:stand->time') || [];
    const da = new Set(rows.map(r => r.id));
    for (const p of PLAYERS) {
      const run = laufend(p.id), runId = run && spielId(run, p.id);
      let l = regal(p.id);
      /* In der Cloud gelöscht (oder anderswo zum laufenden Spiel geworden): hier auch weg */
      for (const e of l) if (e.w && !da.has(e.id) && !WQ.spOffen.some(x => x.id === e.id)) { try { localStorage.removeItem(spielKey(e.id)); } catch (err) {} }
      l = l.filter(e => !(e.w && !da.has(e.id) && !WQ.spOffen.some(x => x.id === e.id))); regalSave(p.id, l);
      for (const r of rows.filter(r => r.spieler === p.id)) {
        if (r.id === runId || WQ.spWeg.includes(r.id)) continue;
        const e = l.find(x => x.id === r.id);
        if (!e || (r.zeit || 0) > (e.time || 0) + 1) {
          const z = await api('/rest/v1/spielstaende?select=stand&id=eq.' + encodeURIComponent(r.id));
          const s = z && z[0] && z[0].stand; if (!s) continue;
          s.sid = r.id; s.sname = r.name;
          try { localStorage.setItem(spielKey(r.id), JSON.stringify(s)); } catch (err) { continue; }
          const neu = {id: r.id, name: r.name, time: s.time || 0, t: Date.now(), money: s.money || 0, stage: s.stage || 1, w: true};
          l = e ? l.map(x => x.id === r.id ? neu : x) : l.concat(neu);
        } else { e.w = true; if (!WQ.spOffen.some(x => x.id === e.id)) e.name = r.name; }
        regalSave(p.id, l);
      }
    }
    for (const q of [...WQ.spOffen]) {
      const l = regal(q.p), e = l.find(x => x.id === q.id), s = e && lesen(spielKey(q.id));
      if (s && PLAYERS.some(p => p.id === q.p)) {
        await api('/rest/v1/spielstaende?on_conflict=id', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates,return=minimal'},
          body: {id: q.id, spieler: q.p, name: e.name, stand: s, updated_at: new Date().toISOString()}});
        e.w = true; regalSave(q.p, l);
      }
      WQ.spOffen = WQ.spOffen.filter(x => x.id !== q.id); wqSave();
    }
    spFehler = '';
  } catch (e) { spFehler = 'Meine Spiele: ' + (e.message || 'Fehler') + (e.status === 404 ? ' (supabase/schema.sql noch einmal ausführen)' : ''); }
}
