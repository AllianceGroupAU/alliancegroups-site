# v5 tweaks on top of the live v4 pages (10 Dec 2026, owner feedback):
#  1) inner-page headers get the hero film (same footage as the homepage); the page photo stays as the poster
#  2) homepage before/after slider: porch pair replaced by a 3-stage strip-out scrubber (same house)
# Pure string transforms so the same steps can run in the Cloudflare connector against live KV.
import re, sys
VIDEO = ('<video id="heroFilm" muted playsinline loop preload="none" tabindex="-1">'
         '<source data-src="/assets/video/hero-flyover-m.mp4" media="(max-width:820px)" type="video/mp4">'
         '<source data-src="/assets/video/hero-flyover-720.mp4" type="video/mp4"></video>')

def inner(html):
    if 'id="heroFilm"' in html: return html, False
    pat = re.compile(r'(<section class="hero phero" id="top"[^>]*>\s*<div class="hero-film" aria-hidden="true"><img class="hf-poster"[^>]*>)(</div>)')
    out, n = pat.subn(lambda m: m.group(1) + VIDEO + m.group(2), html, count=1)
    # the caption described the still photo; the header now plays job footage
    out = re.sub(r'(<p class="hero-film-cap mono"><i aria-hidden="true"></i><span>)[^<]*(</span>)', r'\1Real Alliance job footage\2', out, count=1)
    return out, n == 1

BX_CSS = """<style id="bx-css">
#work .ba-one{grid-template-columns:minmax(0,1fr)}
.bx{margin:0 auto;max-width:1120px;display:grid;grid-template-columns:minmax(0,500px) minmax(0,1fr);gap:clamp(36px,6vw,96px);align-items:center}
.bx-view{position:relative;aspect-ratio:4/5;overflow:hidden;border-radius:var(--r);background:var(--s1);box-shadow:0 40px 90px -30px rgba(0,0,0,.85),0 0 0 1px rgba(237,113,60,.32)}
.bx-view::after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(0deg,rgba(6,18,28,.55),transparent 34%),radial-gradient(120% 90% at 50% 40%,transparent 60%,rgba(6,18,28,.45))}
.bx-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;will-change:opacity,transform;transform:scale(1.06);transition:transform 9s var(--ease)}
.bx-img[data-i="0"]{opacity:1}.bx-view.live .bx-img{transform:scale(1)}
.bx-tag{position:absolute;left:16px;bottom:16px;z-index:3;padding:7px 12px;background:rgba(3,7,11,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:var(--ivory);border-radius:999px;border:1px solid rgba(237,113,60,.35);font-size:11px;letter-spacing:.1em;text-transform:uppercase}
.bx-side{min-width:0}
.bx-n{display:flex;align-items:baseline;gap:14px;font-family:var(--display);color:var(--copper);line-height:.8}
.bx-n b{font-size:clamp(84px,10vw,150px);font-weight:600;font-variant-numeric:lining-nums}
.bx-n span{font:500 13px var(--mono);letter-spacing:.12em;color:var(--sage)}
.bx-txt{min-height:9.5em;margin-top:18px}
.bx-txt h3{font-size:clamp(30px,3.2vw,44px);line-height:1.02;margin:0 0 14px}
.bx-txt p{margin:0;max-width:34em;color:var(--ivory2);font-size:17px;line-height:1.6}
.bx-txt.swap>*{animation:bxIn .5s var(--ease)}
@keyframes bxIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.bx-bar{position:relative;margin-top:26px;padding-top:6px}
.bx-track{position:relative;height:3px;border-radius:2px;background:rgba(237,230,218,.14);margin:0 11px}
.bx-track i{position:absolute;top:50%;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:var(--s1);border:1.5px solid rgba(237,230,218,.35)}
.bx-fill{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);background:linear-gradient(90deg,rgba(237,113,60,.5),var(--copper));border-radius:2px}
.bx-knob{position:absolute;top:50%;left:var(--p,0%);width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:var(--copper);box-shadow:0 0 0 7px rgba(237,113,60,.16),0 8px 22px rgba(0,0,0,.55);z-index:2}
.bx-range{position:absolute;left:0;right:0;top:-14px;height:40px;width:100%;margin:0;opacity:0;cursor:ew-resize;-webkit-appearance:none;appearance:none;touch-action:pan-y;z-index:3}
.bx-bar:focus-within .bx-knob{outline:2px solid var(--ivory);outline-offset:3px}
.bx-stops{display:flex;justify-content:space-between;margin-top:18px;gap:8px}
.bx-stops button{background:none;border:0;padding:6px 0;color:var(--sage);font:500 12px var(--mono);letter-spacing:.08em;text-transform:uppercase;cursor:pointer;transition:color .3s}
.bx-stops button.on{color:var(--copper)}
.bx figcaption{margin-top:22px;padding-top:16px;border-top:1px solid rgba(237,230,218,.1);color:var(--sage);font-size:14px}
@media (max-width:820px){.bx{grid-template-columns:minmax(0,1fr);gap:26px}.bx-view{aspect-ratio:1/1}.bx-n b{font-size:76px}.bx-txt{min-height:0;margin-top:12px}.bx-txt h3{font-size:30px}.bx-txt p{font-size:16px}}
</style>"""

BX_HTML = """<div class="ba-grid ba-one" data-in>
      <figure class="bx" id="bx">
        <div class="bx-view">
          <img class="bx-img" data-i="0" src="assets/img/story-before-1080.webp" alt="Room before the job, walls and ceiling still lined" width="900" height="1200" loading="lazy" decoding="async">
          <img class="bx-img" data-i="1" src="assets/img/story-during-1080.webp" alt="Same house mid-job, wall linings removed back to the timber frame" width="900" height="1200" loading="lazy" decoding="async">
          <img class="bx-img" data-i="2" src="assets/img/story-after-1080.webp" alt="Same house stripped back to the frame, linings and ceilings out" width="900" height="1200" loading="lazy" decoding="async">
          <span class="bx-tag mono" id="bxTag">Real job · same house</span>
        </div>
        <div class="bx-side">
          <div class="bx-n" aria-hidden="true"><b id="bxN">01</b><span>/ 03</span></div>
          <div class="bx-txt" id="bxTxt" aria-live="polite"><h3 id="bxH">Before</h3><p id="bxP">Lined walls and ceilings, the way the house was built. Nothing gets touched until the work area is sealed off and the plan is written down.</p></div>
          <div class="bx-bar">
            <div class="bx-track" aria-hidden="true"><span class="bx-fill"></span><i style="left:0"></i><i style="left:50%"></i><i style="left:100%"></i><span class="bx-knob"></span></div>
            <input class="bx-range" type="range" min="0" max="200" value="0" aria-label="Strip-out: drag from before to stripped back to the frame">
            <div class="bx-stops"><button type="button" data-s="0" class="on">Before</button><button type="button" data-s="1">Walls out</button><button type="button" data-s="2">Back to the frame</button></div>
          </div>
          <figcaption>One house, three stages of a real strip-out.</figcaption>
        </div>
      </figure>
    </div>"""

BX_JS = """<script id="bx-js">(function(){
var f=document.getElementById('bx');if(!f)return;
var view=f.querySelector('.bx-view'),imgs=f.querySelectorAll('.bx-img'),r=f.querySelector('.bx-range'),btns=f.querySelectorAll('.bx-stops button');
var N=document.getElementById('bxN'),H=document.getElementById('bxH'),P=document.getElementById('bxP'),T=document.getElementById('bxTxt');
var st=[['Before','Lined walls and ceilings, the way the house was built. Nothing gets touched until the work area is sealed off and the plan is written down.'],
 ['Walls out','Linings come off whole and wet wherever possible, one sheet at a time, and get wrapped on the spot instead of broken up.'],
 ['Back to the frame','Bare frame, ready for the next trade. The waste goes to a licensed facility and the area is checked before anyone moves back in.']];
var cur=0,touched=false,raf=0,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function stage(s){if(s===cur)return;cur=s;N.textContent='0'+(s+1);H.textContent=st[s][0];P.textContent=st[s][1];
 if(!reduce){T.classList.remove('swap');void T.offsetWidth;T.classList.add('swap')}
 for(var i=0;i<btns.length;i++)btns[i].classList.toggle('on',i===s)}
function set(v){v=Math.max(0,Math.min(200,+v));r.value=v;f.style.setProperty('--p',(v/2)+'%');
 imgs[1].style.opacity=Math.max(0,Math.min(1,v/100));imgs[2].style.opacity=Math.max(0,Math.min(1,(v-100)/100));
 stage(v<50?0:v<150?1:2)}
function tween(to,ms,done){cancelAnimationFrame(raf);var from=+r.value,t0=performance.now();
 (function go(t){var k=Math.min(1,(t-t0)/ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;set(from+(to-from)*e);if(k<1)raf=requestAnimationFrame(go);else if(done)done()})(t0)}
function stop(){touched=true;cancelAnimationFrame(raf)}
r.addEventListener('input',function(){stop();set(r.value)});
r.addEventListener('pointerdown',stop);r.addEventListener('keydown',stop);
for(var i=0;i<btns.length;i++)(function(i){btns[i].addEventListener('click',function(){stop();tween(i*100,reduce?1:800)})})(i);
set(0);
if(!reduce&&'IntersectionObserver' in window){new IntersectionObserver(function(es,ob){if(es[0].isIntersecting){ob.disconnect();view.classList.add('live');
 setTimeout(function(){if(touched)return;tween(100,1600,function(){setTimeout(function(){if(!touched)tween(200,1600)},1800)})},900)}},{threshold:.5}).observe(view)}
})();</script>"""

# homepage polish: hero fits a laptop screen, tighter proof heading
POLISH_CSS = """<style id="v5-polish">
.hero-out{max-width:38em}
@media (min-width:821px) and (max-height:980px){.hero-where{display:none}.hero-copy h1{font-size:clamp(52px,min(6.2vw,9.4vh),104px)}}
</style>"""

# site-wide fixes found in the 10 Dec review: a phone slot that shows the email instead of the number
FOOT_BAD = '<a href="mailto:info@alliancegroups.com.au">info@alliancegroups.com.au</a><a href="mailto:info@alliancegroups.com.au">info@alliancegroups.com.au</a>'
FOOT_OK = '<a href="tel:0403126276">0403 126 276</a><a href="mailto:info@alliancegroups.com.au">info@alliancegroups.com.au</a>'
GMAP_BAD = '<dt>Phone</dt><dd><a href="mailto:info@alliancegroups.com.au">info@alliancegroups.com.au</a></dd>'
GMAP_OK = '<dt>Phone</dt><dd><a href="tel:0403126276">0403 126 276</a></dd>'

EMG_CSS = ('<style id="v5-emg">.hcall.btn-emg{display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:2px;'
           'font:600 12.5px var(--mono);letter-spacing:.06em;line-height:1;white-space:nowrap;box-shadow:0 10px 24px -12px rgba(198,40,40,.9)}'
           '.hcall.btn-emg b{text-transform:uppercase;font-weight:700}'
           '.hcall.btn-emg::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:#fff;animation:emgP 1.8s infinite}'
           '@keyframes emgP{0%{box-shadow:0 0 0 0 rgba(255,255,255,.7)}100%{box-shadow:0 0 0 8px rgba(255,255,255,0)}}'
           '@media (prefers-reduced-motion:reduce){.hcall.btn-emg::before{animation:none}}</style>')

def fixes(html):
    n = 0
    if 'hcall btn-emg' in html and 'id="v5-emg"' not in html: html = html.replace('</head>', EMG_CSS + '\n</head>', 1); n += 1
    # converted pages' hero still said 8 reviews; the homepage and every other line say 9
    R8 = '<span class="stars" aria-hidden="true">★★★★★</span> 8 Google reviews</a>'
    if R8 in html: html = html.replace(R8, R8.replace(' 8 Google', ' 9 Google'), 1); n += 1
    if FOOT_BAD in html: html = html.replace(FOOT_BAD, FOOT_OK, 1); n += 1
    if GMAP_BAD in html: html = html.replace(GMAP_BAD, GMAP_OK, 1); n += 1
    return html, n

def home(html):
    if 'id="bx"' in html: return html, False
    a = html.find('<div class="ba-grid ba-one" data-in>')
    b = html.find('<div class="strip-wrap" data-in>')
    if a < 0 or b < 0 or b < a: return html, False
    html = html[:a] + BX_HTML + '\n    ' + html[b:]
    html = html.replace('Drag to <span>see the difference.</span>', 'Drag to <span>see the strip-out.</span>', 1)
    html = re.sub(r'<p>A real porch ceiling, before and after\. Drag the handle, or use the arrow keys\.</p>',
                  '<p>One real house, from lined rooms to bare frame. Drag the bar, tap a stage, or use the arrow keys.</p>', html, count=1)
    html = html.replace('</head>', BX_CSS + '\n' + POLISH_CSS + '\n</head>', 1)
    html = re.sub(r'</body>(?![\\s\\S]*</body>)', BX_JS + '\n</body>', html, count=1)
    return html, True
