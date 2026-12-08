"""6.1 Stil-Test: bereitet die Scenario-Bilder (Seedream 5.5, 2048x2048) fürs Spiel auf.
Aufruf: python3 tools/stil.py <Ordner mit haus.png, baum.png, gras.png>
- haus/baum: auf den sichtbaren Teil zuschneiden, Halbtransparenz am Rand säubern, verkleinern
- gras: nahtlos kachelbar machen (Mitte überblenden) und auf 512x512 verkleinern
Ergebnis: grafik/stil/haus.png, baum.png, gras.png"""
import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
os.makedirs(OUT, exist_ok=True)

def sprite(name, height):
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    a = im.getchannel('A')
    if a.getextrema()[0] == 255:  # kein Alpha geliefert: Hintergrundfarbe der Ecke freistellen
        bg = im.getpixel((4, 4))[:3]
        diff = ImageChops.difference(im.convert('RGB'), Image.new('RGB', im.size, bg)).convert('L')
        a = diff.point(lambda v: 255 if v > 40 else 0).filter(ImageFilter.MedianFilter(5))
    a = a.point(lambda v: 255 if v > 128 else 0)  # harte Kante, kein Grauschleier
    im.putalpha(a)
    im = im.crop(a.getbbox())
    w = round(im.width * height / im.height)
    im = im.resize((w, height), Image.LANCZOS)
    al = im.getchannel('A').point(lambda v: 255 if v > 110 else 0); im.putalpha(al)
    im.save(os.path.join(OUT, name + '.png'), optimize=True)
    print(name, im.size)

def grass(size):
    im = Image.open(os.path.join(SRC, 'gras.png')).convert('RGB')
    s = min(im.size); im = im.crop((0, 0, s, s))
    sh = ImageChops.offset(im, s // 2, s // 2)  # verschoben: Ränder passen nahtlos, Naht liegt als Kreuz in der Mitte
    # Gewicht: am Rand nur die verschobene Kachel, innen das Original (dort gibt es keine Naht)
    ramp = s * .18
    m = Image.new('L', (s, s)); px = m.load()
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y) / ramp
            px[x, y] = int(255 * (0 if d <= 0 else 1 if d >= 1 else d * d * (3 - 2 * d)))
    out = Image.composite(im, sh, m)
    out = out.resize((size, size), Image.LANCZOS)
    out.save(os.path.join(OUT, 'gras.png'), optimize=True)
    print('gras', out.size)

sprite('haus', 220)
sprite('baum', 260)
grass(512)
