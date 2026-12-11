/* Schatzinsel – 6.4 Neue Gebäude im Scenario-Stil (Seedream 5.5, gerade Vorderseite wie das Haus aus 6.1).
   Bilder in grafik/stil (freigestellt, aufbereitet mit tools/gebaeude.py). Ein Gebäude bekommt sein Bild über „neu“;
   bspr und der Schattenrahmen (schatten.js) nehmen dann das neue Bild statt Tiny Swords oder der Code-Zeichnung.
   Fehlt ein Bild, bleibt das alte. Vergleich mit dem alten Stil: ?stil=alt.
   Wird als normales Skript geladen (nach ausbau.js); alle Dateien teilen sich ihre Namen (Reihenfolge siehe index.html). */
/* Höhe des Bildes im Rahmen 128 x 192 (Maßstab 1, eine Kachel = 64). Das Haus aus 6.1 ist 150 hoch. */
const GEB_H = {haus: 150, zelt: 100, home: 140, home2: 160, steinhaus: 148, schule: 160, haendler: 118};
for (const k of ['zelt', 'home', 'home2', 'steinhaus', 'schule', 'haendler']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = 'grafik/stil/' + k + '.png?v=1'; STIL[k] = im;
}
/* Zelt und Händlerhaus sind keine baubaren Gebäude, werden aber genauso gezeichnet */
const TENT = {n: 'Zelt', neu: 'zelt'}, TRADER = {n: 'Händler', neu: 'haendler'};
HOME.neu = 'home'; HOME2.neu = 'home2';
BUILDINGS.steinhaus.neu = 'steinhaus'; BUILDINGS.schule.neu = 'schule';
