"""Calm edits to the LIVE pages (preview only until the owner says yes).

Keeps the current look. Turns scroll effects off, puts the free quote near the top,
and gives inner pages their own photos. Every replacement must match exactly once
(or the stated count), so a changed live page fails loudly instead of half-applying.

  python3 -I build.py SITE_DIR OUT_DIR
SITE_DIR holds fresh copies of the live files, laid out by KV key.
"""
import re, sys, shutil
from pathlib import Path

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])


def rep(s, old, new, n=1):
    if s.count(old) != n:
        raise SystemExit(f'expected {n}, found {s.count(old)}: {old[:90]!r}')
    return s.replace(old, new)


def cut(s, start, end):
    i = s.index(start); j = s.index(end, i) + len(end)
    return s[:i], s[i:j], s[j:]


def pic(src, alt, cap='', cls=''):
    c = f'<figcaption>{cap}</figcaption>' if cap else ''
    return f'<figure class="{cls}"><img src="{src}" alt="{alt}" loading="lazy" decoding="async">{c}</figure>'


# ---------------------------------------------------------------- homepage
HOME_CSS = '''<style id="calm">
html{scroll-behavior:auto}
*,*:before,*:after{animation:none!important}
.studio.still #lens{position:absolute;height:100vh;height:100svh}
.studio .stills,.studio .foot a[href="#top"]{display:none!important}
.free-line{margin:14px 0 0;font:600 1rem/1.4 A,sans-serif;color:#fff;text-shadow:0 1px 8px #020915}
#opening .cta-row .call2{background:#0a1622d9;color:#fff;border:1px solid #ffffff73;box-shadow:none}
#process .steps-l>.mono{color:#ffa164}
.end-cta{margin-top:48px;padding-top:36px;border-top:1px solid #ffffff2e;display:flex;flex-wrap:wrap;gap:18px 28px;align-items:center;justify-content:space-between}
.end-cta p{margin:0;font:600 1.3rem/1.3 A,sans-serif;color:#fff}
@media(min-width:761px){#opening .intro-line{max-width:23em!important}}
@media(max-width:760px){
 .studio .type{padding-bottom:104px}
 #opening .type .cta-row a{flex:1 1 auto;justify-content:center;text-align:center;white-space:nowrap;padding-inline:10px!important}
 .phase input,#stage{display:none}
 .story{height:auto!important;min-height:0!important;flex-direction:column!important;gap:10px!important}
 .story button,.story button[aria-pressed=true]{flex:none!important;width:100%;aspect-ratio:4/3}
 .story button:not([aria-pressed=true]) span,.story span{writing-mode:horizontal-tb!important;transform:none!important;inset:auto 0 0 0!important;display:block!important;padding:48px 14px 12px!important;background:linear-gradient(transparent,#07111ae0)!important;font-size:1.1rem!important}
}
</style>'''


def home(s):
    still = '({matches:true,addEventListener(){}})'
    s, n = re.subn(r"matchMedia\('\(prefers-reduced-motion: ?reduce\)'\)", still, s)
    assert n == 4, n
    s = rep(s, '</head>', HOME_CSS + '</head>')
    s = rep(s, 'We test it, take it out under licence, and an independent assessor signs it off.',
            'We test for asbestos, remove it safely and organise the independent sign-off, for homes and businesses across Brisbane, Moreton Bay and the Sunshine Coast.')
    s, n = re.subn(r'(id="heroCta">Get a free quote).*?</a>\s*</div>',
                   r'\1</a>\n<a class="btn call2" href="tel:+61403126276">Call 0403 126 276</a>\n</div>\n<p class="free-line">Free written quote. No obligation.</p>', s, count=1, flags=re.S)
    assert n == 1
    # the quote form moves from the bottom to straight after the opening
    a, quote, b = cut(s, '<section class="sec s-final" id="quote"', '</section>')
    s = a + b
    quote = rep(quote, 'Request a written quote', 'Get a free quote. No obligation.')
    s = rep(s, '<section id="top" aria-labelledby="finderLbl">', quote + '\n<section id="top" aria-labelledby="finderLbl">')
    # close the page on the ask, now the form is further up
    a, faq, b = cut(s, '<section class="sec s-faq" id="faq"', '</section>')
    i = faq.rindex('</div>')
    faq = faq[:i] + '<div class="end-cta"><p>Free written quote. No obligation.</p><a class="btn btn-p" href="#quote" data-open-quote>Get a free quote</a></div>\n' + faq[i:]
    s = a + faq + b
    s = rep(s, 'Select a stage or move the slider to compare the rooms before, during and after removal.', 'The same house before, during and after removal.')
    return s


# ------------------------------------------------------------- inner pages
INNER_CSS = '''<style id="calm">
html{scroll-behavior:auto}
*,*:before,*:after{animation:none!important}
.phero{min-height:0!important;padding-bottom:44px}
.phero .hero-bg{background:linear-gradient(180deg,rgba(6,18,28,.42),rgba(6,18,28,.66) 45%,#06121c 98%)!important;opacity:1!important}
.phero .hero-film img{filter:none!important;opacity:1!important}
.phero .hero-film:after,.phero .hero-film:before{display:none!important}
.free-line{margin:14px 0 0;font:600 17px/1.4 var(--sans);color:var(--ivory)}
.phero .cta-row .btn-g{display:inline-flex;background:rgba(6,18,28,.75)}
.sp-h{position:static}
.ph{padding-block:clamp(40px,6vw,88px)}
.ph h2{margin-bottom:10px}
.ph .lead{margin:0 0 22px;max-width:60ch;color:var(--sand)}
.ph figure{margin:0}
.ph img{display:block;width:100%;height:100%;object-fit:cover}
.ph figcaption{margin-top:10px;font-size:15px;line-height:1.4;color:var(--sand)}
.stages{display:grid;grid-template-columns:2fr 1fr 1fr;gap:16px}
.stages img{height:clamp(240px,34vw,440px);border-radius:var(--r)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.pair img{aspect-ratio:4/5;height:auto;border-radius:var(--r)}
.pair figure{position:relative}
.tag{position:absolute;left:12px;top:12px;padding:6px 12px;border-radius:3px;background:rgba(6,18,28,.86);color:#fff;font:600 15px/1.2 var(--sans)}
.wipe{position:relative;max-width:760px;aspect-ratio:1;overflow:hidden;border-radius:var(--r)}
.wipe img{position:absolute;inset:0}
.wipe .aft{clip-path:inset(0 0 0 var(--x,50%))}
.wipe:after{content:"";position:absolute;top:0;bottom:0;left:var(--x,50%);width:3px;margin-left:-1px;background:#fff}
.wipe .r{left:auto;right:12px}.tag{z-index:2}
.wr{display:block;width:100%;max-width:760px;height:44px;margin:6px 0 0;accent-color:#ed713c}
@media(min-width:821px){.phero:after{background:linear-gradient(90deg,rgba(6,18,28,.9),rgba(6,18,28,.62) 45%,transparent 80%)!important}.phero .hero-bg{display:none}}
@media(max-width:820px){
 .sec.pg{padding-block:46px}
 .phero:after{display:none!important}
 .phero .hero-bg{display:none}
 .phero .hero-film{height:330px;bottom:auto}
 .phero .hero-film img{object-position:50% 50%}
 .phero .hero-film:after{content:""!important;display:block!important;position:absolute;inset:0;background:linear-gradient(transparent 55%,#06121c 99%)}
 .phero{background:#06121c}
 .phero .hero-copy{padding-top:178px}
 .phero .crumbs{margin-bottom:14px}
 .phero .sub{margin-bottom:20px}
 .stages{grid-template-columns:1fr 1fr;gap:10px}
 .stages figure:first-child{grid-column:1/-1}.stages img{height:210px}
 .pair{gap:10px}.pair figcaption{font-size:14px}
 .phero .cta-row .btn-g{flex:1;justify-content:center}
}
</style>'''

BAND = re.compile(r'<section class="pg-wide">.*?</section>', re.S)


def inner(s, cfg):
    s = rep(s, '</head>', INNER_CSS + '</head>')
    s = rep(s, '/assets/js/v4.js?v=20261204', '/assets/js/v4-calm.js?v=20261227')
    # no background film: the page's own photo stays put
    s, n = re.subn(r'<video id="heroFilm".*?</video>', '', s, flags=re.S); assert n == 1
    s, n = re.subn(r'\s*<p class="hero-film-cap mono">.*?</p>', '', s, flags=re.S); assert n == 1
    a, hero, b = cut(s, '<section class="hero phero"', '</section>')
    i = hero.index('<p class="hero-proof">')
    s = a + hero[:i] + '<p class="free-line">Free written quote. No obligation.</p>\n    ' + hero[i:] + b
    for old, new in cfg['swap']:
        s = rep(s, old, new)
    bands = BAND.findall(s); assert len(bands) == len(cfg['bands']), len(bands)
    for old, new in zip(bands, cfg['bands']):
        s = rep(s, old, new)
    for before, html in cfg.get('insert', []):
        s = rep(s, before, html + before)
    a, eb, b = cut(s, '<section class="sec pg ebar">', '</section>')
    s = a + rep(eb, '/assets/img/band-storm-1200.webp', cfg['storm']) + b
    a, fin, b = cut(s, '<div class="final-bg"', '</div>')
    s = a + f'<div class="final-bg" aria-hidden="true"><img loading="lazy" decoding="async" src="{cfg["final"]}" alt=""></div>' + b
    return s


J = '/assets/jobs/'; I = '/assets/img/'; N = '/assets/calm/'
WIPE_JS = "this.previousElementSibling.style.setProperty('--x',this.value+'%')"

ROOF = {
 'swap': [],
 'bands': [
  '<section class="sec pg ph"><div class="wrap"><h2>On the roof</h2><p class="lead">Photos from our own jobs.</p><div class="stages">'
  + pic(I+'hero-roofcrew-1600.webp', 'Worker in protective suit on a roof with the sheets off and battens showing', 'Roof sheets off, battens showing')
  + pic(J+'job-14-c-800.webp', 'Roof trusses seen during an inspection', 'Roof space checked first')
  + pic(N+'battens-iron.webp', 'Rafters and battens seen from inside with the ceiling out', 'Ceiling out, roof frame open')
  + '</div></div></section>',
  '<section class="sec pg ph"><div class="wrap"><h2>Eaves: before and after</h2><p class="lead">The same porch. Slide to compare.</p>'
  '<div class="wipe"><img src="/assets/calm/porch-before.webp" alt="Porch with its eave sheeting still in place" loading="lazy"><img class="aft" src="/assets/calm/porch-after.webp" alt="The same porch with the sheeting removed and the timber showing" loading="lazy"><span class="tag">Before</span><span class="tag r">After</span></div>'
  '<input class="wr" type="range" min="0" max="100" value="50" aria-label="Compare before and after" oninput="' + WIPE_JS + '"></div></section>',
 ],
 'storm': J+'job-10-c-800.webp',
 'final': J+'job-02-c-800.webp',
}

REDCLIFFE = {
 'swap': [
  (J+'job-09-c-800.webp" srcset="'+J+'job-09-c-400.webp 400w, '+J+'job-09-c-720.webp 720w, '+J+'job-09-c-800.webp 800w"', I+'reel-eaves-removed-640.webp"'),
  ('alt="Solar mount penetration on a metal roof, identified as the leak point."', 'alt="Weatherboard house with its eave sheeting removed"'),
  ('<figcaption>Solar mount penetration on a metal roof, identified as the leak point.</figcaption>', '<figcaption>Eave sheeting removed from a weatherboard house.</figcaption>'),
 ],
 'bands': [
  '<section class="pg-wide"><figure><img src="'+N+'timber.webp" alt="Timber frame of an older building with the wall sheeting removed" loading="lazy" decoding="async"><figcaption>Wall sheeting off an older building</figcaption></figure></section>',
  '<section class="pg-wide"><figure><img src="'+N+'truck-bin.webp" alt="Work vehicle and waste bin behind a site fence with asbestos warning tape" loading="lazy" decoding="async"><figcaption>Fenced, taped and loaded for disposal</figcaption></figure></section>',
 ],
 'insert': [('<section class="sec pg pg-jobs">',
  '<section class="sec pg ph paper"><div class="wrap"><h2>A fibro house, before and after</h2><p class="lead" style="color:inherit">Photos from one of our own jobs.</p><div class="pair">'
  '<figure><span class="tag">Before</span><img src="'+I+'gal-condition-1080.webp" alt="Painted fibro wall sheeting on an older house before removal" loading="lazy"><figcaption style="color:inherit">Painted fibro walls</figcaption></figure>'
  '<figure><span class="tag">After</span><img src="'+I+'gal-complete-1080.webp" alt="Wall sheeting removed, frame wrapped and asbestos waste bagged for disposal" loading="lazy"><figcaption style="color:inherit">Sheeting off, frame wrapped, waste bagged</figcaption></figure>'
  '</div></div></section>')],
 'storm': J+'job-08-c-800.webp',
 'final': N+'timber.webp',
}

if __name__ == '__main__':
    shutil.copytree(SRC, OUT, dirs_exist_ok=True)
    (OUT/'index.html').write_text(home((SRC/'index.html').read_text()))
    js = (SRC/'assets/js/v4.js').read_text()
    js = rep(js, "var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;", 'var reduce=true; /* calm: no scroll effects for anyone */')
    (OUT/'assets/js/v4-calm.js').write_text(js)
    for page, cfg in {'asbestos-roof-removal-brisbane': ROOF, 'asbestos-removal-redcliffe': REDCLIFFE}.items():
        p = f'{page}/index.html'
        (OUT/p).write_text(inner((SRC/p).read_text(), cfg))
    print('built', OUT)
