# Schatzinsel

Ein friedliches Aufbauspiel im Browser, gemacht für Moritz (8) und das iPad.

Die Spielfigur lebt auf einer Insel im Mittelalter. Sie gräbt in der Mine nach Salz, Gold, Edelsteinen und Diamanten, verkauft die Schätze beim Händler und kauft dafür Werkzeug. Später kommen Häuser, Burg, Schule, Werkstätten und Bewohner dazu.

## Spielen

Das Spiel läuft direkt im Browser: **https://schatzinsel.stefanberge.com/**

Auf dem iPad in Safari öffnen und über „Teilen → Zum Home-Bildschirm“ als App ablegen. Der Spielstand wird im Browser gespeichert. Pro Tag kann 15 Minuten gespielt werden, danach ist Nacht bis zum nächsten Tag.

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
  - `start.js` – Bild zusammensetzen, Spielschleife, Start
- Nach Änderungen an CSS oder Skripten in `index.html` die Nummer `?v=` hochzählen, damit das iPad nicht alte Dateien aus dem Zwischenspeicher mischt.
- `grafik/atlas.png` und `grafik/atlas.json` – die benutzten Bilder aus Tiny Swords, zu einem Bild zusammengesetzt
- `tools/atlas.py` – baut den Atlas neu aus dem heruntergeladenen Tiny-Swords-Paket (`python3 tools/atlas.py "<Pfad>/Tiny Swords (Free Pack)"`)
- `tools/vorschau.py` – baut eine Vorschau als einzelne HTML-Datei mit eigenem Spielstand und Test-Knopf (`python3 tools/vorschau.py vorschau.html`)
- `icons/`, `manifest.json` – App-Icon für den Home-Bildschirm (Quelle: `grafik/icon-1024.png`)
- `CNAME` – eigene Adresse schatzinsel.stefanberge.com (nicht löschen)
- Veröffentlicht über GitHub Pages aus dem Zweig `main`

## Stand

Prototyp: laufen, graben auf 5 Ebenen, Händler, Aufgaben, Sammelbuch, Speichern. Bauen: Zelt wird zum eigenen Haus, über den Knopf „Bauen“ frei gewählte Plätze für weitere Häuser und ein Lager (ohne Lager Platz für 30 Holz und 30 Stein, mit Lager unbegrenzt; Schätze können dort abgelegt werden). Ziegel: Lehm in Ebene 1 graben, in der Ziegelei mit Kohle brennen oder beim Händler kaufen; das Steinhaus braucht Ziegel. Schmiede: Spitzhacken aus eigenen Funden (Eisen, Kohle, Gold, Edelsteine) billiger verbessern. Händler: Holz, Stein und Ziegel zu festen Preisen kaufen (je 1, 5 oder 10). Noch nicht drin: Bewohner, Gehalt.

## Grafik

- Dorf, Häuser, Bäume, Schafe und Figuren: **Tiny Swords** von Pixel Frog – https://pixelfrog-assets.itch.io/tiny-swords. Die Lizenz erlaubt die Nutzung in eigenen Spielen, aber nicht die Weitergabe des Pakets selbst. Deshalb liegen hier nur die Bilder, die das Spiel benutzt, als ein Atlas – nicht das Originalpaket.
- Erdschichten, Erze, Leitern und Förderturm in der Mine: eigene Zeichnung im Stil von Tiny Swords, im Code erzeugt.
