# v6 homepage: "drone fly-in" over the real job footage.
# On load the camera starts high and tilted over the sky, drops and levels out onto the site while
# cloud haze streaks past; scrolling then keeps pushing the camera forward into the job.
# Transforms only (GPU), no extra downloads. Off under prefers-reduced-motion. Runs once per visit.
DRONE_CSS = """<style id="v6-drone">
.hero-film{transform-origin:50% 0;will-change:transform}
.dr-sky{position:absolute;inset:0;z-index:1;pointer-events:none;opacity:0;background:linear-gradient(180deg,#9fc6e6 0%,#d8e6ee 38%,rgba(216,230,238,0) 70%)}
.dr-haze{position:absolute;inset:-20%;z-index:2;pointer-events:none;opacity:0;background:
 radial-gradient(40% 18% at 22% 30%,rgba(255,255,255,.75),transparent 70%),
 radial-gradient(36% 16% at 78% 22%,rgba(255,255,255,.65),transparent 70%),
 radial-gradient(50% 20% at 50% 70%,rgba(255,255,255,.55),transparent 70%)}
.dr-hud{position:absolute;inset:clamp(14px,3vw,34px);z-index:3;pointer-events:none;opacity:0}
.dr-hud i{position:absolute;width:26px;height:26px;border:1.5px solid rgba(237,230,218,.7)}
.dr-hud i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.dr-hud i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}
.dr-hud i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.dr-hud i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.dr-hud b{position:absolute;left:50%;top:46%;width:46px;height:46px;margin:-23px 0 0 -23px;border:1.5px solid rgba(237,113,60,.85);border-radius:50%}
.dr-hud b::before,.dr-hud b::after{content:"";position:absolute;background:rgba(237,113,60,.85)}
.dr-hud b::before{left:50%;top:-12px;bottom:-12px;width:1.5px;margin-left:-.75px}.dr-hud b::after{top:50%;left:-12px;right:-12px;height:1.5px;margin-top:-.75px}
html.dr-go .hero-film{animation:drIn 3s cubic-bezier(.16,.72,.18,1) var(--drd,0s) both}
html.dr-go .dr-sky{animation:drSky 3s cubic-bezier(.3,.6,.2,1) var(--drd,0s) both}
html.dr-go .dr-haze{animation:drHaze 2.4s cubic-bezier(.3,.5,.2,1) var(--drd,0s) both}
html.dr-go .dr-hud{animation:drHud 3.2s ease var(--drd,0s) both}
html.dr-go .hero-copy{animation:drCopy 1s calc(var(--drd,0s) + 1.9s) cubic-bezier(.2,.7,.2,1) both}
@keyframes drIn{0%{transform:perspective(1100px) translate3d(0,-14%,0) rotateX(34deg) scale(2.1);filter:blur(5px) brightness(1.3) saturate(.8)}
 55%{filter:blur(0) brightness(1.08)}100%{transform:perspective(1100px) translate3d(0,0,0) rotateX(0) scale(1);filter:none}}
@keyframes drSky{0%{opacity:1}45%{opacity:.6}100%{opacity:0}}
@keyframes drHaze{0%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(2.6)}}
@keyframes drHud{0%,8%{opacity:0}22%{opacity:1}72%{opacity:1}100%{opacity:0}}
@keyframes drCopy{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
html.dr-on .hero-film{transform:perspective(1100px) translate3d(0,calc(var(--dr,0)*-6%),0) rotateX(calc(var(--dr,0)*7deg)) scale(calc(1 + var(--dr,0)*.22))}
@media (prefers-reduced-motion:reduce){html.dr-go .hero-film,html.dr-go .dr-sky,html.dr-go .dr-haze,html.dr-go .dr-hud,html.dr-go .hero-copy{animation:none}.dr-sky,.dr-haze,.dr-hud{display:none}html.dr-on .hero-film{transform:none}}
</style>"""
DRONE_HTML = '<div class="dr-sky" aria-hidden="true"></div><div class="dr-haze" aria-hidden="true"></div><div class="dr-hud" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>'
DRONE_JS = """<script id="v6-drone-js">{
const R=matchMedia('(prefers-reduced-motion:reduce)').matches,d=document.documentElement,f=document.querySelector('.hero .hero-film'),h=document.querySelector('.hero');
if(f&&h&&!R){let seen=0;try{seen=sessionStorage.getItem('drFly')}catch(e){}
 if(!seen){const v=document.getElementById('veil'),vd=v&&getComputedStyle(v).display!=='none';d.style.setProperty('--drd',vd?'1.35s':'0s');d.classList.add('dr-go');try{sessionStorage.setItem('drFly','1')}catch(e){}
  f.addEventListener('animationend',e=>{if(e.target===f){d.classList.remove('dr-go');d.classList.add('dr-on')}},{once:false});
  setTimeout(()=>{d.classList.remove('dr-go');d.classList.add('dr-on')},vd?5000:3600)}else d.classList.add('dr-on');
 let t=0;const u=()=>{t=0;const r=h.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/Math.max(1,r.height)));f.style.setProperty('--dr',p.toFixed(3))};
 addEventListener('scroll',()=>{if(!t)t=requestAnimationFrame(u)},{passive:true});u()}
}</script>"""

def apply(html):
    bad = []
    if 'v6-drone' in html: return html, bad
    n = html.count('<div class="hero-film" aria-hidden="true">')
    if n < 1: bad.append('hero-film'); return html, bad
    # haze and HUD sit above the film, below the copy
    html = html.replace('<div class="hero-bg" aria-hidden="true"></div>', DRONE_HTML + '<div class="hero-bg" aria-hidden="true"></div>', 1)
    if 'dr-hud' not in html: bad.append('hero-bg')
    html = html.replace('</head>', DRONE_CSS + '</head>', 1)
    html = html.replace('</body>', DRONE_JS + '</body>', 1)
    return html, bad

if __name__ == '__main__':
    import sys
    src, out = sys.argv[1], sys.argv[2]
    h, bad = apply(open(src).read()); open(out, 'w').write(h); print('problems:', bad)
