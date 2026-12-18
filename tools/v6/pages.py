# v6: every inner page gets its own header photo, gallery photos and band backgrounds,
# picked from real Alliance job photos by the page's topic. Video stays on the homepage only.
import re, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from library import LIB
SZ = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
def wide_ok(k): return SZ.get(k + '-w', (1600, 0))[0] >= 880

# topic pools, best first. Order matters: the first match on the slug wins.
TOPICS = [
 ('meter',      ['arches', 'tape', 'stamp', 'fence-tape', 'x-marked']),
 ('solar',      ['solar', 'battens', 'skylight', 'battens-iron', 'scaffold']),
 ('roof',       ['roof-crew', 'battens', 'roof-open', 'battens-iron', 'tiles', 'valley', 'scaffold', 'skylight']),
 ('eaves|soffit',['scaffold', 'gable', 'porch-before', 'eaves-off', 'porch-after', 'frame-ladder']),
 ('fence',      ['timber', 'frame-ladder', 'fibro-wall', 'fence-tape', 'debris-frame']),
 ('fibro',      ['fibro-wall', 'frame-ladder', 'timber', 'tarp-wrap', 'stamp', 'debris-frame']),
 ('bathroom',   ['linings-out', 'bathroom', 'x-marked', 'stud-during', 'doorway']),
 ('kitchen',    ['kitchen-wrap', 'kitchen', 'linings-out', 'stud-during', 'x-marked']),
 ('vinyl|floor',['linings-out', 'floor-marked', 'slab-fan', 'stud-after']),
 ('wall-ceiling|garage-ceiling|sheeting-roof-space',['ceil-frame', 'corridor-open', 'stud-during', 'ceil-patch', 'floor-marked', 'stud-after', 'roofspace']),
 ('demolition', ['excavator', 'kubota', 'brick-pile', 'rear-brick', 'debris-frame', 'rubble']),
 ('commercial', ['hall-strip', 'corridor', 'hall-open', 'corridor-open', 'skip', 'hall-front']),
 ('soil',       ['slab-truck', 'excavator', 'rubble', 'skip']),
 ('disposal',   ['skip', 'fence-tape', 'truck-bin', 'tarp-wrap', 'rubble']),
 ('emergency|storm|leak-storm',['storm', 'ceil-hole', 'opening', 'roof-open', 'truck-bin', 'ceil-crack']),
 ('mould|flood|water-damaged',['fans', 'drying', 'opening', 'reframe', 'protect', 'room-done', 'ceil-hole']),
 ('rental|body-corporate',['corridor', 'doorway', 'protect', 'x-marked', 'room-done']),
 ('clearance|compliance|management-plan|register|documentation',['x-marked', 'doorway', 'corridor', 'stamp', 'stud-after', 'arches']),
 ('testing|inspection|pre-purchase|does-my-house|is-my-roof|mould-or-asbestos|drilled|identify',['stamp', 'roofspace', 'fibro-wall', 'trusses', 'arches', 'ceil-crack', 'x-marked', 'tiles', 'tape']),
 ('valley|skylight',['valley', 'skylight', 'tiles', 'battens']),
 ('prepare|myself|cost|about|answers',['tape', 'x-marked', 'stud-during', 'fence-tape', 'scaffold', 'doorway', 'arches', 'stud-after']),
]
# strong all-rounders for suburb, area and general pages, rotated so neighbours differ
GENERAL = ['hall-front', 'roof-crew', 'scaffold', 'battens', 'hall-strip', 'gable', 'fibro-wall', 'excavator', 'ceil-frame',
           'roof-open', 'timber', 'corridor', 'arches', 'tarp-wrap', 'brick-pile', 'frame-ladder', 'hall-open',
           'battens-iron', 'debris-frame', 'kitchen-wrap', 'stud-during', 'rear-brick', 'skip', 'doorway', 'tape']
EBAR = ['storm', 'ceil-hole', 'opening', 'truck-bin', 'roof-open']
FINAL = ['stud-after', 'porch-after', 'room-done', 'hall-front', 'slab-truck', 'tarp-wrap', 'battens-iron', 'gable']

def pick(slug, i):
    for pat, pool in TOPICS:
        if re.search(pat, slug): return pool, pat
    return None, None

def plan(slugs):
    """slug -> dict(hero, figs[list], ebar, final). Deterministic; spreads photos across pages."""
    use = {}; huse = {}; P = {}; gi = 0; ti = {}
    for n, slug in enumerate(slugs):
        pool, pat = pick(slug, n)
        if pool is None:
            G = [g for g in GENERAL if wide_ok(g)]
            h0 = G[gi % len(G)]; off = (gi * 7 + 3) % len(GENERAL); gi += 1
            pool = [h0] + [g for g in GENERAL[off:] + GENERAL[:off] if g != h0]; pat = 'general'
        else:
            k = ti.get(pat, 0); ti[pat] = k + 1
            pool = pool[k % len(pool):] + pool[:k % len(pool)]
        heroes = [p for p in pool if wide_ok(p)] or [g for g in GENERAL if wide_ok(g)]
        hero = heroes[0] if pat == 'general' else min(heroes[:4], key=lambda p: (huse.get(p, 0), heroes.index(p)))
        rest = [p for p in pool if p != hero] + [g for g in GENERAL if g != hero and g not in pool]
        figs = rest[:4]
        ebar = EBAR[n % len(EBAR)]
        fin = [f for f in FINAL[n % len(FINAL):] + FINAL if f not in (hero, *figs)][0]
        huse[hero] = huse.get(hero, 0) + 1
        for p in (hero, *figs): use[p] = use.get(p, 0) + 1
        P[slug] = dict(hero=hero, figs=figs, ebar=ebar, final=fin, topic=pat)
    return P

V6_CSS = ('<style id="v6-css">.phero .hf-poster{animation:v6z 26s cubic-bezier(.2,.6,.2,1) both}'
          '@keyframes v6z{from{transform:scale(1.14)}to{transform:scale(1.02)}}'
          '@media (prefers-reduced-motion:reduce){.phero .hf-poster{animation:none}}'
          '.pg-wide figcaption{letter-spacing:.02em}</style>')
VIDEO_RE = re.compile(r'<video id="heroFilm".*?</video>', re.S)

def esc(s): return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')

def apply(html, p):
    """returns (html, problems)"""
    bad = []
    a = lambda k: LIB[k][1]
    # 1) header: drop the shared film, put the page's own photo in, caption says what it is
    html, n = VIDEO_RE.subn('', html, count=1)
    html, n = re.subn(r'(<img class="hf-poster" src=")[^"]*(")', lambda m: m.group(1) + f'/assets/v6/{p["hero"]}-w.webp' + m.group(2), html, count=1)
    if n != 1: bad.append('poster')
    html, n = re.subn(r'(<p class="hero-film-cap mono"><i aria-hidden="true"></i><span>)[^<]*(</span>)', lambda m: m.group(1) + esc(a(p['hero'])) + m.group(2), html, count=1)
    if n != 1: bad.append('cap')
    # 2) gallery figures, in order
    figs = iter(p['figs'])
    def fig(m):
        k = next(figs, None)
        if k is None: return m.group(0)
        w, h = SZ.get(k + '-g', (1080, 720))
        return (f'<section class="pg-wide"><figure><img src="/assets/v6/{k}-g.webp" alt="{esc(a(k))}" width="{w}" height="{h}" loading="lazy" decoding="async">'
                f'<figcaption class="mono">{esc(a(k))}</figcaption></figure>')
    html = re.sub(r'<section class="pg-wide"><figure><img [^>]*><figcaption class="mono">[^<]*</figcaption></figure>', fig, html)
    # 3) emergency band and closing quote band
    html = re.sub(r'(<div class="ebar-bg" aria-hidden="true"><img src=")[^"]*(")', lambda m: m.group(1) + f'/assets/v6/{p["ebar"]}-w.webp' + m.group(2), html, count=1)
    html = re.sub(r'(<div class="final-bg" aria-hidden="true">)<picture>.*?</picture>',
                  lambda m: m.group(1) + f'<img loading="lazy" decoding="async" src="/assets/v6/{p["final"]}-w.webp" alt="" width="1600" height="900">', html, count=1, flags=re.S)
    if 'v6-css' not in html: html = html.replace('</head>', V6_CSS + '</head>', 1)
    if 'heroFilm' in html: bad.append('film-left')
    return html, bad

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    pages = sorted(os.path.relpath(os.path.join(d, 'index.html'), src) for d, _, f in os.walk(src) if 'index.html' in f and os.path.relpath(d, src) != '.')
    slugs = [os.path.dirname(x) for x in pages]
    P = plan(slugs)
    from collections import Counter
    for s in slugs:
        h = open(os.path.join(src, s, 'index.html')).read()
        h2, bad = apply(h, P[s])
        os.makedirs(os.path.join(out, s), exist_ok=True)
        open(os.path.join(out, s, 'index.html'), 'w').write(h2)
        if bad: print('PROBLEM', s, bad)
    json.dump(P, open(os.path.join(out, 'v6-plan.json'), 'w'), indent=1)
    c = Counter(P[s]['hero'] for s in slugs)
    print(len(slugs), 'pages;', len(c), 'different headers; most used:', c.most_common(5))
