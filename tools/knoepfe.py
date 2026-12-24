"""4.17 Knopfbilder fürs Handy: schneidet das Scenario-Bild (Seedream 5.5, durchsichtiger Grund,
oben 4, unten 3 Bildchen) in einzelne Dateien.
Aufruf: python3 tools/knoepfe.py <knoepfe.png>   Ergebnis: grafik/stil/ui_*.png (96x96)"""
import sys, os
from PIL import Image

REIHEN = [['bag', 'tasks', 'dorf', 'bau'], ['folk', 'menu', 'who']]
ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
im = Image.open(sys.argv[1]).convert('RGBA')
maske = im.getchannel('A').point(lambda v: 255 if v > 60 else 0)

def laeufe(bild, achse):
    """Zusammenhängende Streifen mit Inhalt entlang x (achse 0) oder y (achse 1)."""
    n = bild.size[achse]
    voll = [bild.crop((i, 0, i + 1, bild.height) if achse == 0 else (0, i, bild.width, i + 1)).getbbox() is not None for i in range(n)]
    out, start = [], None
    for i, v in enumerate(voll + [False]):
        if v and start is None: start = i
        if not v and start is not None:
            if i - start > 40: out.append((start, i))
            start = None
    return out

reihen = laeufe(maske, 1)
assert len(reihen) == 2, reihen
for (y0, y1), namen in zip(reihen, REIHEN):
    streifen = maske.crop((0, y0, im.width, y1))
    spalten = laeufe(streifen, 0)
    assert len(spalten) == len(namen), (namen, spalten)
    for (x0, x1), name in zip(spalten, namen):
        t = im.crop((x0, y0, x1, y1))
        t = t.crop(maske.crop((x0, y0, x1, y1)).getbbox())
        f = 96 / max(t.size)
        t = t.resize((round(t.width * f), round(t.height * f)), Image.LANCZOS)
        q = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
        q.paste(t, ((96 - t.width) // 2, (96 - t.height) // 2))
        q.save(os.path.join(ziel, f'ui_{name}.png'), optimize=True)
        print(name, t.size)
