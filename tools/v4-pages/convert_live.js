// Convert an old-template live page (from KV) into the v4 look, using a live v4 page as the shell.
// Keeps the live page's title, description, canonical, schema (JSON-LD), article copy, FAQ and links,
// so edits other sessions made to the live copy carry over. Only the chrome and layout change.
// Pure function: convertLive(shellHtml, liveHtml, key) -> { html, warnings }.
// The same function body is pasted into the Cloudflare connector to run against KV.
function convertLive(shell, live, key) {
  const warnings = [];
  const pick = (re, s = live) => { const m = s.match(re); return m ? m[1] : null; };
  const strip = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const esc = s => s.replace(/&(?!(?:[a-z]+|#\d+);)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const path = key.replace(/index\.html$/, '');
  const url = 'https://alliancegroups.com.au' + path;

  const title = pick(/<title>([\s\S]*?)<\/title>/);
  const desc = pick(/<meta name="description" content="([^"]*)"/);
  if (!title || !desc) throw new Error('no title/description in ' + key);
  const ld = [...live.matchAll(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)].map(m => m[0]);
  const h1 = strip(pick(/<h1[^>]*>([\s\S]*?)<\/h1>/) || '');
  const lede = (pick(/<p class="lede"[^>]*>([\s\S]*?)<\/p>/) || '').trim();
  const crumb = strip(pick(/<span aria-current="page"[^>]*>([\s\S]*?)<\/span>/) || h1);
  const eyebrow = strip(pick(/<span class="eyebrow">([\s\S]*?)<\/span>/) || '');
  let article = pick(/<article class="prose">([\s\S]*?)<\/article>/);
  if (!h1) throw new Error('no h1 in ' + key);
  if (!article) throw new Error('no article.prose in ' + key);
  if (/<form|<script/i.test(article)) throw new Error('article has a form or script: ' + key);
  article = article.replace(/ class="rv"/g, '').replace(/ style="[^"]*"/g, '').trim();

  // related links from the aside
  const rel = pick(/<h3>Related pages<\/h3><ul>([\s\S]*?)<\/ul>/) || '';
  const relLinks = [...rel.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(m => `<a class="pill-l" href="${m[1]}">${m[2]}</a>`).join('');

  // FAQ (live copy, keeps links inside answers)
  const faqSec = pick(/<section[^>]*id="faq"[^>]*>([\s\S]*?)<\/section>/) || '';
  const faqs = [...faqSec.matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map(m => [m[1].trim(), m[2].trim()]);
  if (!faqs.length) warnings.push('no FAQ');

  const slug = path.replace(/^\/|\/$/g, '');
  const heroMap = [
    [/meter-board|fibro|wall-ceiling|vinyl|kitchen|bathroom|rental|pre-purchase/, 'hero-queenslander-1600', 'Older Queensland home on a removal job'],
    [/roof|solar|eaves|soffit|fence/, 'hero-roofcrew-1600', 'Crew stripping an old roof back to the battens'],
    [/storm|emergency/, 'band-storm-1200', 'Storm damage on a Brisbane street'],
    [/mould|flood/, 'site-fans-1200', 'Drying fans running in a water-damaged room'],
    [/demolition|commercial|soil|disposal/, 'site-danger-tape-1050', 'Work area taped off during an asbestos job'],
    [/test|register|management-plan|clearance|compliance|answers|jobs|partners|services/, 'site-containment-1050', 'Work area lined with plastic and sample points marked'],
    [/asbestos-removal-/, 'hero-queenslander-1600', 'Older Queensland home in the suburbs'],
  ];
  const hm = heroMap.find(([re]) => re.test(slug)) || [null, 'hero-roofcrew-1600', 'Crew on an asbestos removal job'];
  const heroImg = '/assets/img/' + hm[1] + '.webp';
  const noEmergencyBand = /storm|emergency/.test(slug);

  // ---- shell pieces (live v4 page, e.g. /about/) ----
  let s = shell.replace(/(["(])\.\.\/assets\//g, '$1/assets/');
  const quote = (s.match(/<section class="sec s-final" id="quote"[\s\S]*?<\/section>/) || [null])[0];
  if (!quote) throw new Error('shell has no quote section');
  const q = quote.replace(/name="landing_page" value="[^"]*"/, `name="landing_page" value="${path}"`);

  // Hero keeps a short lede; a long live intro moves into the body so no copy is lost.
  let heroLede = lede, intro = '';
  if (strip(lede).length > 230) {
    const first = lede.match(/^[\s\S]*?[.?!](?=\s|$)/);
    heroLede = first ? first[0] : '';
    intro = `<p>${lede}</p>`;
  }
  const hero = `<section class="hero phero" id="top" aria-labelledby="hero-h">
  <div class="hero-film" aria-hidden="true"><img class="hf-poster" src="${heroImg}" alt="" fetchpriority="high" decoding="async"></div>
  <div class="hero-bg" aria-hidden="true"></div>
  <div class="hero-grid"><div class="hero-copy" id="heroCopy">
    <nav class="crumbs mono" aria-label="Breadcrumb"><a href="https://alliancegroups.com.au/">Home</a><span aria-hidden="true">/</span><span aria-current="page">${crumb}</span></nav>
    ${eyebrow ? `<span class="mono kick">${eyebrow}</span>` : ''}
    <h1 id="hero-h"><span class="ln"><span>${h1}</span></span></h1>
    ${heroLede ? `<p class="sub">${heroLede}</p>` : ''}
    <div class="cta-row"><a class="btn btn-p mag" href="#quote" data-open-quote>Get a free quote <span class="btn-arrow" aria-hidden="true">→</span></a><a class="btn btn-g" href="tel:+61403126276">Call 0403 126 276</a></div>
    <p class="hero-proof"><a href="https://alliancegroups.com.au/#proof"><b>5.0</b> <span class="stars" aria-hidden="true">★★★★★</span> 8 Google reviews</a><span>WorkSafe QLD licence 2331898</span><span>24/7 make-safe</span></p>
  </div></div>
  <p class="hero-film-cap mono"><i aria-hidden="true"></i><span>${esc(hm[2])}</span></p>
</section>`;

  // One scene per H2: heading on the left (sticky), copy on the right, numbered, with a real job photo band.
  const chunks = article.split(/(?=<h2[\s>])/);
  const lead = chunks[0].startsWith('<h2') ? '' : chunks.shift();
  const pics = [
    ['gal-condition-1080', 'Painted fibro wall sheeting on an older house before removal'],
    ['gal-controls-1080', 'Porch taped off with asbestos dust hazard tape before work starts'],
    ['gal-complete-1080', 'Wall sheeting removed, frame wrapped and asbestos waste bagged for disposal'],
  ];
  let n = 0, scenes = '';
  if (intro || lead.trim()) scenes += `<section class="sec pg"><div class="wrap split"><div class="sp-h"><span class="mono kick">Overview</span><h2>In short.</h2></div><div class="sp-b prose">${intro}${lead}</div></div></section>`;
  chunks.forEach((c, i) => {
    const hm2 = c.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
    if (!hm2) { scenes += `<section class="sec pg"><div class="wrap prose">${c}</div></section>`; return; }
    const rest = c.slice(hm2[0].length).trim();
    if (/^get a (free )?quote$/i.test(strip(hm2[1]))) return; // the v4 quote section follows
    n++;
    const tone = n % 3 === 2 ? ' paper' : '';
    const jobs = rest.match(/<ul class="jobs">([\s\S]*?)<\/ul>/);
    if (jobs) { // real job photos: full-width v4 photo grid instead of a bullet list
      const figs = [...jobs[1].matchAll(/<figure>([\s\S]*?)(<figcaption>[\s\S]*?<\/figcaption>)<\/figure>/g)]
        .map(m => `<figure class="job"><div class="job-ph">${m[1].replace(/ sizes="[^"]*"/, ' sizes="(max-width:760px) 92vw, 33vw"')}</div>${m[2]}</figure>`).join('');
      const after = rest.replace(jobs[0], '').trim();
      scenes += `<section class="sec pg pg-jobs"><div class="wrap"><div class="sec-head"><span class="mono kick">${String(n).padStart(2, '0')}</span><h2>${hm2[1]}</h2></div><div class="jobs3">${figs}</div>${after ? `<div class="prose" style="margin-top:28px">${after}</div>` : ''}</div></section>`;
      return;
    }
    scenes += `<section class="sec pg${tone}"><div class="wrap split"><div class="sp-h"><span class="mono kick">${String(n).padStart(2, '0')}</span><h2>${hm2[1]}</h2></div><div class="sp-b prose">${rest}</div></div></section>`;
    if (n === 3 || n === 7) {
      const [img, alt] = pics[(slug.length + n) % pics.length];
      scenes += `<section class="pg-wide"><figure><img src="/assets/img/${img}.webp" alt="${esc(alt)}" width="1080" height="720" loading="lazy" decoding="async"><figcaption class="mono">From a real Alliance job</figcaption></figure></section>`;
    }
  });
  const body = scenes;
  const related = relLinks ? `<section class="sec pg paper"><div class="wrap"><div class="sec-head"><span class="mono kick">Related</span><h2>Keep reading.</h2></div><div class="pills">${relLinks}</div></div></section>` : '';
  const band = noEmergencyBand ? '' : `<section class="sec pg ebar"><div class="ebar-bg" aria-hidden="true"><img src="/assets/img/band-storm-1200.webp" alt="" width="1100" height="619" loading="lazy" decoding="async"></div><div class="wrap ebar-in">
<div><span class="mono kick">24/7 emergency</span><h2>Storm, fire or impact damage? We answer 24/7.</h2>
<p>Keep people and pets away. Keep broken material damp with a light mist from a garden hose on a gentle spray. Never pressure-wash or blast it, and don’t sweep, vacuum or pick it up.</p></div>
<div class="cta-row"><a class="btn btn-p" href="tel:+61403126276">Call 0403 126 276</a><a class="btn btn-g" href="/emergency-hazmat-response/">What to do now</a></div></div></section>`;
  const faq = faqs.length ? `<section class="sec s-faq" id="faq" aria-labelledby="faq-h"><div class="wrap"><div class="faq">
<div class="sec-head"><span class="mono kick">Questions</span><h2 id="faq-h">Straight answers.</h2></div>
<div class="faq-list">${faqs.map(([qq, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${qq}<i aria-hidden="true"></i></summary><div class="ans">${a}</div></details>`).join('\n')}</div></div></div></section>` : '';

  const main = `<main id="main">\n${hero}\n${body}\n${related}\n${band}\n${faq}\n${q}\n</main>`;

  // ---- head: swap the shell's page-specific tags for the live page's ----
  let out = s.replace(/<main id="main">[\s\S]*?<\/main>/, () => main);
  out = out.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${desc}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${title}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${desc}">`)
    .replace(/<meta property="og:image" content="[^"]*">/, () => `<meta property="og:image" content="https://alliancegroups.com.au${heroImg}">`)
    .replace(/<link rel="preload" href="\/assets\/img\/[^"]*" as="image"[^>]*>/, () => `<link rel="preload" href="${heroImg}" as="image" fetchpriority="high">`);
  out = out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '');
  out = out.replace('</head>', () => ld.join('\n') + '\n<style>.prose{overflow-wrap:anywhere}.prose img{max-width:100%;height:auto;display:block;border-radius:var(--r,6px)}.prose figure{margin:0 0 18px}.prose figcaption{font-size:14px;opacity:.8;margin-top:8px}.jgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin:0 0 22px}.jfig{margin:0}@media (max-width:760px){.split{grid-template-columns:minmax(0,1fr)!important}}.prose table{width:100%;border-collapse:collapse}.prose td,.prose th{padding:8px;border-bottom:1px solid rgba(255,255,255,.12);text-align:left}</style>\n</head>');
  // keep the live page's analytics beacons (Ahrefs, Cloudflare Web Analytics) if the shell lacks them
  const beacons = [live.match(/<script src="https:\/\/analytics\.ahrefs\.com\/analytics\.js"[^>]*><\/script>/), live.match(/<script defer src='https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js'[^>]*><\/script>/)]
    .filter(m => m && !out.includes(m[0])).map(m => m[0]);
  if (beacons.length) out = out.replace(/<\/body>(?![\s\S]*<\/body>)/, () => beacons.join('\n') + '\n</body>');
  if (!/<link rel="stylesheet" href="\/assets\/css\/v4-pages\.css/.test(out)) warnings.push('no v4-pages.css link');
  if (/Liam/.test(out.replace(/<blockquote[\s\S]*?<\/blockquote>/g, ''))) warnings.push('owner name present');
  return { html: out, warnings, faqCount: faqs.length, h1, hero: hm[1] };
}
if (typeof module !== 'undefined') module.exports = { convertLive };
