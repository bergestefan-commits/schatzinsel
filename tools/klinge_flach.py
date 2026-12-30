# Baumfällen: Klinge der Axt flach (waagrecht zum Boden) legen. Nimmt Video-Frames auf Magenta,
# trennt das Metall ab und setzt es verkürzt an den Stielkopf: beim Ausholen (links) zur Kamera,
# beim Schlag (rechts) von der Kamera weg, also immer mit der Schneide voraus.
# Aufruf: python3 klinge_flach.py frames ziel 49:auf,52:ab,...   (danach videosprites.py ziel ...)
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, out, spec = sys.argv[1:4]
Z, KURZ, RAND = 4, .36, 9            # Arbeitsmaßstab, Verkürzung, Umrissbreite
DUNKEL = np.array([46, 24, 30])
os.makedirs(out, exist_ok=True)
Image.open(f'{src}/001.png').save(f'{out}/001.png')
for part in spec.split(','):
    nr, art = part.split(':'); nr = int(nr)
    im = Image.open(f'{src}/{nr:03d}.png').convert('RGB'); W, H = im.size
    a = np.asarray(im.resize((W * Z, H * Z), Image.LANCZOS)).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = np.median(a[:80, :80].reshape(-1, 3), axis=0)
    opak = np.minimum(r, b) - g < 100
    metall = (a.max(2) - a.min(2) < 42) & (a.max(2) > 62) & opak
    metall = nd.binary_opening(metall, iterations=4)
    lab, n = nd.label(metall)
    metall = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(metall, lab, range(1, n + 1))))
    metall = nd.binary_closing(metall, iterations=6)
    holz = nd.binary_opening((r - b > 50) & (r > 95) & (g > 45) & opak, iterations=3)
    nah = nd.distance_transform_edt(~metall)
    jy, jx = np.where(holz & (nah < 16))                 # Naht zwischen Holz und Metall
    J = np.array([jx.mean(), jy.mean()])
    u = np.linalg.svd(np.c_[jx, jy] - J, full_matrices=False)[2][0]
    my, mx = np.where(metall); v = np.array([-u[1], u[0]])
    if (np.array([mx.mean(), my.mean()]) - J) @ v < 0: v = -v
    # Höhe des Holzkopfs quer zum Stiel
    hy, hx = np.where(holz); q = np.c_[hx, hy] - J
    hoch = -np.percentile((q @ v)[(np.abs(q @ u) < 30) & (np.abs(q @ v) < 170)], 1)
    yy, xx = np.mgrid[0:H * Z, 0:W * Z]
    P = np.stack([xx - J[0], yy - J[1]], -1); pu, pv = P @ u, P @ v
    weg = (nah < 30) & (pv > 4) & ~holz
    s = KURZ if art == 'ab' else -KURZ
    ziel = pv - 2 if art == 'ab' else pv + hoch - 2
    qx, qy = J[0] + pu * u[0] + ziel / s * v[0], J[1] + pu * u[1] + ziel / s * v[1]
    neu = nd.map_coordinates(metall.astype(float), [qy, qx], order=1) > .5
    farbe = np.stack([nd.map_coordinates(nd.gaussian_filter(a[..., c].astype(float), 1), [qy, qx], order=1) for c in range(3)], -1)
    rest = opak & ~weg
    bild = np.where(rest[..., None], a, bg)
    rand = nd.distance_transform_edt(~neu) < RAND
    saum = (nd.distance_transform_edt(~(holz & (np.abs(pu) < 120) & (np.abs(pv) < 170))) < RAND) & weg
    bild[(rand | saum) & ~rest] = DUNKEL
    m = neu & ~rest
    bild[m] = np.clip(farbe[m] * 1.08 + 8, 0, 255)
    Image.fromarray(bild.astype(np.uint8)).resize((W, H), Image.LANCZOS).save(f'{out}/{nr:03d}.png')
