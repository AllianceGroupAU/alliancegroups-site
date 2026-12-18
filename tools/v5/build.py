# Rebuild the v5 outputs from the 10 Dec live snapshot + converted pages.
# usage: python3 -I tools/v5/build.py OUTDIR PAGE_LIST_DIR
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import transform, copy as cp
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SNAP = os.path.join(root, 'live-snapshot/2026-12-10'); CONV = os.path.join(root, 'homepage-v4/converted')
out, listdir = sys.argv[1], sys.argv[2]
pages = sorted(os.path.relpath(r, listdir) for r, _, fs in os.walk(listdir) if 'index.html' in fs and r != listdir)
def src(d):
    p = os.path.join(CONV, d, 'index.html')
    return p if os.path.exists(p) else os.path.join(SNAP, d, 'index.html')
h = open(os.path.join(SNAP, 'index.html')).read()
h, ok = transform.home(h); h, miss = cp.apply(h); h, nf = transform.fixes(h)
assert ok and not miss, (ok, miss)
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w').write(h)
print('home fixes', nf)
tot = 0
for d in pages:
    s = open(src(d)).read(); s, ch = transform.inner(s); s, nf = transform.fixes(s); tot += nf
    assert ch, d
    os.makedirs(os.path.join(out, d), exist_ok=True); open(os.path.join(out, d, 'index.html'), 'w').write(s)
print(len(pages), 'inner pages; footer/phone fixes', tot)
