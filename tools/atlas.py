"""Baut grafik/atlas.png + grafik/atlas.json aus dem Tiny-Swords-Gratispaket (Pixel Frog).
Aufruf: python3 tools/atlas.py "<Pfad>/Tiny Swords (Free Pack)"
Es kommen nur die Bilder ins Repository, die das Spiel wirklich benutzt."""
import sys, json, os
from PIL import Image

B = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'grafik')
PAWN = (32, 40, 160, 144)  # Ausschnitt je Pawn-Frame (128x104, Füße bei y=95)

def L(p): return Image.open(os.path.join(B, p)).convert('RGBA')
def strip(p, fw, n=None, crop=None):
    im = L(p); n = n or im.size[0] // fw
    fr = [im.crop((i*fw, 0, i*fw+fw, im.size[1])) for i in range(n)]
    if crop: fr = [f.crop(crop) for f in fr]
    return fr

S = {}
S['grass'] = [L('Terrain/Tileset/Tilemap_color1.png').crop((0, 0, 256, 256))]
S['foam'] = strip('Terrain/Tileset/Water Foam.png', 192, 8)
S['tree1'] = strip('Terrain/Resources/Wood/Trees/Tree1.png', 192)
S['tree2'] = strip('Terrain/Resources/Wood/Trees/Tree2.png', 192)
S['tree3'] = strip('Terrain/Resources/Wood/Trees/Tree3.png', 192)
S['stump'] = [L('Terrain/Resources/Wood/Trees/Stump 1.png')]
S['stump3'] = [L('Terrain/Resources/Wood/Trees/Stump 3.png')]
for k in ('House1', 'House2', 'House3', 'Castle', 'Tower'):
    S['b_' + k.lower()] = [L(f'Buildings/Blue Buildings/{k}.png')]
S['y_house3'] = [L('Buildings/Yellow Buildings/House3.png')]
pw = 'Units/Blue Units/Pawn/'
S['p_idle'] = strip(pw + 'Pawn_Idle.png', 192, crop=PAWN)
S['p_run'] = strip(pw + 'Pawn_Run.png', 192, crop=PAWN)
S['p_idle_pick'] = strip(pw + 'Pawn_Idle Pickaxe.png', 192, crop=PAWN)
S['p_run_pick'] = strip(pw + 'Pawn_Run Pickaxe.png', 192, crop=PAWN)
S['p_pick'] = strip(pw + 'Pawn_Interact Pickaxe.png', 192, crop=PAWN)
S['p_axe'] = strip(pw + 'Pawn_Interact Axe.png', 192, crop=PAWN)
S['trader'] = strip('Units/Yellow Units/Pawn/Pawn_Idle.png', 192, crop=PAWN)
S['sheep'] = strip('Terrain/Resources/Meat/Sheep/Sheep_Idle.png', 128)
S['gold'] = [L('Terrain/Resources/Gold/Gold Stones/Gold Stone 6.png')]
S['rock'] = [L('Terrain/Decorations/Rocks/Rock3.png')]
S['bush'] = strip('Terrain/Decorations/Bushes/Bushe1.png', 128)
S['wrock'] = strip('Terrain/Decorations/Rocks in the Water/Water Rocks_01.png', 64)
for i in (1, 4):
    c = L(f'Terrain/Decorations/Clouds/Clouds_0{i}.png'); S[f'cloud{i}'] = [c.crop(c.getbbox())]

# Regale packen: jede Bildfolge in einer Reihe
MAXW = 2048
rows, x, y, rh, meta = [], 0, 0, 0, {}
items = sorted(S.items(), key=lambda kv: -kv[1][0].size[1])
place = []
for k, fr in items:
    fw, fh = fr[0].size; w = fw * len(fr)
    if x + w > MAXW: x, y, rh = 0, y + rh + 2, 0
    place.append((k, fr, x, y)); meta[k] = [x, y, fw, fh, len(fr)]
    x += w + 2; rh = max(rh, fh)
H = y + rh
atlas = Image.new('RGBA', (MAXW, H), (0, 0, 0, 0))
for k, fr, x0, y0 in place:
    for i, f in enumerate(fr): atlas.alpha_composite(f, (x0 + i * f.size[0], y0))
atlas.save(os.path.join(OUT, 'atlas.png'), optimize=True)
json.dump(meta, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
print(atlas.size, os.path.getsize(os.path.join(OUT, 'atlas.png')))
