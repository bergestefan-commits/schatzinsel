"""6.6 Neue Mine: bereitet die Scenario-Bilder (Seedream 5.5) fürs Spiel auf.
Aufruf: python3 tools/mine.py <Ordner mit texturen, schaetze, huette, himmel (.png oder .jpg)>
texturen = 3 x 2 Kacheln mit schwarzen Fugen: oben Erde, Sandstein (Ebene 1), Türkis (2) – unten Graublau (3), Schiefer (4), Indigo (5).
           Jede wird ausgeschnitten und nahtlos gemacht (Ränder überblendet), 256 x 256.
schaetze = 3 x 3 Schätze auf Schwarz oder durchsichtig: Salz, Kohle, Eisen / Gold, Rubin, Saphir / Smaragd, Diamant, Lehm.
huette   = Hütte mit Förderturm auf Schwarz oder durchsichtig.
himmel   = breites Himmelsbild mit Hügeln (wird im Spiel gespiegelt aneinandergereiht, braucht also keine Naht).
Ergebnis: grafik/stil/mine_erde.png, mine_b1..5.png, o_<schatz>.png, foerderturm.png, himmel.jpg"""
import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageEnhance

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
os.makedirs(OUT, exist_ok=True)

def find(name):
    for ext in ('.png', '.jpg', '.jpeg'):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p): return p
    raise SystemExit('fehlt: ' + name)

def alpha_of(im, lo=6, hi=24):
    a = im.getchannel('A')
    if a.getextrema()[0] < 255: return a
    # Kein Alpha (JPG auf Schwarz): Hintergrund = dunkle Fläche, die mit dem Bildrand verbunden ist (Kohle bleibt so deckend)
    v = ImageChops.lighter(ImageChops.lighter(im.getchannel('R'), im.getchannel('G')), im.getchannel('B'))
    reg = v.point(lambda c: 255 if c <= hi else 0)
    for p in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)):
        if reg.getpixel(p) == 255: ImageDraw.floodfill(reg, p, 128)
    rp, vp = reg.load(), v.load()
    out = Image.new('L', im.size, 255); op = out.load()
    for y in range(im.height):
        for x in range(im.width):
            if rp[x, y] == 128:
                c = vp[x, y]; op[x, y] = 0 if c <= lo else int((c - lo) * 255 / (hi - lo))
    return out

def defringe(im, a):
    px, ap = im.load(), a.load()
    for y in range(im.height):
        for x in range(im.width):
            v = ap[x, y]
            if 0 < v < 255:
                r, g, b, _ = px[x, y]; f = 255 / v
                px[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), 255)
    return im

def cut(im, a):
    im = defringe(im.copy(), a); im.putalpha(a)
    return im.crop(a.point(lambda v: 255 if v > 60 else 0).getbbox())

def flatten(t):
    # Große Helligkeitsverläufe entfernen (sonst sieht man beim Aneinanderreihen ein Schachbrett), Details bleiben
    from PIL import ImageStat
    blur = t.filter(ImageFilter.GaussianBlur(t.width / 6))
    mean = tuple(int(v) for v in ImageStat.Stat(t).mean)
    return ImageChops.add(ImageChops.subtract(t, blur, 1, 128), Image.new('RGB', t.size, mean), 1, -128)

def seamless(t):
    # Verschoben um eine halbe Kachel überblenden: in der Mitte das Original, an den Rändern die verschobene Kopie
    w, h = t.size
    rolled = ImageChops.offset(t, w // 2, h // 2)
    m = Image.new('L', (w, h)); mp = m.load()
    for y in range(h):
        for x in range(w):
            d = min(x, w - 1 - x, y, h - 1 - y) / (w * .15)
            mp[x, y] = int(255 * max(0, min(1, d)))
    return Image.composite(t, rolled, m)

HELL = {'mine_b4': 1.15, 'mine_b5': 1.55}
# Texturen: Fugen sind schwarz, Kacheln liegen im Raster 3 x 2
tx = Image.open(find('texturen')).convert('RGB')
W, H = tx.size; cw, ch = W / 3, H / 2; inset = W * .02
for i, name in enumerate(['mine_erde', 'mine_b1', 'mine_b2', 'mine_b3', 'mine_b4', 'mine_b5']):
    c, r = i % 3, i // 3
    t = tx.crop((int(c * cw + inset), int(r * ch + inset), int((c + 1) * cw - inset), int((r + 1) * ch - inset)))
    s = min(t.size); t = t.crop((0, 0, s, s)).resize((256, 256), Image.LANCZOS)
    t = ImageEnhance.Brightness(t).enhance(HELL.get(name, 1))   # tiefe Ebenen etwas heller, sonst fast schwarz
    seamless(flatten(t)).save(os.path.join(OUT, name + '.png'), optimize=True)
    print(name)

# Schätze: Raster 3 x 3
so = Image.open(find('schaetze')).convert('RGBA')
W, H = so.size
for i, name in enumerate(['salz', 'kohle', 'eisen', 'gold', 'rubin', 'saphir', 'smaragd', 'diamant', 'lehm']):
    c, r = i % 3, i // 3
    cell = so.crop((c * W // 3, r * H // 3, (c + 1) * W // 3, (r + 1) * H // 3))
    p = cut(cell, alpha_of(cell))
    f = 112 / max(p.size)
    if f < 1: p = p.resize((round(p.width * f), round(p.height * f)), Image.LANCZOS)
    p.save(os.path.join(OUT, 'o_' + name + '.png'), optimize=True)
    print(name, p.size)

hu = Image.open(find('huette')).convert('RGBA')
a = alpha_of(hu)
# Schwarze Lücken zwischen den Balken (eingeschlossen, darum nicht vom Rand gefüllt) in der oberen Hälfte auch durchsichtig;
# unten bleibt der dunkle Schacht deckend
if hu.getchannel('A').getextrema()[0] == 255:
    v = ImageChops.lighter(ImageChops.lighter(hu.getchannel('R'), hu.getchannel('G')), hu.getchannel('B'))
    reg = v.point(lambda c: 255 if c <= 12 else 0); rp = reg.load(); ap = a.load()
    for y in range(int(hu.height * .5)):
        for x in range(hu.width):
            if rp[x, y] == 255:
                ImageDraw.floodfill(reg, (x, y), 100)
                if reg.histogram()[100] > 150:
                    for yy in range(hu.height):
                        for xx in range(hu.width):
                            if rp[xx, yy] == 100: ap[xx, yy] = 0
                reg.paste(reg.point(lambda q: 50 if q == 100 else q))
p = cut(hu, a)
p.save(os.path.join(OUT, 'foerderturm.png'), optimize=True); print('foerderturm', p.size)

hi = Image.open(find('himmel')).convert('RGB')
hi.save(os.path.join(OUT, 'himmel.jpg'), quality=88); print('himmel', hi.size)
