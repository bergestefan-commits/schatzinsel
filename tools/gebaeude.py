"""6.4 Neue Gebäude: bereitet die Scenario-Bögen (Seedream 5.5) fürs Spiel auf.
Aufruf: python3 tools/gebaeude.py <Ordner mit den Bögen>
Jeder Bogen (png oder jpg) zeigt mehrere Gebäude in Reihen auf schwarzem oder durchsichtigem Grund,
schräg von oben über Eck (Iso-3D, Entscheidung Stefan 11.12.).
Fehlt ein Bogen, wird er übersprungen. Die Teile werden nach Reihen (oben nach unten), dann von links nach rechts benannt.
Freistellen: Schwarz, das vom Rand aus erreichbar ist, wird durchsichtig. Dunkle Umrisse und Fenster
im Inneren bleiben deckend (anders als in natur.py, dort wurde der Rand aufgehellt).
Ergebnis: grafik/stil/<name>.png, Höhe in Pixeln wie unten angegeben (etwa doppelte Spielgröße)."""
import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
os.makedirs(OUT, exist_ok=True)
SHEETS = {
    'haus-iso': [('haus', 230)],
    'haeuser': [('zelt', 170), ('home', 230), ('home2', 270), ('steinhaus', 230), ('haendler', 200), ('schule', 260)],
    'werkstaetten': [('lager', 220), ('ziegelei', 240), ('schmiede', 230), ('fischer', 220), ('baecker', 240), ('brunnen', 190)],
    'dinge': [('feld', 140), ('mine', 190), ('geruest', 240), ('kiste', 80), ('truhe', 90), ('boot', 170), ('bauplatz', 170)],
    'werkstaetten39': [('goldschmiede', 240), ('eisenhuette', 250), ('muehle', 280), ('saegewerk', 230)],
    'hafen': [('steg', 220), ('hafen', 420)],
    'deko': [('d_fahnen', 180), ('d_garten', 110), ('d_ritter', 170), ('d_brunnen', 160), ('d_statue', 200), ('d_pokal', 160)],
    'burg': [('burg1', 120), ('burg2', 240), ('burg3', 420), ('burg4', 440)],
}

def find(name):
    for ext in ('.png', '.jpg', '.jpeg'):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p): return p
    return None

def alpha_of(im):
    a = im.getchannel('A')
    if a.getextrema()[0] < 255: return a
    bg = im.getpixel((4, 4))[:3]
    d = ImageChops.difference(im.convert('RGB'), Image.new('RGB', im.size, bg)).convert('L')
    m = d.point(lambda v: 255 if v > 14 else 0).filter(ImageFilter.MedianFilter(3))
    # vom Rand aus erreichbarer Hintergrund (mit 1 Pixel Rahmen, damit die Flutung überall ansetzt)
    f = Image.new('L', (im.width + 2, im.height + 2), 0); f.paste(m, (1, 1))
    ImageDraw.floodfill(f, (0, 0), 128)
    f = f.crop((1, 1, im.width + 1, im.height + 1))
    a = f.point(lambda v: 0 if v == 128 else 255)
    return a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))

def ohne_saum(im, a):
    """Seedream legt manchmal einen weißgrauen Schlagschatten an den Sockel: vom Durchsichtigen aus wegfluten."""
    r, gr, b, _ = im.split()
    hell = ImageChops.darker(ImageChops.darker(r, gr), b).point(lambda v: 255 if v > 185 else 0)
    kalt = ImageChops.subtract(b, r, 1, 4).point(lambda v: 255 if v >= 2 else 0)  # nicht wärmer als Grau (Stein ist beige)
    weg = ImageChops.multiply(hell, kalt)
    offen = a.point(lambda v: 255 if v < 128 else 0)
    frei = ImageChops.lighter(offen, weg)
    f = Image.new('L', (im.width + 2, im.height + 2), 255); f.paste(frei, (1, 1))
    ImageDraw.floodfill(f, (0, 0), 128)
    f = f.crop((1, 1, im.width + 1, im.height + 1))
    return ImageChops.multiply(a, f.point(lambda v: 0 if v == 128 else 255))

def parts(a, n):
    k = 4
    small = a.point(lambda v: 255 if v > 100 else 0).resize((a.width // k, a.height // k)).filter(ImageFilter.MaxFilter(5))
    W, H = small.size; px = small.load(); lab = [[0] * W for _ in range(H)]; boxes = []
    for y in range(H):
        for x in range(W):
            if px[x, y] and not lab[y][x]:
                i = len(boxes) + 1; lab[y][x] = i; st = [(x, y)]; b = [x, y, x, y, 0, i]
                while st:
                    cx, cy = st.pop(); b[0] = min(b[0], cx); b[1] = min(b[1], cy); b[2] = max(b[2], cx); b[3] = max(b[3], cy); b[4] += 1
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < W and 0 <= ny < H and px[nx, ny] and not lab[ny][nx]:
                            lab[ny][nx] = i; st.append((nx, ny))
                boxes.append(b)
    boxes = sorted(boxes, key=lambda b: -b[4])[:n]
    assert len(boxes) == n, f'{len(boxes)} Teile gefunden, {n} erwartet'
    # Reihen: Teile, deren Mitte unter der Unterkante eines anderen liegt, gehören in eine spätere Reihe
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], [boxes[0]]
    for b in boxes[1:]:
        if (b[1] + b[3]) / 2 > max(c[3] for c in cur): rows.append(cur); cur = [b]
        else: cur.append(b)
    rows.append(cur)
    out = [b for r in rows for b in sorted(r, key=lambda b: b[0])]
    masks = []
    for b in out:
        m = Image.new('L', (W, H)); mp = m.load()
        for y in range(b[1], b[3] + 1):
            for x in range(b[0], b[2] + 1):
                if lab[y][x] == b[5]: mp[x, y] = 255
        masks.append(m.filter(ImageFilter.MaxFilter(3)).resize(a.size))
    return masks

for sheet, names in SHEETS.items():
    p = find(sheet)
    if not p: print('übersprungen:', sheet); continue
    im = Image.open(p).convert('RGBA')
    a = alpha_of(im); im.putalpha(a)
    if sheet == 'deko': a = ohne_saum(im, a); im.putalpha(a)
    cut = []
    for m in parts(a, len(names)):
        one = im.copy(); one.putalpha(ImageChops.multiply(a, m))
        cut.append(one.crop(one.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()))
    # Burg: alle Stufen im selben Maßstab (Höhe der letzten Stufe gibt ihn vor), damit sie genau übereinander passen
    same = sheet == 'burg' and names[-1][1] / cut[-1].height
    for (name, h), q in zip(names, cut):
        if same: h = round(q.height * same)
        w = round(q.width * h / q.height)
        q = q.resize((w, h), Image.LANCZOS)
        q.save(os.path.join(OUT, name + '.png'), optimize=True)
        print(sheet, name, q.size)
