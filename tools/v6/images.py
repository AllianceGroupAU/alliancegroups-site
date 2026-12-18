# Make /assets/v6/<id>-w.webp (16:9 header, up to 1600 wide) and <id>-g.webp (3:2 gallery, up to 1080 wide)
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from library import LIB
repo, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
def crop(im, ratio, maxw):
    w, h = im.size
    if w / h > ratio: nw, nh = int(h * ratio), h
    else: nw, nh = w, int(w / ratio)
    l, t = (w - nw) // 2, int((h - nh) * 0.42)   # keep a little more sky/top than centre
    im = im.crop((l, t, l + nw, t + nh))
    if nw > maxw: im = im.resize((maxw, int(maxw / ratio)), Image.LANCZOS)
    return im
sizes = {}
for k, (src, alt, tags) in LIB.items():
    im = Image.open(os.path.join(repo, src)).convert('RGB')
    for suf, ratio, mw in (('w', 16/9, 1600), ('g', 3/2, 1080)):
        c = crop(im, ratio, mw); c.save(f'{out}/{k}-{suf}.webp', quality=72, method=6)
        sizes[f'{k}-{suf}'] = c.size
import json; json.dump(sizes, open(f'{out}/sizes.json', 'w'))
print(len(sizes), sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out)) // 1024, 'KB')
