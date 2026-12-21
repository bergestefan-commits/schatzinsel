"""6.13 Scenario-Probe: zerlegt einen Bewegungsbogen (4x2 Bilder, Seedream 5.5) in einen Streifen fürs Spiel.
Aufruf: python3 tools/sprites.py <bogen.png> <ziel.png> [figurbild.png] [reihenfolge, z.B. 0,1,2,3,4,5,2,7 oder -] [raster, z.B. 4x4]
- Raster: Spalten x Reihen des Bogens (Standard 4x2). Bei mehr als 2 Reihen (Figurbogen: Stehen, Loslaufen, Laufen)
  wird das erste Bild (Stehen) so hoch wie das Figurbild.
- Reihenfolge: welches Bild des Bogens an welche Stelle kommt (um ein missratenes Bild durch ein ähnliches zu ersetzen).
- Hintergrund: durchsichtig (Scenario 'transparent') oder schwarz (wird wie in tools/figuren.py per Flutfüllung entfernt).
- Maßstab: die kleinste Bildhöhe (ein Bild, in dem nichts über den Kopf ragt) wird so hoch wie das Figurbild (Standard 170 px).
- Lage: jedes Bild behält seine Lage in seiner Zelle (so bleibt die Bewegung, wie gemalt). Fußpunkt je Reihe =
  Mitte und Unterkante der Stiefel (dunkelbraune Pixel unten), gemittelt über die Reihe.
Ergebnis: Streifen mit gleich großen Bildern, Fußpunkt in jedem Bild an derselben Stelle; Maße auf der Konsole."""
import sys, json
from PIL import Image, ImageChops, ImageDraw

src, dst = sys.argv[1], sys.argv[2]
ref_h = Image.open(sys.argv[3]).height if len(sys.argv) > 3 else 170
GC, GR = (int(v) for v in sys.argv[5].split('x')) if len(sys.argv) > 5 else (4, 2)
N = GC * GR
order = [int(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 and sys.argv[4] != '-' else list(range(N))
im = Image.open(src).convert('RGBA')
a = im.getchannel('A')
if a.getextrema()[0] == 255:   # kein Alpha: schwarzer Grund, mit dem Rand verbunden
    if min(im.getpixel((0, 0))[:3]) > 200:   # weißer Grund (GPT ohne Transparenz): hellste Kanal-Untergrenze
        v = ImageChops.darker(ImageChops.darker(im.getchannel('R'), im.getchannel('G')), im.getchannel('B'))
        reg = v.point(lambda c: 255 if c >= 232 else 0)
    else:
        v = ImageChops.lighter(ImageChops.lighter(im.getchannel('R'), im.getchannel('G')), im.getchannel('B'))
        reg = v.point(lambda c: 255 if c <= 24 else 0)
    for p in [(0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)]: ImageDraw.floodfill(reg, p, 128)
    a = reg.point(lambda c: 0 if c == 128 else 255)
    im.putalpha(a)
W, H = im.size; cw, ch = W // GC, H // GR
cells = [(c * cw, r * ch) for r in range(GR) for c in range(GC)]
# Teile, die über die Zellgrenze ragen (z.B. eine ausgeholte Hacke), gehören zu der Zelle, in der der größte Teil liegt:
# zusammenhängende Flächen auf einer verkleinerten Maske suchen und jeder Zelle ihre Flächen zuordnen
q = 4; sm = a.resize((W // q, H // q)).point(lambda v: 255 if v > 40 else 0); sp = sm.load(); sw, sh = sm.size
lab = [[-1] * sw for _ in range(sh)]; owner = []
for yy in range(sh):
    for xx in range(sw):
        if sp[xx, yy] and lab[yy][xx] < 0:
            cid = len(owner); st = [(xx, yy)]; lab[yy][xx] = cid; cnt = [0] * N
            while st:
                x1, y1 = st.pop(); cnt[min(GR - 1, y1 * q // ch) * GC + min(GC - 1, x1 * q // cw)] += 1
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    x2, y2 = x1 + dx, y1 + dy
                    if 0 <= x2 < sw and 0 <= y2 < sh and sp[x2, y2] and lab[y2][x2] < 0: lab[y2][x2] = cid; st.append((x2, y2))
            owner.append(cnt.index(max(cnt)) if sum(cnt) >= 12 else -1)   # winzige Punkte weglassen
masks = []
for i in range(N):
    m = Image.new('L', (sw, sh), 0); mp = m.load()
    for yy in range(sh):
        for xx in range(sw):
            if lab[yy][xx] >= 0 and owner[lab[yy][xx]] == i: mp[xx, yy] = 255
    masks.append(m.resize((W, H)))
frames = []
for i in range(N):
    f = Image.new('RGBA', im.size, (0, 0, 0, 0)); f.paste(im, (0, 0), masks[i]); frames.append(f)
# Rahmen je Bild relativ zu seiner Zelle (darf über die Zelle hinausragen)
boxes = []
for (x0, y0), f in zip(cells, frames):
    b = f.getchannel('A').point(lambda v: 255 if v > 100 else 0).getbbox(); boxes.append((b[0] - x0, b[1] - y0, b[2] - x0, b[3] - y0))
hmin = min(b[3] - b[1] for b in boxes)
k = ref_h / (boxes[0][3] - boxes[0][1] if GR > 2 else hmin)
# Stiefel: dunkelbraune Pixel im unteren Viertel des Bildes
feet = []
for (x0, y0), b, fr in zip(cells, boxes, frames):
    px = fr.load()
    top = b[1] + (b[3] - b[1]) * .7; xs = []; ys = []
    for yy in range(int(y0 + top), y0 + b[3]):
        for xx in range(x0 + b[0], x0 + b[2]):
            r, g, bb, al = px[xx, yy]
            if al > 150 and r > g > bb and r < 150 and r - bb > 25: xs.append(xx - x0); ys.append(yy - y0)
    feet.append((sum(xs) / len(xs), max(ys)) if xs else ((b[0] + b[2]) / 2, b[3]))
rows = [feet[r * GC:(r + 1) * GC] for r in range(GR)]
anchor = [(sum(f[0] for f in r) / GC, sum(f[1] for f in r) / GC) for r in rows]
# gemeinsamer Ausschnitt um den Fußpunkt, der alle Bilder fasst
L = max(anchor[i // GC][0] - b[0] for i, b in enumerate(boxes)); R = max(b[2] - anchor[i // GC][0] for i, b in enumerate(boxes))
U = max(anchor[i // GC][1] - b[1] for i, b in enumerate(boxes)); D = max(b[3] - anchor[i // GC][1] for i, b in enumerate(boxes))
fw, fh = round((L + R) * k) + 2, round((U + D) * k) + 2
strip = Image.new('RGBA', (fw * len(order), fh), (0, 0, 0, 0))
for pos, i in enumerate(order):
    x0, y0 = cells[i]; ax, ay = anchor[i // GC]
    cut = frames[i].crop((round(x0 + ax - L), round(y0 + ay - U), round(x0 + ax + R), round(y0 + ay + D)))
    strip.alpha_composite(cut.resize((fw - 2, fh - 2), Image.LANCZOS), (pos * fw + 1, 1))
strip.save(dst)
print(json.dumps({'n': len(order), 'w': fw, 'h': fh, 'fx': round(L * k) + 1, 'fy': round(U * k) + 1}))
