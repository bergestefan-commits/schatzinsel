"""Baut eine Vorschau-Datei des Spiels: eine einzige HTML-Datei mit eingebettetem CSS, Skripten
und Grafik, eigenem Spielstand (stört Moritz' Spielstand nicht) und einem Test-Knopf im Menü.
Aufruf: python3 tools/vorschau.py <ziel.html>"""
import base64, os, re, sys

root = os.path.join(os.path.dirname(__file__), '..')
read = lambda p: open(os.path.join(root, p), encoding='utf-8').read()
html = read('index.html')
html = re.sub(r'<link rel="stylesheet" href="(css/[^"?]+)(\?[^"]*)?">', lambda m: '<style>\n' + read(m.group(1)) + '</style>', html)
html = re.sub(r'<script src="(js/[^"?]+)(\?[^"]*)?"></script>', lambda m: '<script>\n' + read(m.group(1)) + '</script>', html)
png = base64.b64encode(open(os.path.join(root, 'grafik', 'atlas.png'), 'rb').read()).decode()
for a, b in [("ART.src = 'grafik/atlas.png'", f"ART.src = 'data:image/png;base64,{png}'"),
             ("KEY = 'schatzinsel-v2'", "KEY = 'schatzinsel-vorschau'"),
             ("DAYKEY = 'schatzinsel-tag'", "DAYKEY = 'schatzinsel-vorschau-tag'"),
             ("const PREVIEW = false;", "const PREVIEW = true;"),
             ("<title>Schatzinsel</title>", "<title>Schatzinsel – Vorschau</title>")]:
    assert html.count(a) == 1, a
    html = html.replace(a, b)
# Vorschau ohne Cloud: Artifact-Seiten dürfen keine fremden Server erreichen, und die Vorschau soll echte Spielstände nicht berühren
html, n = re.subn(r"const WOLKE = \{[^}]*\};", "const WOLKE = {url: '', key: ''};", html)
assert n == 1, 'WOLKE'
open(sys.argv[1], 'w', encoding='utf-8').write(html)
