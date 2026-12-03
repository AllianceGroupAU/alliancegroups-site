"""Build the v4 inner pages from the homepage shell + content.py.
Usage: python3 build_pages.py <build_dir>
Writes <build_dir>/assets/css/v4.css, assets/css/v4-pages.css, assets/js/v4.js and <slug>/index.html.
"""
import sys, re, json, html, os
sys.path.insert(0, os.path.dirname(__file__))
from content import PAGES, B

root = sys.argv[1]
home = open(os.path.join(root, 'index.html'), encoding='utf-8').read()

def cut(a, b, s=home, inclusive=True):
    i = s.index(a); j = s.index(b, i) + (len(b) if inclusive else 0)
    return s[i:j]

def up(s):  # homepage-relative asset paths -> one level up
    return re.sub(r'(?<![\w/:.])assets/', '../assets/', s)

# ---------- shared CSS / JS from the homepage ----------
style = cut('<style>\n', '</style>')[len('<style>\n'):-len('</style>')]
os.makedirs(os.path.join(root, 'assets/css'), exist_ok=True)
os.makedirs(os.path.join(root, 'assets/js'), exist_ok=True)
# fonts in the homepage CSS are relative to the page; from assets/css they are ../fonts
open(os.path.join(root, 'assets/css/v4.css'), 'w').write(style.replace('url(assets/', 'url(../'))
main_js = home[home.rindex('<script>\n(function(){') + len('<script>\n'):home.rindex('</script>')]
open(os.path.join(root, 'assets/js/v4.js'), 'w').write(main_js)
open(os.path.join(root, 'assets/css/v4-pages.css'), 'w').write(open(os.path.join(os.path.dirname(__file__), 'pages.css')).read())

header = up(cut('<header class="hdr" id="hdr">', '</header>'))
quote_sec = up(cut('<section class="sec s-final" id="quote"', '</section>'))
tail = up(cut('<footer>', '<div class="panel-wrap"', inclusive=False))
panel = up(home[home.index('<div class="panel-wrap"'):home.rindex('<script>\n(function(){')])

E = lambda s: html.escape(s, quote=True)

def link(slug, text):
    return f'<a href="{B}{slug}/">{text}</a>'

CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 5 5 9-10" stroke="#ed713c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

def img_tag(path, alt, w=None, h=None, cls='', eager=False):
    return (f'<img src="../assets/{path}.webp" alt="{E(alt)}"' + (f' width="{w}" height="{h}"' if w else '') +
            (' fetchpriority="high"' if eager else ' loading="lazy"') + f' decoding="async"{(" class=%s" % chr(34)+cls+chr(34)) if cls else ""}>')

def sec_head(sec):
    return f'<span class="mono kick">{sec["kick"]}</span><h2>{sec["h2"]}</h2>'

def render(sec, page, idx):
    k = sec['kind']
    tone = ' paper' if k in ('steps', 'compare') else ''
    if k == 'split':
        return f'<section class="sec pg{tone}"><div class="wrap split"><div class="sp-h">{sec_head(sec)}</div><div class="sp-b prose">{sec["body"]}</div></div></section>'
    if k == 'jobs':
        figs = ''.join(f'<figure class="job"><div class="job-ph">{img_tag("jobs/"+j, c, 800, 600)}</div><figcaption>{c}</figcaption></figure>' for j, c in sec['jobs'])
        return f'<section class="sec pg pg-jobs"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><div class="jobs3">{figs}</div></div></section>'
    if k == 'cards':
        cards = ''.join(f'<a class="lcard" href="{B}{u}/"><b>{t}</b><span>{d}</span><i aria-hidden="true">→</i></a>' for t, d, u in sec['cards'])
        return f'<section class="sec pg"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><div class="lgrid">{cards}</div></div></section>'
    if k in ('steps', 'now'):
        lis = ''.join(f'<li><span class="st-n" aria-hidden="true">{i+1}</span><div><h3>{t}</h3><p>{d}</p></div></li>' for i, (t, d) in enumerate(sec['steps']))
        cls = 'pg-now' if k == 'now' else 'pg-steps'
        tone = '' if k == 'now' else ' paper'
        return f'<section class="sec pg {cls}{tone}"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><ol class="steps">{lis}</ol></div></section>'
    if k == 'compare':
        cols = ''.join(f'<div class="cmp"><h3>{t}</h3><p>{d}</p></div>' for t, d in sec['cols'])
        return f'<section class="sec pg paper"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><div class="cmp2">{cols}</div></div></section>'
    if k == 'emergency':
        if page['slug'] == 'emergency-hazmat-response':
            return ''
        return f'''<section class="sec pg ebar"><div class="ebar-bg" aria-hidden="true">{img_tag("img/band-storm-1200","",1100,619)}</div><div class="wrap ebar-in">
<div><span class="mono kick">24/7 emergency</span><h2>Storm, fire or impact damage? We answer 24/7.</h2>
<p>Keep people and pets away. Keep broken material damp with a light mist from a garden hose on a gentle spray. Never pressure-wash or blast it, and don’t sweep, vacuum or pick it up.</p></div>
<div class="cta-row"><a class="btn btn-p" href="tel:+61403126276">Call 0403 126 276</a><a class="btn btn-g" href="{B}emergency-hazmat-response/">What to do now</a></div></div></section>'''
    if k == 'areas':
        pills = ''.join(f'<a class="pill-l" href="{B}{u}/">{t}</a>' for u, t in sec['links'])
        return f'<section class="sec pg"><div class="wrap split"><div class="sp-h">{sec_head(sec)}</div><div class="sp-b prose">{sec["body"]}<div class="pills">{pills}</div></div></div></section>'
    if k == 'licence':
        return f'''<section class="sec pg pg-lic"><div class="wrap"><div class="lic">
<div class="lic-seal" aria-hidden="true"><img src="../assets/img/crest-copper.png" alt="" width="200" height="157" loading="lazy"></div>
<div><span class="mono kick">Our licence</span><h2>Licensed, and on the register.</h2>
<p>WorkSafe QLD asbestos removal licence <b>2331898</b>, issued by Workplace Health and Safety Queensland. It covers removal of bonded (non-friable) asbestos. Friable work is handed to licensed partners. You can check it on the WHSQ register of licensed asbestos removalists at worksafe.qld.gov.au.</p>
<dl class="lic-dl"><div><dt>Licence</dt><dd>WorkSafe QLD 2331898</dd></div><div><dt>ABN</dt><dd>52 359 709 869</dd></div><div><dt>Samples</dt><dd>NATA-accredited laboratory</dd></div><div><dt>Response</dt><dd>24/7, 0403 126 276</dd></div></dl></div></div></div></section>'''
    if k == 'wide':
        return f'<section class="pg-wide"><figure>{img_tag("jobs/"+sec["img"], sec["alt"], 1400, 788)}<figcaption class="mono">{sec["cap"]}</figcaption></figure></section>'
    if k == 'regions':
        cards = ''.join(f'<a class="rgn" href="{B}{u}/"><span class="mono kick">{r}</span><b>{n}</b><span>{d}</span><i aria-hidden="true">→</i></a>' for r, n, d, u in sec['regions'])
        return f'<section class="sec pg"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><div class="rgrid">{cards}</div></div></section>'
    if k == 'suburbs':
        def sub(x):
            return f'<li>{link(x[1], x[0])}</li>' if isinstance(x, tuple) else f'<li>{x}</li>'
        cols = ''.join(f'<div><h3>{g}</h3><ul>{"".join(sub(x) for x in xs)}</ul></div>' for g, xs in sec['groups'])
        return f'<section class="sec pg"><div class="wrap"><div class="sec-head">{sec_head(sec)}<p>{sec["lede"]}</p></div><div class="sgrid">{cols}</div></div></section>'
    if k == 'guides':
        cards = ''.join(f'<a class="guide" href="{B}answers/{u}/"><span class="mono kick">{t}</span><b>{q}</b><span>{d}</span></a>' for q, d, u, t in sec['guides'])
        return f'<section class="sec pg"><div class="wrap"><div class="sec-head">{sec_head(sec)}</div><div class="ggrid">{cards}</div></div></section>'
    if k == 'shield':
        return f'''<section class="sec pg paper"><div class="wrap split"><div class="sp-h"><span class="mono kick">Property managers &amp; strata</span><h2>Managing buildings for others?</h2></div>
<div class="sp-b prose"><p>Our {link("compliance-shield/membership","Compliance Shield membership")} keeps asbestos registers and management plans current, with review reminders and priority call-outs.</p>
<div class="cta-row"><a class="btn btn-p" href="{B}compliance-shield/membership/#checklist">Get the free register checklist</a></div></div></div></section>'''
    raise ValueError(k)

def faq_html(page):
    if not page['faq']:
        return ''
    items = ''.join(f'<details{" open" if i == 0 else ""}><summary>{E(q)}<i aria-hidden="true"></i></summary><div class="ans"><p>{E(a)}</p></div></details>\n' for i, (q, a) in enumerate(page['faq']))
    return f'''<section class="sec s-faq" id="faq" aria-labelledby="faq-h"><div class="wrap"><div class="faq">
<div class="sec-head"><span class="mono kick">Questions</span><h2 id="faq-h">Straight answers.</h2></div>
<div class="faq-list">{items}</div></div></div></section>'''

def schema(page):
    url = f'{B}{page["slug"]}/'
    g = [{"@type": page.get('page_type', 'WebPage'), "@id": url + '#webpage', "url": url, "name": page['title'],
          "description": page['desc'], "isPartOf": {"@id": B + '#website'}, "about": {"@id": B + '#business'},
          "inLanguage": "en-AU", "dateModified": "2026-12-03",
          "breadcrumb": {"@id": url + '#crumbs'}},
         {"@type": "BreadcrumbList", "@id": url + '#crumbs', "itemListElement": [
             {"@type": "ListItem", "position": 1, "name": "Home", "item": B},
             {"@type": "ListItem", "position": 2, "name": html.unescape(page['crumb']), "item": url}]}]
    if page.get('service'):
        g.append({"@type": "Service", "@id": url + '#service', "name": page['service']['name'], "serviceType": page['service']['type'],
                  "description": page['desc'], "url": url, "provider": {"@id": B + '#business'},
                  "areaServed": [{"@type": "City", "name": "Brisbane"}, {"@type": "AdministrativeArea", "name": "City of Moreton Bay"}, {"@type": "AdministrativeArea", "name": "Sunshine Coast"}]})
    if page['faq']:
        g.append({"@type": "FAQPage", "@id": url + '#faq', "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in page['faq']]})
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False) + '</script>'

def hero(page):
    path = page.get('hero_path', 'img/' + page['hero_img'])
    lines = ''.join(f'<span class="ln"><span>{l}</span></span>' for l in page['h1'])
    seo = f'<span class="h1-seo mono">{page["h1_seo"]}</span>' if page.get('h1_seo') else ''
    kick = '' if page.get('h1_seo') else f'<span class="mono kick">{page["kick"]}</span>'
    if page.get('intake'):
        ctas = '<a class="btn btn-g" href="tel:+61403126276">Call 0403 126 276</a><a class="btn btn-g" href="mailto:info@alliancegroups.com.au">Email us</a>'
    elif page.get('emergency_cta'):
        ctas = '<a class="btn btn-p mag" href="tel:+61403126276">Call now 0403 126 276</a><a class="btn btn-g" href="#quote" data-open-quote>Send photos</a>'
    else:
        ctas = '<a class="btn btn-p mag" href="#quote" data-open-quote>Get a free quote <span class="btn-arrow" aria-hidden="true">→</span></a><a class="btn btn-g" href="tel:+61403126276">Call 0403 126 276</a>'
    crumbs = f'<nav class="crumbs mono" aria-label="Breadcrumb"><a href="{B}">Home</a><span aria-hidden="true">/</span><span aria-current="page">{page["crumb"]}</span></nav>'
    return f'''<section class="hero phero{" phero-s" if page.get("intake") else ""}" id="top" aria-labelledby="hero-h">
  <div class="hero-film" aria-hidden="true"><img class="hf-poster" src="../assets/{path}.webp" alt="" fetchpriority="high" decoding="async"></div>
  <div class="hero-bg" aria-hidden="true"></div>
  <div class="hero-grid"><div class="hero-copy" id="heroCopy">
    {crumbs}
    {kick}
    <h1 id="hero-h">{seo}{lines}</h1>
    <p class="sub">{page["lede"]}</p>
    <div class="cta-row">{ctas}</div>
    <p class="hero-proof"><a href="{B}#proof"><b>5.0</b> <span class="stars" aria-hidden="true">★★★★★</span> 8 Google reviews</a><span>WorkSafe QLD licence 2331898</span><span>24/7 make-safe</span></p>
  </div></div>
  <p class="hero-film-cap mono"><i aria-hidden="true"></i><span>{E(page["hero_alt"])}</span></p>
</section>'''

INTAKE_JS = '''<script>
(function(){var q=new URLSearchParams(location.search);function pick(n,v){var e=document.querySelector('#qf-final input[name="'+n+'"][value="'+v+'"]');if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}}
var s=(q.get('service')||'').toLowerCase(),u=(q.get('urgency')||'').toLowerCase();
if(u==='emergency'){pick('service','Emergency / storm damage');pick('timing','Emergency, now')}
var map={removal:'Asbestos removal',testing:'Asbestos testing & inspection',mould:'Mould remediation',meter:'Meter board removal',compliance:'Compliance / asbestos register'};
for(var k in map){if(s.indexOf(k)>-1){pick('service',map[k]);break}}})();
</script>'''

def build(page):
    slug = page['slug']
    url = f'{B}{slug}/'
    q = quote_sec.replace('name="landing_page" value="/"', f'name="landing_page" value="/{slug}/"')
    if page.get('intake'):
        q = q.replace('<section class="sec s-final" id="quote"', '<section class="sec s-final s-intake" id="quote"')
    body_secs = '\n'.join(render(s, page, i) for i, s in enumerate(page['sections']))
    main = hero(page) + ('\n' + q if page.get('intake') else '') + '\n' + body_secs + '\n' + faq_html(page) + ('' if page.get('intake') else '\n' + q)
    path = page.get('hero_path', 'img/' + page['hero_img'])
    doc = f'''<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(page["title"])}</title>
<meta name="description" content="{E(page["desc"])}">
<meta name="theme-color" content="#06121c">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="{url}">
<link rel="icon" href="../assets/img/logo-full-copper.png">
<link rel="apple-touch-icon" href="../assets/img/crest-color.png">
<meta property="og:type" content="website"><meta property="og:locale" content="en_AU">
<meta property="og:site_name" content="Alliance Building &amp; Hazmat Group">
<meta property="og:url" content="{url}"><meta property="og:title" content="{E(page["title"])}">
<meta property="og:description" content="{E(page["desc"])}">
<meta property="og:image" content="{B}assets/{path}.webp"><meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="../assets/fonts/ibarra-real-nova-normal-400700-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/fonts/ibm-plex-sans-condensed-normal-600-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/{path}.webp" as="image" fetchpriority="high">
<script>document.documentElement.className+=' js'</script>
<link rel="stylesheet" href="../assets/css/v4.css?v=20261203b">
<link rel="stylesheet" href="../assets/css/v4-pages.css?v=20261203b">
{schema(page)}
</head>
<body class="inner">
<a class="skip" href="#main">Skip to content</a>
<div class="grain" aria-hidden="true"></div>
<div class="cglow" aria-hidden="true"></div>
{header}
<main id="main">
{main}
</main>
{tail}{panel}<script src="../assets/js/v4.js?v=20261203b"></script>
{INTAKE_JS if page.get("intake") else ""}
</body>
</html>
'''
    os.makedirs(os.path.join(root, slug), exist_ok=True)
    open(os.path.join(root, slug, 'index.html'), 'w', encoding='utf-8').write(doc)
    return slug

for p in PAGES:
    print('built', build(p))
