"""6.2 Neues Gelände: bereitet die Scenario-Bilder (Seedream 5.5) fürs Spiel auf.
Aufruf: python3 tools/gelaende.py <Ordner mit wasser, sand, felsen, wolken (.png oder .jpg)>
- wasser/sand: nahtlos kachelbar machen (Mitte überblenden) und auf 512x512 verkleinern
- felsen/wolken: Bogen mit drei Teilen auf schwarzem oder durchsichtigem Grund; jedes Teil wird
  ausgeschnitten, freigestellt und verkleinert (fels1-3, wolke1-3, von links nach rechts)
Ergebnis: grafik/stil/wasser.png, sand.png, fels1-3.png, wolke1-3.png"""
import sys, os
from PIL import Image, ImageChops, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
os.makedirs(OUT, exist_ok=True)

def find(name):
    for ext in ('.png', '.jpg', '.jpeg'):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p): return p
    raise SystemExit('fehlt: ' + name)

def tile(name, size):
    im = Image.open(find(name)).convert('RGB')
    s = min(im.size); im = im.crop((0, 0, s, s))
    sh = ImageChops.offset(im, s // 2, s // 2)  # Ränder passen nahtlos, Naht liegt als Kreuz in der Mitte
    ramp = s * .22
    m = Image.new('L', (s, s)); px = m.load()
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y) / ramp
            px[x, y] = int(255 * (0 if d <= 0 else 1 if d >= 1 else d * d * (3 - 2 * d)))
    out = Image.composite(im, sh, m).resize((size, size), Image.LANCZOS)
    out.save(os.path.join(OUT, name + '.png'), optimize=True)
    print(name, out.size)

def alpha_of(im):
    a = im.getchannel('A')
    if a.getextrema()[0] < 255: return a
    # kein Alpha: Abstand zur Hintergrundfarbe der Ecke, weich
    bg = im.getpixel((4, 4))[:3]
    d = ImageChops.difference(im.convert('RGB'), Image.new('RGB', im.size, bg)).convert('L')
    return d.point(lambda v: 0 if v < 12 else 255 if v > 80 else int((v - 12) * 255 / 68)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MinFilter(3))

def defringe(im, a):
    # Rand auf schwarzem Grund ist abgedunkelt: Farbe durch die Deckkraft teilen, sonst bleibt ein grauer Saum
    if im.getpixel((4, 4))[:3] != (0, 0, 0) and max(im.getpixel((4, 4))[:3]) > 8: return im
    px, ap = im.load(), a.load()
    for y in range(im.height):
        for x in range(im.width):
            v = ap[x, y]
            if 0 < v < 255:
                r, g, b, _ = px[x, y]; f = 255 / v
                px[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), 255)
    return im

def parts(name, out, height, n=3):
    im = Image.open(find(name)).convert('RGBA')
    a = alpha_of(im)
    # zusammenhängende Teile finden (auf verkleinerter Maske), die n größten nehmen
    k = 4; small = a.point(lambda v: 255 if v > 60 else 0).resize((im.width // k, im.height // k))
    W, H = small.size; px = small.load(); lab = [[0] * W for _ in range(H)]; boxes = []
    for y in range(H):
        for x in range(W):
            if px[x, y] and not lab[y][x]:
                lab[y][x] = len(boxes) + 1; st = [(x, y)]; b = [x, y, x, y, 0]
                while st:
                    cx, cy = st.pop(); b[0] = min(b[0], cx); b[1] = min(b[1], cy); b[2] = max(b[2], cx); b[3] = max(b[3], cy); b[4] += 1
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < W and 0 <= ny < H and px[nx, ny] and not lab[ny][nx]:
                            lab[ny][nx] = len(boxes) + 1; st.append((nx, ny))
                b.append(len(boxes) + 1); boxes.append(b)
    boxes = sorted(sorted(boxes, key=lambda b: -b[4])[:n], key=lambda b: b[0])
    assert len(boxes) == n, (name, boxes)
    runs = [(b[0] * k, b[1] * k, (b[2] + 1) * k, (b[3] + 1) * k, b[5]) for b in boxes]
    im = defringe(im, a); im.putalpha(a)
    for i, (x0, y0, x1, y1, lb) in enumerate(runs):
        # nur dieses Teil behalten: Maske aus seinem Bereich, etwas geweitet
        m = Image.new('L', (W, H)); mp = m.load()
        for y in range(H):
            for x in range(W):
                if lab[y][x] == lb: mp[x, y] = 255
        m = m.filter(ImageFilter.MaxFilter(5)).resize(im.size)
        one = im.copy(); one.putalpha(ImageChops.multiply(im.getchannel('A'), m))
        p = one.crop((max(0, x0 - 6), max(0, y0 - 6), min(im.width, x1 + 6), min(im.height, y1 + 6)))
        p = p.crop(p.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
        h = height[i] if isinstance(height, (list, tuple)) else height
        w = round(p.width * h / p.height)
        p = p.resize((w, h), Image.LANCZOS)
        p.save(os.path.join(OUT, f'{out}{i + 1}.png'), optimize=True)
        print(f'{out}{i + 1}', p.size)

tile('wasser', 512)
tile('sand', 512)
parts('felsen', 'fels', 128)
parts('wolken', 'wolke', [180, 96, 180])
