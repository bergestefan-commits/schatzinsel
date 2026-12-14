"""6.13 Arme: löst die Arme aus den Figurbildern (grafik/stil/fig_*.png) heraus, damit der Code sie bewegen kann.
Aufruf: python3 tools/arme.py [vorschau.png]
Für jede Figur stehen unten zwei Arme: 'nah' (im Bild links, vor dem Körper) und 'fern' (im Bild rechts, an der Brust vorne).
Je Arm: Umriss (Vieleck in Bildpixeln), Schulter (Drehpunkt), Hand (wo das Werkzeug sitzt) und 'hinten' =
der Teil des Lochs, hinter dem Körper liegt; dort wird das Loch mit den Farben ringsum aufgefüllt, der Rest wird durchsichtig.
Ergebnis: grafik/stil/fig_<name>_rumpf.png, fig_<name>_arm1.png (nah), fig_<name>_arm2.png (fern), alle so groß wie das Figurbild,
dazu die Zahlen für js/figuren.js (ARME) auf der Konsole."""
import sys, os, json
from PIL import Image, ImageDraw, ImageChops, ImageFilter

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil')
ARME = {
  'spieler': {
    'nah':  {'um': [(24,85),(46,83),(47,100),(42,112),(39,132),(19,133),(18,110),(19,95)], 'sch': (36,90), 'hand': (28,124),
             'hinten': [(18,83),(48,83),(48,134),(18,134)]},
    'fern': {'um': [(77,86),(90,87),(94,105),(94,127),(80,127),(80,108),(76,100)], 'sch': (82,91), 'hand': (87,118),
             'hinten': [(74,86),(80,86),(80,127),(74,127)]}},
  'haendler': {
    'nah':  {'um': [(10,83),(32,79),(38,92),(34,108),(29,129),(3,129),(1,105),(3,92)], 'sch': (24,90), 'hand': (14,120),
             'hinten': [(16,80),(39,80),(36,130),(12,130)]},
    'fern': {'um': [(98,84),(110,85),(115,100),(115,123),(100,123),(99,104)], 'sch': (103,90), 'hand': (108,113),
             'hinten': [(95,84),(101,84),(101,123),(95,123)]}},
  'bew1': {
    'nah':  {'um': [(8,80),(28,81),(30,100),(27,112),(27,127),(5,127),(3,104),(4,90)], 'sch': (20,88), 'hand': (14,118),
             'hinten': [(22,80),(32,80),(32,127),(24,127)]},
    'fern': {'um': [(66,82),(78,83),(82,100),(82,123),(70,123),(66,104)], 'sch': (72,88), 'hand': (76,115),
             'hinten': [(63,82),(69,82),(69,123),(63,123)]}},
  'bew2': {
    'nah':  {'um': [(30,87),(48,85),(49,100),(45,110),(45,123),(29,123),(27,104),(26,92)], 'sch': (40,90), 'hand': (37,116),
             'hinten': [(38,85),(50,85),(50,124),(28,124),(30,108)]},
    'fern': {'um': [(76,86),(86,87),(90,100),(90,119),(79,119),(77,102)], 'sch': (81,91), 'hand': (84,112),
             'hinten': [(73,86),(80,86),(80,119),(73,119)]}},
  'bew3': {
    'nah':  {'um': [(5,78),(26,79),(28,95),(26,108),(26,123),(3,123),(0,100),(1,86)], 'sch': (18,86), 'hand': (12,112),
             'hinten': [(20,79),(30,79),(30,123),(22,123)]},
    'fern': {'um': [(72,80),(84,81),(89,98),(89,121),(76,121),(72,100)], 'sch': (78,86), 'hand': (82,112),
             'hinten': [(69,80),(75,80),(75,121),(69,121)]}},
  'bew4': {
    'nah':  {'um': [(20,79),(38,77),(40,92),(37,104),(37,118),(21,118),(18,100),(16,88)], 'sch': (30,84), 'hand': (28,110),
             'hinten': [(32,78),(42,78),(42,118),(30,118)]},
    'fern': {'um': [(68,80),(80,80),(87,92),(85,113),(72,113),(70,96)], 'sch': (74,85), 'hand': (78,106),
             'hinten': [(65,80),(72,80),(72,113),(65,113)]}},
}

def mask(size, poly):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); return m

def fill_hole(im, hole, side):
    """Loch zeilenweise auffüllen: Farbe vom Körper daneben holen (side +1: Körper rechts vom Loch, -1: links),
    3 px hinter der Lochkante, damit nicht die dunkle Randlinie des Arms hineingezogen wird."""
    W, H = im.size; px = im.load(); hp = hole.load()
    for y in range(H):
        xs = [x for x in range(W) if hp[x, y]]
        if not xs: continue
        edge = max(xs) + 1 if side > 0 else min(xs) - 1
        src = min(W - 1, max(0, edge + 3 * side))
        c = px[src, y] if px[src, y][3] > 200 else (px[edge, y] if 0 <= edge < W else (0, 0, 0, 0))
        for x in xs: px[x, y] = c

out = {}
prev = []
for name, arms in ARME.items():
    im = Image.open(os.path.join(D, f'fig_{name}.png')).convert('RGBA')
    rumpf = im.copy(); res = {}
    for i, key in enumerate(('nah', 'fern')):
        a = arms[key]
        # Umriss um 2 px weiten (dunkle Randlinie des Arms soll mit), aber nicht in den Körper dahinter
        m = ImageChops.subtract(mask(im.size, a['um']).filter(ImageFilter.MaxFilter(5)), mask(im.size, a['hinten']))
        m = ImageChops.lighter(m, mask(im.size, a['um']))
        arm = Image.new('RGBA', im.size, (0, 0, 0, 0)); arm.paste(im, (0, 0), m)
        arm.save(os.path.join(D, f'fig_{name}_arm{i + 1}.png'))
        # Loch im Rumpf: ganz ausschneiden, dann nur den Teil 'hinten' wieder auffüllen
        clear = Image.new('RGBA', im.size, (0, 0, 0, 0)); rumpf.paste(clear, (0, 0), m)
        hole = Image.new('L', im.size, 0); hole.paste(m, (0, 0), mask(im.size, a['hinten']))
        fill_hole(rumpf, hole, 1 if key == 'nah' else -1)
        res[key] = {'sch': a['sch'], 'hand': a['hand']}
    rumpf.save(os.path.join(D, f'fig_{name}_rumpf.png'))
    out[name] = [list(res['nah']['sch']) + list(res['nah']['hand']), list(res['fern']['sch']) + list(res['fern']['hand'])]
    prev.append((im, rumpf, arms))
print('const ARME = ' + json.dumps(out).replace(' ', '') + ';')

if len(sys.argv) > 1:
    S = 4; Wt = sum(p[0].width for p in prev) * 2 * S + 40 * S; Ht = 175 * S
    c = Image.new('RGBA', (Wt, Ht), (150, 200, 150, 255)); x = 0
    for im, rumpf, arms in prev:
        a = im.resize((im.width * S, im.height * S), Image.NEAREST); c.alpha_composite(a, (x, 0))
        d = ImageDraw.Draw(c)
        for key, col in (('nah', (255, 0, 0, 255)), ('fern', (0, 0, 255, 255))):
            d.polygon([(px * S + x, py * S) for px, py in arms[key]['um']], outline=col)
            for p in ('sch', 'hand'):
                X, Y = arms[key][p]; d.ellipse([X * S + x - 4, Y * S - 4, X * S + x + 4, Y * S + 4], fill=col)
        x += im.width * S
        c.alpha_composite(rumpf.resize((im.width * S, im.height * S), Image.NEAREST), (x, 0)); x += im.width * S + 6 * S
    c.save(sys.argv[1])
