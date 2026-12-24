"""6.23 Sense für den Bauern: bereitet das Scenario-Bild (Seedream 5.5, durchsichtiger Grund) fürs Spiel auf.
Aufruf: python3 tools/sense.py <sense.png>   Ergebnis: grafik/stil/fig_sense.png"""
import sys, os
from PIL import Image

im = Image.open(sys.argv[1]).convert('RGBA')
a = im.getchannel('A')
im = im.crop(a.point(lambda v: 255 if v > 60 else 0).getbbox())
f = 160 / max(im.size)
im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'grafik', 'stil', 'fig_sense.png')
im.save(ziel, optimize=True)
print(im.size, im.getchannel('A').getextrema())
