# Bewegungsstreifen aus einem Scenario-Video (Figur auf Magenta).
# Frames vorher mit: ffmpeg -i video.mp4 frames/%03d.png
# Aufruf: python3 videosprites.py frames ziel.png 36,40,42,45,49,52,55,59
# Gibt den Eintrag für SPRITES in js/figuren.js aus. Bild 1 des Videos ist die Standhaltung
# (170 px hoch, Fußpunkt fest), die Kamera steht still.
import sys
import numpy as np
from PIL import Image

src, out, idx = sys.argv[1], sys.argv[2], [int(i) for i in sys.argv[3].split(',')]

def key(i):
    a = np.asarray(Image.open(f'{src}/{i:03d}.png').convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    al = np.clip((140 - m) * 255 // 80, 0, 255)
    sp = np.clip(m - 20, 0, None) * (al < 255)     # Magenta-Saum entfärben
    return np.dstack([np.clip(r - sp, 0, 255), g, np.clip(b - sp, 0, 255), al]).astype(np.uint8)

def bbox(a):
    ys, xs = np.where(a[..., 3] > 100)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

sel = [key(i) for i in idx]
s0 = key(1)
x0, y0, x1, y1 = bbox(s0)
k = 170 / (y1 - y0)
ys, xs = np.where(s0[int(y1 - (y1 - y0) * .12):y1, :, 3] > 150)
ax, ay = xs.mean(), y1
B = [bbox(a) for a in sel]
L = max(ax - b[0] for b in B); R = max(b[2] - ax for b in B)
U = max(ay - b[1] for b in B); D = max(max(b[3] - ay for b in B), 0)
fw, fh = round((L + R) * k) + 2, round((U + D) * k) + 2
strip = Image.new('RGBA', (fw * len(sel), fh), (0, 0, 0, 0))
for i, a in enumerate(sel):
    c = Image.fromarray(a, 'RGBA').crop((round(ax - L), round(ay - U), round(ax + R), round(ay + D)))
    strip.alpha_composite(c.resize((fw - 2, fh - 2), Image.LANCZOS), (i * fw + 1, 1))
strip.save(out, optimize=True)
print(f'{{n: {len(sel)}, w: {fw}, h: {fh}, fx: {round(L * k) + 1}, fy: {round(U * k) + 1}}}')
