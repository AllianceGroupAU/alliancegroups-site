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

BX_CSS = '''<style id="bx-css">
.bx{margin:0}.bx-view{position:relative;aspect-ratio:4/5;overflow:hidden;border-radius:var(--r);border:1px solid rgba(237,113,60,.42);background:var(--s1)}
.bx-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;will-change:opacity,transform;transform:scale(1.04);transition:transform 6s var(--ease)}
.bx-img[data-i="0"]{opacity:1}.bx-view.live .bx-img{transform:scale(1)}
.bx-tag{position:absolute;top:14px;left:14px;z-index:3;padding:6px 10px;background:rgba(3,7,11,.82);color:var(--ivory);border-radius:2px}
.bx-bar{position:relative;margin-top:18px;padding-top:6px}
.bx-track{position:relative;height:4px;border-radius:2px;background:rgba(237,230,218,.16);margin:0 11px}
.bx-fill{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);background:var(--copper);border-radius:2px}
.bx-knob{position:absolute;top:50%;left:var(--p,0%);width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:var(--copper);box-shadow:0 0 0 6px rgba(237,113,60,.18),0 6px 18px rgba(0,0,0,.5)}
.bx-range{position:absolute;left:0;right:0;top:-14px;height:40px;width:100%;margin:0;opacity:0;cursor:ew-resize;-webkit-appearance:none;appearance:none;touch-action:pan-y}
.bx-bar:focus-within .bx-knob{outline:2px solid var(--ivory);outline-offset:3px}
.bx-stops{display:flex;justify-content:space-between;margin-top:16px;gap:8px}
.bx-stops button{background:none;border:0;padding:6px 0;color:var(--sage);font:500 12px var(--mono);letter-spacing:.08em;text-transform:uppercase;cursor:pointer;transition:color .3s}
.bx-stops button.on{color:var(--copper)}
.bx figcaption{margin-top:12px;color:var(--sage);font-size:14.5px}
</style>'''

BX_HTML = '''<div class="ba-grid ba-one" data-in>
      <figure class="bx" id="bx">
        <div class="bx-view">
          <img class="bx-img" data-i="0" src="assets/img/story-before-1080.webp" alt="Room before the job, walls and ceiling still lined" width="900" height="1200" loading="lazy" decoding="async">
          <img class="bx-img" data-i="1" src="assets/img/story-during-1080.webp" alt="Same house mid-job, wall linings removed back to the timber frame" width="900" height="1200" loading="lazy" decoding="async">
          <img class="bx-img" data-i="2" src="assets/img/story-after-1080.webp" alt="Same house stripped back to the frame, linings and ceilings out" width="900" height="1200" loading="lazy" decoding="async">
          <span class="bx-tag mono" id="bxTag" aria-live="polite">Before</span>
        </div>
        <div class="bx-bar">
          <div class="bx-track" aria-hidden="true"><span class="bx-fill"></span><span class="bx-knob"></span></div>
          <input class="bx-range" type="range" min="0" max="200" value="0" aria-label="Strip-out: drag from before to stripped back to the frame">
          <div class="bx-stops"><button type="button" data-s="0" class="on">Before</button><button type="button" data-s="1">Walls out</button><button type="button" data-s="2">Back to the frame</button></div>
        </div>
        <figcaption>One house, three stages of a real strip-out</figcaption>
      </figure>
    </div>'''

BX_JS = '''<script id="bx-js">(function(){
var f=document.getElementById('bx');if(!f)return;
var view=f.querySelector('.bx-view'),imgs=f.querySelectorAll('.bx-img'),r=f.querySelector('.bx-range'),tag=document.getElementById('bxTag'),btns=f.querySelectorAll('.bx-stops button');
var names=['Before','Walls out','Back to the frame'],touched=false,raf=0;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function set(v){v=Math.max(0,Math.min(200,+v));r.value=v;f.style.setProperty('--p',(v/2)+'%');
 imgs[1].style.opacity=Math.max(0,Math.min(1,v/100));imgs[2].style.opacity=Math.max(0,Math.min(1,(v-100)/100));
 var s=v<50?0:v<150?1:2;if(tag.textContent!==names[s])tag.textContent=names[s];
 for(var i=0;i<btns.length;i++)btns[i].classList.toggle('on',i===s)}
function tween(to,ms,done){cancelAnimationFrame(raf);var from=+r.value,t0=performance.now();
 (function st(t){var k=Math.min(1,(t-t0)/ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;set(from+(to-from)*e);if(k<1)raf=requestAnimationFrame(st);else if(done)done()})(t0)}
function stop(){touched=true;cancelAnimationFrame(raf)}
r.addEventListener('input',function(){stop();set(r.value)});
r.addEventListener('pointerdown',stop);r.addEventListener('keydown',stop);
for(var i=0;i<btns.length;i++)(function(i){btns[i].addEventListener('click',function(){stop();tween(i*100,reduce?1:700)})})(i);
set(0);
if(!reduce&&'IntersectionObserver' in window){new IntersectionObserver(function(es,ob){if(es[0].isIntersecting){ob.disconnect();view.classList.add('live');
 setTimeout(function(){if(touched)return;tween(100,1400,function(){setTimeout(function(){if(!touched)tween(200,1400)},1100)})},700)}},{threshold:.55}).observe(view)}
})();</script>'''

def home(html):
    if 'id="bx"' in html: return html, False
    a = html.find('<div class="ba-grid ba-one" data-in>')
    b = html.find('<div class="strip-wrap" data-in>')
    if a < 0 or b < 0 or b < a: return html, False
    html = html[:a] + BX_HTML + '\n    ' + html[b:]
    html = html.replace('Drag to <span>see the difference.</span>', 'Drag to <span>see the strip-out.</span>', 1)
    html = re.sub(r'<p>A real porch ceiling, before and after\. Drag the handle, or use the arrow keys\.</p>',
                  '<p>One real house, from lined rooms to bare frame. Drag the bar, tap a stage, or use the arrow keys.</p>', html, count=1)
    html = html.replace('</head>', BX_CSS + '\n</head>', 1)
    html = re.sub(r'</body>(?![\\s\\S]*</body>)', BX_JS + '\n</body>', html, count=1)
    return html, True
