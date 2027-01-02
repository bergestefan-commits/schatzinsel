# Laufstreifen aus einem Scenario-Video mit mehreren Figuren nebeneinander auf Magenta.
# Frames vorher mit: ffmpeg -i video.mp4 frames/%03d.png
# Aufruf: python3 laufstreifen.py frames x0 x1 standbild.png ziel.png [erstes Bild]
# x0..x1 = Spalten der Figur im Video. Sucht selbst die Länge eines Doppelschritts und nimmt daraus 8 Bilder.
# Bild 0 im Streifen ist die Standhaltung, Bilder 1-8 der Laufzyklus. Kopf bleibt ruhig, Größe wie das Standbild.
import sys
import numpy as np
from PIL import Image

src, x0, x1, stand, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
start = int(sys.argv[6]) if len(sys.argv) > 6 else 30

def key(i):
    a = np.asarray(Image.open(f'{src}/{i:03d}.png').convert('RGB')).astype(np.int32)[:, x0:x1]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    al = np.clip((140 - m) * 255 // 80, 0, 255)
    sp = np.clip(m - 20, 0, None) * (al < 255)
    return np.dstack([np.clip(r - sp, 0, 255), g, np.clip(b - sp, 0, 255), al]).astype(np.uint8)

F = {i: key(i) for i in range(1, 98)}
def box(a):
    ys, xs = np.where(a[..., 3] > 100); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def kopf(a):                                   # Mitte des oberen Drittels
    b = box(a); h = (b[3] - b[1]) // 3; ys, xs = np.where(a[b[1]:b[1] + h, :, 3] > 100); return (np.percentile(xs, 95) + np.percentile(xs, 5)) / 2
grau = {i: a[..., :3].mean(2) * (a[..., 3] / 255) for i, a in F.items()}
def diff(p): return np.mean([np.abs(grau[i] - grau[i + p])[int(a_b[3] - 90):].mean() for i in range(start, 97 - p)])
a_b = box(F[1])
P = min(range(14, 34), key=diff)
sel = [1] + [round(start + k * P / 8) for k in range(8)]
b0 = box(F[1]); k = Image.open(stand).height / (b0[3] - b0[1])
boden = max(box(F[i])[3] for i in sel[1:])
ys, xs = np.where(F[1][int(b0[3] - (b0[3] - b0[1]) * .12):b0[3], :, 3] > 150)
fuss = xs.mean() - kopf(F[1])                  # Fußpunkt relativ zum Kopf
A = [(kopf(F[i]) + fuss, b0[3] if n == 0 else boden) for n, i in enumerate(sel)]
B = [box(F[i]) for i in sel]
L = max(a[0] - b[0] for a, b in zip(A, B)) + 1; R = max(b[2] - a[0] for a, b in zip(A, B)) + 1; U = max(a[1] - b[1] for a, b in zip(A, B)) + 1
fw, fh = round((L + R) * k) + 2, round(U * k) + 2
strip = Image.new('RGBA', (fw * len(sel), fh))
for n, (i, (ax, ay)) in enumerate(zip(sel, A)):
    im = \
        Image.fromarray(F[i], 'RGBA').transform((round((L + R) * 2), round(U * 2)), Image.AFFINE, (.5, 0, ax - L, 0, .5, ay - U), Image.BICUBIC)
    strip.alpha_composite(im.resize((fw - 2, fh - 2), Image.LANCZOS), (n * fw + 1, 1))
strip.save(out, optimize=True)
print(f'Doppelschritt {P} Bilder, gewählt {sel}', file=sys.stderr)
print(f'{{n: {len(sel)}, w: {fw}, h: {fh}, fx: {round(L * k) + 1}, fy: {round(U * k) + 1}}}')
