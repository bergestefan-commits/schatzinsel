# Sprite-Streifen aus Einzelbildern auf grünem Hintergrund (#699c4d) freistellen, auch mit halbdurchsichtiger Schwungspur.
# Aufruf: python3 gruensprites.py ziel.png kontrollbogen.png bild1.png bild2.png ...   (Bild 1 = Standhaltung, 170 px hoch)
import sys
import numpy as np
from PIL import Image

out, bogen, *files = sys.argv[1:]
def key(f):
    a = np.asarray(Image.open(f).convert('RGB').resize((640, 640), Image.LANCZOS)).astype(float)
    bg = np.median(np.concatenate([a[:40].reshape(-1, 3), a[-40:].reshape(-1, 3)]), axis=0)
    d = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    al = np.clip(1 - d / (bg[1] - max(bg[0], bg[2])), 0, 1)
    al = np.clip((al - .16) / .72, 0, 1)
    al[:, -12:] *= np.linspace(1, 0, 12)                       # Spur am Bildrand weich auslaufen lassen
    c = np.where(al[..., None] > .02, (a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .02), 0)
    c[..., 1] = np.minimum(c[..., 1], (np.where(al < .95, (c[..., 0] + c[..., 2]) / 2, np.maximum(c[..., 0], c[..., 2]) + 4)))
    return np.dstack([np.clip(c, 0, 255), al * 255]).astype(np.uint8)
def bbox(a, t):
    ys, xs = np.where(a[..., 3] > t); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

S = [key(f) for f in files]
x0, y0, x1, y1 = bbox(S[0], 100); k = 170 / (y1 - y0)
fuss = S[0][int(y1 - (y1 - y0) * .12):y1, :, 3] > 150
ax, ay = np.where(fuss)[1].mean(), y1
B = [bbox(a, 25) for a in S]
L = max(ax - b[0] for b in B); R = max(b[2] - ax for b in B); U = max(ay - b[1] for b in B); D = max(max(b[3] - ay for b in B), 0)
fw, fh = round((L + R) * k) + 2, round((U + D) * k) + 2
strip = Image.new('RGBA', (fw * len(S), fh))
for i, a in enumerate(S):
    c = Image.fromarray(a, 'RGBA').crop((round(ax - L), round(ay - U), round(ax + R), round(ay + D)))
    strip.alpha_composite(c.resize((fw - 2, fh - 2), Image.LANCZOS), (i * fw + 1, 1))
strip.save(out, optimize=True)
W = Image.new('RGBA', (640 * 3, 640 * 2), (0x69, 0x9c, 0x4d, 255))   # für den Image Slicer / Grid Maker in Scenario
for i, a in enumerate(S[:6]): W.alpha_composite(Image.fromarray(a, 'RGBA'), (i % 3 * 640, i // 3 * 640))
W.convert('RGB').save(bogen, optimize=True)
print(f'{{n: {len(S)}, w: {fw}, h: {fh}, fx: {round(L * k) + 1}, fy: {round(U * k) + 1}}}')
