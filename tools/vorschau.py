"""Baut eine Vorschau-Datei des Spiels: eine einzige HTML-Datei mit eingebetteter Grafik,
eigenem Spielstand (stört Moritz' Spielstand nicht) und einem Test-Knopf im Menü.
Aufruf: python3 tools/vorschau.py <ziel.html>"""
import base64, os, sys

root = os.path.join(os.path.dirname(__file__), '..')
html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
png = base64.b64encode(open(os.path.join(root, 'grafik', 'atlas.png'), 'rb').read()).decode()
for a, b in [("ART.src = 'grafik/atlas.png'", f"ART.src = 'data:image/png;base64,{png}'"),
             ("KEY = 'schatzinsel-v2'", "KEY = 'schatzinsel-vorschau'"),
             ("DAYKEY = 'schatzinsel-tag'", "DAYKEY = 'schatzinsel-vorschau-tag'"),
             ("const PREVIEW = false;", "const PREVIEW = true;"),
             ("<title>Schatzinsel</title>", "<title>Schatzinsel – Vorschau</title>")]:
    assert html.count(a) == 1, a
    html = html.replace(a, b)
open(sys.argv[1], 'w', encoding='utf-8').write(html)
