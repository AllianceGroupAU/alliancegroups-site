"""Calm homepage edits, live since 27 Dec 2026 (homepage only, by the owner's choice).

Takes the homepage as it was before the change (KV backup:20261227-calm-home:/index.html)
and writes the new one. Every replacement must match the stated count, so a changed
page fails loudly instead of half-applying.

  python3 -I build.py OLD_INDEX_HTML NEW_INDEX_HTML
"""
import re, sys
from pathlib import Path

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])


def rep(s, old, new, n=1):
    if s.count(old) != n:
        raise SystemExit(f'expected {n}, found {s.count(old)}: {old[:90]!r}')
    return s.replace(old, new)


def cut(s, start, end):
    i = s.index(start); j = s.index(end, i) + len(end)
    return s[:i], s[i:j], s[j:]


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
@media(min-width:761px){#opening .intro-line{max-width:34em!important;font-size:clamp(17px,1.35vw,30px)!important;margin-bottom:2.2vh!important}.studio .screen{min-height:720px!important}#opening .free-line{margin:0}}
@media(max-width:760px){
 .studio .type{padding-bottom:104px}
 #opening .type .cta-row{flex-wrap:wrap!important}
 #opening .free-line{flex:1 0 100%;margin:4px 0 0}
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
                   r'\1</a>\n<a class="btn call2" href="tel:+61403126276">Call 0403 126 276</a>\n<p class="free-line">Free written quote. No obligation.</p>\n</div>', s, count=1, flags=re.S)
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


if __name__ == '__main__':
    s = SRC.read_bytes().decode()
    OUT.write_bytes(home(s).encode())
    print('built', OUT)
