# Baumfällen: Axtkopf mit flach liegender Klinge in die Video-Frames einsetzen.
# vorlage.png: Frames 60 (Ausholen, links) und 66 (Schlag, rechts) nebeneinander, 1280x720, von einem Bildmodell
# mit flacher Axt neu gezeichnet (asset_g6YTFFRMb79WKUqnJVKzG7Lm). Der Kopf wird je Frame gedreht und verschoben.
# Aufruf: python3 klinge_flach.py frames vorlage.png ziel 49:66,52:60,55:60,...   (danach videosprites.py ziel ...)
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, vorlage, out, spec = sys.argv[1:5]
Z = 3
os.makedirs(out, exist_ok=True)
Image.open(f'{src}/001.png').save(f'{out}/001.png')
gross = lambda im: np.asarray(im.convert('RGB').resize((640 * Z, 640 * Z), Image.LANCZOS)).astype(np.int32)
magenta = lambda a: np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
yy, xx = np.mgrid[0:640 * Z, 0:640 * Z]

def lage(nr):
    """Naht zwischen Holzkopf und Metall (Mitte J, Richtung u nach außen, v zur Schneide) und Maße des Holzkopfs"""
    a = gross(Image.open(f'{src}/{nr:03d}.png')); opak = magenta(a) < 100
    met = nd.binary_opening((a.max(2) - a.min(2) < 42) & (a.max(2) > 62) & opak, iterations=3)
    lab, n = nd.label(met); met = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(met, lab, range(1, n + 1))))
    holz = nd.binary_opening((a[..., 0] - a[..., 2] > 50) & (a[..., 0] > 95) & (a[..., 1] > 45) & opak, iterations=2)
    nah = nd.distance_transform_edt(~met)
    jy, jx = np.where(holz & (nah < 12)); J = np.array([jx.mean(), jy.mean()])
    u = np.linalg.svd(np.c_[jx, jy] - J, full_matrices=False)[2][0]
    if u[0] * (J[0] - 320 * Z) < 0: u = -u
    v = np.array([-u[1], u[0]]); my, mx = np.where(met)
    if (np.array([mx.mean(), my.mean()]) - J) @ v < 0: v = -v
    pu, pv = (xx - J[0]) * u[0] + (yy - J[1]) * u[1], (xx - J[0]) * v[0] + (yy - J[1]) * v[1]
    hoch = -pv[holz & (np.abs(pu) < 20) & (np.abs(pv) < 130)].min()
    innen = pu[holz & (np.abs(pv + hoch * .93) < 4) & (np.abs(pu) < 90)].min()     # Kante des Holzkopfs zum Stiel
    innen = min(innen, -25 * Z)
    return dict(a=a, opak=opak, met=met, nah=nah, J=J, u=u, v=v, pu=pu, pv=pv, hoch=hoch, innen=innen)

def kopf(p, opak, rand):
    return opak & (((p['pu'] > p['innen'] - rand) & (p['pv'] > -p['hoch'] - 25) & (p['pv'] < 220) & (p['pu'] < 150))
                   | ((p['pv'] > 3) & (p['pv'] < 220) & (p['pu'] > p['innen'] - 60) & (p['pu'] < 150)))

V = Image.open(vorlage).convert('RGB').resize((1280, 720), Image.LANCZOS)
quelle = {}
for nr, x in ((60, 0), (66, 640)):
    p = lage(nr); a = gross(V.crop((x, 40, x + 640, 680)))
    al = np.clip((140 - magenta(a)) / 80, 0, 1)
    quelle[nr] = (p, a.astype(float), al * nd.gaussian_filter(kopf(p, np.ones_like(al, bool), 11 * Z).astype(float), 1))

for part in spec.split(','):
    nr, q = (int(t) for t in part.split(':'))
    z = lage(nr); p, qa, qal = quelle[q]; s = .92 if nr in (49, 71) else 1     # angehobene Axt ist etwas verkürzt
    bg = np.median(z['a'][:60, :60].reshape(-1, 3), axis=0)
    bild = z['a'].astype(float)
    weg = kopf(z, nd.binary_dilation(z['opak'], iterations=6), 9 * Z)
    weg |= (z['nah'] < 24) & (z['pv'] > 3)
    bild[weg] = bg
    qx = p['J'][0] + (z['pu'] * p['u'][0] + z['pv'] * p['v'][0]) / s
    qy = p['J'][1] + (z['pu'] * p['u'][1] + z['pv'] * p['v'][1]) / s
    al = nd.map_coordinates(qal, [qy, qx], order=1)[..., None]
    f = np.stack([nd.map_coordinates(qa[..., c], [qy, qx], order=1) for c in range(3)], -1)
    print(nr, 'Winkel', round(np.degrees(np.arctan2(z['u'][1], z['u'][0]))), 'Kopfhöhe', round(z['hoch'] / Z, 1), 'innen', round(z['innen'] / Z, 1), 'Maßstab', round(s, 2))
    Image.fromarray(np.clip(bild * (1 - al) + f * al, 0, 255).astype(np.uint8)).resize((640, 640), Image.LANCZOS).save(f'{out}/{nr:03d}.png')
