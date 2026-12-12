"""6.5 Neue Figuren: bereitet das Scenario-Bild (Seedream 5.5) fürs Spiel auf.
Aufruf: python3 tools/figuren.py <Ordner mit figuren.png oder figuren.jpg>
figuren = ein Bogen mit acht Teilen auf schwarzem oder durchsichtigem Grund, zwei Reihen:
  oben: Spieler, Händler, Bewohner 1 (Mann), Bewohner 2 (Frau) –
  unten: Bewohner 3 (alter Mann), Bewohner 4 (junge Frau), Spitzhacke, Axt.
Alle Figuren schauen nach rechts und halten nichts in der Hand; Werkzeug zeichnet der Code dazu.
Alle Teile werden mit DEMSELBEN Faktor verkleinert (Größen untereinander bleiben), die größte Figur wird HOCH px hoch.
Ergebnis: grafik/stil/fig_spieler.png, fig_haendler.png, fig_bew1..4.png, fig_hacke.png, fig_axt.png"""

import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
os.makedirs(OUT, exist_ok=True)
NAMES = ['fig_spieler', 'fig_haendler', 'fig_bew1', 'fig_bew2', 'fig_bew3', 'fig_bew4', 'fig_hacke', 'fig_axt']
HOCH = 170

def find(name):
    for ext in ('.png', '.jpg', '.jpeg'):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p): return p
    raise SystemExit('fehlt: ' + name)

def alpha_of(im):
    a = im.getchannel('A')
    if a.getextrema()[0] < 255: return a
    # Kein Alpha (JPG auf Schwarz): Hintergrund = dunkle Fläche, die mit dem Bildrand verbunden ist.
    # Dunkle Stellen IN der Figur (schwarze Haare, Augen, Umriss) bleiben so deckend.
    v = ImageChops.lighter(ImageChops.lighter(im.getchannel('R'), im.getchannel('G')), im.getchannel('B'))
    lo, hi = 6, 24
    reg = v.point(lambda c: 255 if c <= hi else 0)
    ImageDraw.floodfill(reg, (0, 0), 128)
    rp, vp = reg.load(), v.load()
    out = Image.new('L', im.size, 255); op = out.load()
    for y in range(im.height):
        for x in range(im.width):
            if rp[x, y] == 128:
                c = vp[x, y]; op[x, y] = 0 if c <= lo else int((c - lo) * 255 / (hi - lo))
    return out

def defringe(im, a):
    # Rand auf schwarzem Grund ist abgedunkelt: Farbe durch die Deckkraft teilen, sonst bleibt ein grauer Saum
    px, ap = im.load(), a.load()
    for y in range(im.height):
        for x in range(im.width):
            v = ap[x, y]
            if 0 < v < 255:
                r, g, b, _ = px[x, y]; f = 255 / v
                px[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), 255)
    return im

im = Image.open(find('figuren')).convert('RGBA')
a = alpha_of(im)
# Teile auf verkleinerter, geweiteter Maske finden: so hängen Goldkörner und Blüten am Hauptteil
k = 4
small = a.point(lambda v: 255 if v > 60 else 0).resize((im.width // k, im.height // k)).filter(ImageFilter.MaxFilter(5))
W, H = small.size; px = small.load(); lab = [[0] * W for _ in range(H)]; boxes = []
for y in range(H):
    for x in range(W):
        if px[x, y] and not lab[y][x]:
            n = len(boxes) + 1; lab[y][x] = n; st = [(x, y)]; b = [x, y, x, y, 0, n]
            while st:
                cx, cy = st.pop(); b[0] = min(b[0], cx); b[1] = min(b[1], cy); b[2] = max(b[2], cx); b[3] = max(b[3], cy); b[4] += 1
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < W and 0 <= ny < H and px[nx, ny] and not lab[ny][nx]:
                        lab[ny][nx] = n; st.append((nx, ny))
            boxes.append(b)
boxes = sorted(boxes, key=lambda b: -b[4])[:len(NAMES)]
assert len(boxes) == len(NAMES), boxes
# Reihen: nach Mitte in y trennen, dann von links nach rechts
mid = sum((b[1] + b[3]) / 2 for b in boxes) / len(boxes)
boxes = sorted([b for b in boxes if (b[1] + b[3]) / 2 < mid], key=lambda b: b[0]) + sorted([b for b in boxes if (b[1] + b[3]) / 2 >= mid], key=lambda b: b[0])
im = defringe(im, a); im.putalpha(a)
parts = []
for name, b in zip(NAMES, boxes):
    m = Image.new('L', (W, H)); mp = m.load()
    for y in range(b[1], b[3] + 1):
        for x in range(b[0], b[2] + 1):
            if lab[y][x] == b[5]: mp[x, y] = 255
    m = m.filter(ImageFilter.MaxFilter(3)).resize(im.size)
    one = im.copy(); one.putalpha(ImageChops.multiply(im.getchannel('A'), m))
    p = one.crop(one.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
    parts.append((name, p))
f = HOCH / max(p.height for n, p in parts if not n.endswith(('hacke', 'axt')))
for name, p in parts:
    p = p.resize((round(p.width * f), round(p.height * f)), Image.LANCZOS)
    p.save(os.path.join(OUT, name + '.png'), optimize=True)
    print(name, p.size)
