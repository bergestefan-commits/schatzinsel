# Schatzinsel

Ein friedliches Aufbauspiel im Browser, gemacht für Moritz (8) und das iPad.

Die Spielfigur lebt auf einer Insel im Mittelalter. Sie gräbt in der Mine nach Salz, Gold, Edelsteinen und Diamanten, verkauft die Schätze beim Händler und kauft dafür Werkzeug. Später kommen Häuser, Burg, Schule, Werkstätten und Bewohner dazu.

## Spielen

Das Spiel läuft direkt im Browser: **https://schatzinsel.stefanberge.com/**

Auf dem iPad in Safari öffnen und über „Teilen → Zum Home-Bildschirm“ als App ablegen. Beim Start tippt jedes Kind auf seinen Namen (neue Spieler legen nur Eltern an); jeder Spieler hat einen eigenen Spielstand und eigene Minuten pro Tag (Standard 15). Danach ist für diesen Spieler Nacht bis zum nächsten Tag.

Der Spielstand wird immer im Browser gespeichert. Über „Für Eltern“ (beim Start, im Menü und auf der Gute-Nacht-Tafel, geschützt mit einer Eltern-PIN) lassen sich Spieler anlegen, Namen und Minuten (bis 3 Stunden) ändern, pro Spieler die erlaubten Wochentage wählen und eine eigene PIN festlegen (z. B. für das Konto eines Erwachsenen; nur auf diesem Gerät) und ein Eltern-Konto anmelden; dann werden alle Spielstände zusätzlich in Supabase gesichert.

## Cloud-Sicherung mit Supabase einrichten

1. Auf https://supabase.com ein Projekt anlegen, Region **Central EU (Frankfurt)**.
2. Im Dashboard unter **SQL Editor** den Inhalt von `supabase/schema.sql` ausführen (Tabellen `spieler` und `statistik` mit Row Level Security). Die Datei darf jederzeit komplett noch einmal ausgeführt werden, z. B. nach einem Update, das eine neue Tabelle braucht.
3. Unter **Authentication → Users → Add user** das Eltern-Konto anlegen (E-Mail + Passwort, „Auto Confirm“). Danach unter **Authentication → Sign In / Providers** „Allow new users to sign up“ ausschalten.
4. Projekt-URL und **Publishable key** (Project Settings → API Keys) in `js/wolke-config.js` eintragen. Den Secret-Key nie ins Repo.
5. Im Spiel: „Für Eltern“ → Eltern-PIN festlegen (dafür einmal das Passwort des Eltern-Kontos eingeben) → anmelden. Die PIN liegt nur als Hash auf dem Gerät; „PIN vergessen?“ setzt sie mit dem Passwort neu. Ab dann wird jede Minute und beim Weglegen gesichert; ohne Internet läuft alles weiter und wird später nachgeholt.

Gespeichert werden nur Vorname, Minuten pro Tag, Spielstand, die heutige Spielzeit und die Statistik pro Tag (Tabelle `statistik`: Taler und Dinge, jeder Tag bleibt erhalten, im Spiel sichtbar sind die letzten 7). Kinder haben kein Konto.

## Aufbau

- `index.html` – Seite mit Anzeige und Knöpfen; lädt Stil und Skripte (HTML-Canvas, ohne Bibliothek, ohne Build-Werkzeug)
- `css/spiel.css` – Aussehen von Anzeige, Knöpfen und Tafeln
- `js/` – das Spiel, aufgeteilt in normale Skripte, die sich ihre Namen teilen. Die Reihenfolge in `index.html` zählt:
  - `grundlagen.js` – Daten (Schätze, Gebäude, Kosten), Hilfsfunktionen, Dorfkarte und freie Bauplätze
  - `welt.js` – Mine erzeugen, Spielstand anlegen, laden, speichern, alte Spielstände übernehmen
  - `handlung.js` – Szenenwechsel, Tippen, graben, Holz fällen, Aufgaben
  - `oberflaeche.js` – Anzeige oben, Händler, Bauen, Lager, Rucksack, Menü
  - `eingabe.js` – Kamera, Finger und Maus, Laufen
  - `dorf.js` und `mine.js` – Zeichnen von Dorf und Mine
  - `nebel.js` – Nebel über dem unerforschten Teil der Insel und kleine Kisten zum Finden (1.15)
  - `uebersicht.js` – Bewohner-Übersicht nach Berufsgruppen und das Fenster eines Bewohners mit allen Einstellungen (2.27)
  - `ausbau.js` – Häuser ausbauen: Holzhaus wird Steinhaus, dein Haus bekommt ein Gästezimmer (1.17)
  - `abriss.js` – Gebäude abreißen: Nachfrage, halbes Material zurück, Zelt für Bewohner ohne Bett (1.16)
  - `statistik.js` – Statistik: Taler-Tafel (Einnahmen und Ausgaben nach Sorte, 2.13) und Dinge-Tafel (gesammelt, gekauft, verbraucht, verkauft pro Ding, 2.16), je heute und die letzten 7 Tage
  - `wolke-config.js` – Supabase-Adresse und Publishable key (leer = nur lokal)
  - `wolke.js` – Anmeldung des Eltern-Kontos und Abgleich der Spielstände mit Supabase (direkt per fetch, ohne Zusatz-Paket)
  - `spieler.js` – Spielerauswahl, Spielstand pro Spieler, Übernahme des alten Spielstands (wird „Moritz“), Eltern-Bereich
  - `start.js` – Bild zusammensetzen, Spielschleife, Start
- Nach Änderungen an CSS oder Skripten in `index.html` die Nummer `?v=` hochzählen, damit das iPad nicht alte Dateien aus dem Zwischenspeicher mischt.
- `grafik/atlas.png` und `grafik/atlas.json` – die benutzten Bilder aus Tiny Swords, zu einem Bild zusammengesetzt
- `tools/atlas.py` – baut den Atlas neu aus dem heruntergeladenen Tiny-Swords-Paket (`python3 tools/atlas.py "<Pfad>/Tiny Swords (Free Pack)"`)
- `tools/vorschau.py` – baut eine Vorschau als einzelne HTML-Datei mit eigenem Spielstand und Test-Knopf (`python3 tools/vorschau.py vorschau.html`)
- `supabase/schema.sql` – Tabelle und Sicherheitsregeln für Supabase
- `icons/`, `manifest.json` – App-Icon für den Home-Bildschirm (Quelle: `grafik/icon-1024.png`)
- `CNAME` – eigene Adresse schatzinsel.stefanberge.com (nicht löschen)
- Veröffentlicht über GitHub Pages aus dem Zweig `main`

## Stand

Prototyp: laufen, graben auf 5 Ebenen, Händler, Aufgaben, Sammelbuch, Speichern. Bauen: Zelt wird zum eigenen Haus, über den Knopf „Bauen“ frei gewählte Plätze für weitere Häuser und ein Lager (ohne Lager Platz für 30 Holz und 30 Stein, mit Lager unbegrenzt; Schätze können dort abgelegt werden). Ziegel: Lehm in Ebene 1 graben, in der Ziegelei mit Kohle brennen oder beim Händler kaufen; das Steinhaus braucht Ziegel. Schmiede: Spitzhacken aus eigenen Funden (Eisen, Kohle, Gold, Edelsteine) billiger verbessern. Händler: Holz, Stein und Ziegel zu festen Preisen kaufen (je 1, 5 oder 10). Noch nicht drin: Bewohner, Gehalt.

## Grafik

- Dorf, Häuser, Bäume, Schafe und Figuren: **Tiny Swords** von Pixel Frog – https://pixelfrog-assets.itch.io/tiny-swords. Die Lizenz erlaubt die Nutzung in eigenen Spielen, aber nicht die Weitergabe des Pakets selbst. Deshalb liegen hier nur die Bilder, die das Spiel benutzt, als ein Atlas – nicht das Originalpaket.
- Erdschichten, Erze, Leitern und Förderturm in der Mine: eigene Zeichnung im Stil von Tiny Swords, im Code erzeugt.
