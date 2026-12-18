(function(){
'use strict';
var D=document,H=D.documentElement;
var $=function(s,r){return (r||D).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||D).querySelectorAll(s))};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
if(!reduce)H.classList.add('motion');
if(fine)H.classList.add('has-pointer');
var wait=function(fn,ms){return setTimeout(fn,reduce?0:ms)};

/* ---- intro veil (signature moment 1): once per session, skippable ---- */
(function(){
  var v=$('#veil');if(!v)return;
  if(!H.classList.contains('veil-on')){return}
  try{sessionStorage.setItem('alVeil','1')}catch(e){}
  var done=function(){H.classList.remove('veil-on');['pointerdown','keydown','wheel','touchstart'].forEach(function(t){removeEventListener(t,done)})};
  v.addEventListener('animationend',function(e){if(e.target===v)done()});
  ['pointerdown','keydown','wheel','touchstart'].forEach(function(t){addEventListener(t,done,{passive:true,once:true})});
  setTimeout(done,2300);
})();

/* ---- scroll-into-view reveals (opacity/transform only, <400 ms) ---- */
var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -6% 0px',threshold:.08}):null;
$$('[data-in]').forEach(function(el){io?io.observe(el):el.classList.add('in')});

/* ---- cinematic reveals: section headings rise out of a mask, job photos wipe in ---- */
if(('IntersectionObserver' in window)&&!reduce){
  /* clipped elements report no area, so watch the parent and reveal the child */
  var rvo=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){(e.target._rv||[]).forEach(function(c){c.classList.add('in')});rvo.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  var watch=function(el,attr){el.setAttribute(attr,'');var p=el.parentNode;(p._rv=p._rv||[]).push(el);rvo.observe(p)};
  $$('.sec h2').forEach(function(h){watch(h,'data-rv')});
  $$('.sec figure img, .sec picture img').forEach(function(im){
    if(im.closest('.ba,#strip,.gmap,.panel,.rcard,.svc-detail,[data-no-wipe]'))return;
    watch(im.closest('picture')||im,'data-wipe');
  });
}
/* ---- scroll-linked hero: copy lifts and fades, footage pushes in ---- */
(function(){
  var h=$('#top'),c=$('#heroCopy'),f=$('.hero-film');if(!h||!c||!f||reduce)return;
  var tick=false;
  function run(){tick=false;var y=scrollY,hh=h.offsetHeight;if(y>hh)return;var k=y/hh;
    c.style.transform='translate3d(0,'+(-y*.28).toFixed(1)+'px,0)';c.style.opacity=Math.max(0,1-k*1.4).toFixed(3);
    f.style.transform='scale('+(1+k*.12).toFixed(4)+') translate3d(0,'+(y*.18).toFixed(1)+'px,0)';}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(run)}},{passive:true});
})();

/* ---- hero film: real job footage, loads after the page, plays only while the hero is in view ---- */
(function(){
  var v=$('#heroFilm'),h=$('#top');if(!v||!h||reduce)return;
  var sd=navigator.connection&&navigator.connection.saveData;if(sd)return;
  var ok=false;
  function start(){
    var srcs=$$('source[data-src]',v),pick=srcs.filter(function(x){var m=x.getAttribute('media');return m?matchMedia(m).matches:true})[0];
    if(!pick)return;v.src=pick.getAttribute('data-src');v.load();
    v.addEventListener('playing',function(){v.classList.add('on')},{once:true});
    ok=true;var p=v.play();if(p&&p.catch)p.catch(function(){});
    if(io)new IntersectionObserver(function(es){es.forEach(function(e){if(!ok)return;if(e.isIntersecting){var q=v.play();if(q&&q.catch)q.catch(function(){})}else v.pause()})}).observe(h);
  }
  function later(){setTimeout(start,H.classList.contains('veil-on')?1600:400)}
  if(D.readyState==='complete')later();else addEventListener('load',later);
})();

/* ---- crew scene: pinned; image pushes in from dark, lines arrive one by one ---- */
(function(){
  var sec=$('#crew');if(!sec)return;
  var im=$('.crew-img',sec),img=$('img',im),sh=$('.crew-shade',sec),ls=$$('.cl',sec),p2=$('.crew-p',sec),ct=$('.crew-cta',sec);
  var loaded=false;function load(){if(loaded)return;loaded=true;img.src=img.getAttribute('data-src')}
  if('IntersectionObserver' in window){new IntersectionObserver(function(es,ob){if(es[0].isIntersecting){load();ob.disconnect()}},{rootMargin:'900px 0px'}).observe(sec)}else load();
  if(reduce){load();return}
  var tick=false,c=function(v){return v<0?0:v>1?1:v};
  function show(el,k){el.style.opacity=k.toFixed(3);el.style.transform='translate3d(0,'+((1-k)*36).toFixed(1)+'px,0)'}
  function run(){tick=false;
    var r=sec.getBoundingClientRect(),span=sec.offsetHeight-innerHeight;if(span<=0)return;
    var p=c(-r.top/span),pre=c((innerHeight-r.top)/innerHeight);
    im.style.transform='scale('+(1.28-.22*p).toFixed(4)+') translate3d('+(-2+4*p).toFixed(2)+'%,0,0)';
    im.style.filter='brightness('+(0.35+0.65*c(pre*.6+p*.8)).toFixed(3)+')';
    ls.forEach(function(l,i){show(l,c((p-.08-i*.16)/.14))});
    show(p2,c((p-.56)/.14));show(ct,c((p-.66)/.14));
  }
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(run)}},{passive:true});
  addEventListener('resize',run);run();
})();

/* ---- scene-to-scene: section content dissolves in as it arrives and out as it leaves ---- */
(function(){
  if(reduce)return;
  var secs=$$('.sec').filter(function(x){return !x.closest('.crew')&&x.id!=='top'}),tick=false,c=function(v){return v<0?0:v>1?1:v};
  var tgt=secs.map(function(x){return x.querySelector(':scope>.wrap')||x.firstElementChild}).filter(Boolean);
  function run(){tick=false;var vh=innerHeight;
    tgt.forEach(function(w){var r=w.parentNode.getBoundingClientRect();
      if(r.bottom<-50||r.top>vh+50)return;
      var a=c((vh-r.top)/(vh*.55)),b=c(r.bottom/(vh*.5)),k=Math.min(a,b),e=1-k;
      w.style.opacity=(0.08+0.92*k).toFixed(3);
      w.style.transform='translate3d(0,'+((1-a)*60-(1-b)*40).toFixed(1)+'px,0) scale('+(1-e*.03).toFixed(4)+')';
    });}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(run)}},{passive:true});
  addEventListener('resize',run);run();
})();

/* ---- pointer effects: cursor glow, magnetic CTAs, tilt (one rAF loop) ---- */
(function(){
  if(!fine||reduce)return;
  var glow=$('.cglow'),px=0,py=0,pend=false,mx=null;
  function frame(){
    pend=false;
    if(glow)glow.style.transform='translate3d('+px+'px,'+py+'px,0)';
    if(mx){
      var r=mx.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      var dx=(px-cx),dy=(py-cy),d=Math.hypot(dx,dy),lim=Math.max(r.width,r.height)/2+36;
      if(d<lim){mx.style.transform='translate('+(dx*.22).toFixed(1)+'px,'+(dy*.3).toFixed(1)+'px)'}
    }
    tl.forEach(function(t){
      if(!t.on)return;
      var r=t.el.getBoundingClientRect(),x=(px-r.left)/r.width,y=(py-r.top)/r.height;
      t.el.style.transform='perspective(900px) rotateX('+((.5-y)*(t.max)).toFixed(2)+'deg) rotateY('+((x-.5)*(t.max)).toFixed(2)+'deg) translateZ(0)';
      t.el.style.setProperty('--mx',(x*100).toFixed(0)+'%');t.el.style.setProperty('--my',(y*100).toFixed(0)+'%');
    });
  }
  function ask(){if(!pend){pend=true;requestAnimationFrame(frame)}}
  addEventListener('pointermove',function(e){if(e.pointerType!=='mouse')return;px=e.clientX;py=e.clientY;ask()},{passive:true});
  var tl=[];
  $$('.tilt').forEach(function(el){
    var t={el:el,on:false,max:el.classList.contains('card')?6:4};tl.push(t);
    el.addEventListener('pointerenter',function(e){if(e.pointerType!=='mouse')return;t.on=true;el.style.transition='transform .12s linear,border-color .3s,box-shadow .3s'});
    el.addEventListener('pointerleave',function(){t.on=false;el.style.transition='transform .45s cubic-bezier(.22,1,.36,1),border-color .3s,box-shadow .3s';el.style.transform=''});
  });
  $$('.mag').forEach(function(el){
    el.addEventListener('pointermove',function(e){if(e.pointerType==='mouse'){mx=el}});
    el.addEventListener('pointerleave',function(){if(mx===el)mx=null;el.style.transform=''});
  });
})();

/* ---- header hide on scroll down, pill/mbar after the hero ---- */
var panelOpen=false;
(function(){
  var hdr=$('#hdr'),pill=$('#pill'),mbar=$('#mbar'),hero=$('#top'),quote=$('#quote'),y0=0,tick=false,inQuote=false,pastHero=false;
  function apply(){
    var show=pastHero&&!inQuote&&!panelOpen;
    if(pill)pill.classList.toggle('show',show);
    if(mbar)mbar.classList.toggle('show',show);
  }
  window.__alBar=apply;
  function onScroll(){
    tick=false;var y=scrollY;
    if(hdr){if(y>y0+6&&y>420)hdr.classList.add('hide');else if(y<y0-6||y<80)hdr.classList.remove('hide')}
    y0=y;var ph=y>hero.offsetHeight*.6;if(ph!==pastHero){pastHero=ph;apply()}
  }
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});
  hdr&&hdr.addEventListener('focusin',function(){hdr.classList.remove('hide')});
  if('IntersectionObserver' in window){
    if(quote)new IntersectionObserver(function(es){inQuote=es[0].isIntersecting;apply()},{threshold:.2}).observe(quote);
  }
})();

/* ---- lead tracking: GA4 events (tag served first-party by the Cloudflare tag gateway) + Google Ads tag ---- */
window.dataLayer=window.dataLayer||[];
var gt=function(){window.dataLayer.push(arguments)};
gt('config','AW-18006768389');
gt('config','AW-17882036748');
var CONV={lead:'AW-17882036748/z6cpCMzi1MQdEIz06M5C',call:'AW-17882036748/rvMrCM_i1MQdEIz06M5C'};
var track=function(ev,params){try{params=params||{};params.transport_type='beacon';gt('event',ev,params)}catch(e){}};
D.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="tel:"],a[href^="mailto:"]');if(!a)return;
  var tel=a.href.indexOf('tel:')===0;
  track(tel?'phone_call_click':'email_click',{link_url:a.getAttribute('href'),page_path:location.pathname});
  if(tel)track('conversion',{send_to:CONV.call,value:1.0,currency:'AUD'})},true);

/* ---- attribution + quote forms ---- */
var forms=$$('form[data-stepper]');
(function(){
  var p=new URLSearchParams(location.search),a={};
  try{a=JSON.parse(sessionStorage.getItem('al_attr')||'{}')}catch(e){}
  ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){if(p.get(k))a[k]=p.get(k)});
  if(!a.landing_page)a.landing_page=location.pathname;
  if(!a.referrer)a.referrer=D.referrer||'';
  try{sessionStorage.setItem('al_attr',JSON.stringify(a))}catch(e){}
  forms.forEach(function(f){Object.keys(a).forEach(function(k){var i=f.elements[k];if(i)i.value=a[k]})});
})();

var steppers=forms.map(function(f){
  var steps=$$('[data-step]',f),cur=0,bars=$$('.qf-prog i',f),no=$('[data-stepno]',f),back=$('[data-back]',f),next=$('[data-next]',f);
  var names=['Job','Size','Timing','Photo','Details'];
  f.noValidate=true;
  function answered(i){
    var st=steps[i];if(!st)return false;
    if(i===3)return !!$('input[type=file]',st).files.length;
    return !!$('input:checked',st);
  }
  function show(i,focus){
    cur=Math.max(0,Math.min(steps.length-1,i));
    steps.forEach(function(s,k){s.hidden=k!==cur;if(k===cur&&!s.classList.contains('shown')){s.classList.add('shown')}});
    bars.forEach(function(b,k){b.classList.toggle('done',k<=cur)});
    if(no)no.textContent='Step '+(cur+1)+' of '+steps.length+' · '+names[cur];
    if(back)back.hidden=cur===0;
    if(next){next.hidden=cur===steps.length-1;next.textContent=(cur>0&&!answered(cur))?'Skip':'Next'}
    if(focus){var t=$('input:checked,input:not([type=hidden]):not(.trap input),textarea',steps[cur]);if(cur===steps.length-1)t=$('input[name=name]',steps[cur]);if(t&&t.focus)t.focus({preventScroll:true})}
  }
  function validStep(i){
    var els=$$('input,textarea',steps[i]).filter(function(e){return e.willValidate});
    for(var k=0;k<els.length;k++){if(!els[k].checkValidity()){els[k].reportValidity&&els[k].reportValidity();return false}}
    return true;
  }
  if(back)back.addEventListener('click',function(){show(cur-1,true)});
  if(next)next.addEventListener('click',function(){if(validStep(cur))show(cur+1,true)});
  /* single-choice steps advance on a pointer pick (keyboard users move on with Next) */
  $$('.qf-chips input',f).forEach(function(r){
    r.addEventListener('change',function(){
      if(r.name==='service')syncService(r.value,f);
      if(next)next.textContent=cur>0&&!answered(cur)?'Skip':'Next';
    });
    r.addEventListener('click',function(e){
      if(e.detail>0){var at=cur;wait(function(){if(cur===at)show(at+1,false)},220)}
    });
  });
  f.addEventListener('submit',function(e){
    for(var i=0;i<steps.length;i++){if(!validStep(i)){
      e.preventDefault();show(i,false);validStep(i);return}}
    var b=$('.qf-submit',f);if(b){b.classList.add('sending');b.setAttribute('aria-busy','true')}
    var sv=$('input[name=service]:checked',f),tm=$('input[name=timing]:checked',f);
    track('generate_lead',{form_id:f.id,service:sv?sv.value:'',timing:tm?tm.value:'',page_path:location.pathname});
    track('conversion',{send_to:CONV.lead,value:1.0,currency:'AUD'});
  });
  /* photo field */
  var file=$('input[type=file]',f),note=$('[data-file-note]',f),th=$('[data-thumb]',f),up=$('.upload',f),orig=note?note.textContent:'';
  if(file)file.addEventListener('change',function(){
    var fl=file.files[0];up.classList.remove('has');
    if(!fl){note.textContent=orig;return}
    if(fl.size>5*1024*1024){file.value='';note.textContent='That photo is over 5 MB. Please pick a smaller one, or email it after.';return}
    note.textContent=fl.name+' · ready';
    try{th.style.backgroundImage='url('+URL.createObjectURL(fl)+')';up.classList.add('has')}catch(e){}
    if(next&&cur===3)next.textContent='Next';
  });
  show(0,false);
  return {f:f,show:show,get cur(){return cur}};
});

function syncService(val,except){
  steppers.forEach(function(s){
    if(s.f===except)return;
    $$('input[name=service]',s.f).forEach(function(r){r.checked=(r.value===val)});
  });
}
function prefill(service,found){
  steppers.forEach(function(s){
    var f=s.f,hit=null;
    $$('input[name=service]',f).forEach(function(r){var m=r.value===service;r.checked=m;if(m)hit=r});
    if(f.elements.found)f.elements.found.value=found||'';
    if(hit&&s.cur===0)s.show(1,false);
  });
}

/* ---- quote panel (dialog with focus trap) ---- */
var wrap=$('#panelWrap'),panel=$('#panel'),opener=null;
function focusables(){return $$('a[href],button:not([disabled]),input:not([type=hidden]):not([tabindex="-1"]),textarea,select',panel).filter(function(e){return e.offsetParent!==null&&!e.closest('[hidden]')})}
function openPanel(from){
  opener=from||D.activeElement;panelOpen=true;
  wrap.classList.add('open');wrap.setAttribute('aria-hidden','false');
  H.style.overflow='hidden';
  $$('[data-open-quote][aria-controls]').forEach(function(b){b.setAttribute('aria-expanded','true')});
  window.__alBar&&window.__alBar();
  wait(function(){var f=$('.qstep:not([hidden]) input:checked',panel)||$('.qstep:not([hidden]) input:not([type=hidden])',panel);(f||panel).focus&&(f||panel).focus({preventScroll:true})},60);
}
function closePanel(){
  if(!panelOpen)return;panelOpen=false;
  wrap.classList.remove('open');wrap.setAttribute('aria-hidden','true');H.style.overflow='';
  $$('[data-open-quote][aria-controls]').forEach(function(b){b.setAttribute('aria-expanded','false')});
  window.__alBar&&window.__alBar();
  if(opener&&opener.focus)opener.focus({preventScroll:true});
}
D.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-open-quote]');
  if(t){e.preventDefault();openPanel(t);return}
  if(e.target.closest&&e.target.closest('[data-close]')){closePanel()}
});
D.addEventListener('keydown',function(e){
  if(!panelOpen)return;
  if(e.key==='Escape'){e.preventDefault();closePanel();return}
  if(e.key==='Tab'){
    var f=focusables();if(!f.length)return;
    var a=f[0],z=f[f.length-1];
    if(e.shiftKey&&D.activeElement===a){e.preventDefault();z.focus()}
    else if(!e.shiftKey&&D.activeElement===z){e.preventDefault();a.focus()}
    else if(!panel.contains(D.activeElement)){e.preventDefault();a.focus()}
  }
});

/* ---- generic roving tabs ---- */
function tabs(list,sel,onGo){
  var tb=$$(sel,list);
  function go(i,focus){tb.forEach(function(b,k){b.setAttribute('aria-selected',k===i?'true':'false');b.tabIndex=k===i?0:-1});if(focus)tb[i].focus();onGo(i)}
  tb.forEach(function(b,k){
    b.addEventListener('click',function(){go(k,false)});
    b.addEventListener('keydown',function(e){
      var n=tb.length,i=k;
      if(e.key==='ArrowRight'||e.key==='ArrowDown')i=(k+1)%n;
      else if(e.key==='ArrowLeft'||e.key==='ArrowUp')i=(k-1+n)%n;
      else if(e.key==='Home')i=0;else if(e.key==='End')i=n-1;else return;
      e.preventDefault();go(i,true);
    });
  });
  return go;
}

/* ---- hero finder ---- */
(function(){
  var JOBS={
    bathroom:{l:'Bathroom / wet area',sub:'Bathroom or wet-area lining? Don\u2019t cut, drill or sand it.',desc:'Old wall sheets and tile backing in bathrooms, laundries and kitchens can contain asbestos. Leave it intact and we\u2019ll sample it, then seal, remove and sign it off.',cap:'On site \u00b7 Bathroom',svc:'Asbestos removal'},
    roof:{l:'Roof or eaves',sub:'Roof sheeting or eaves? Leave it intact until it\u2019s checked.',desc:'Cement roof sheeting, eaves and fascia on older Queensland homes are common asbestos finds. Keep off it and send a photo.',cap:'On site \u00b7 Roof and gutter',svc:'Asbestos removal'},
    fence:{l:'Fence',sub:'Old fence sheeting? Don\u2019t break it up.',desc:'Fibro fence sheets shed fibres when cut, cracked or hosed. Leave them standing and we\u2019ll tell you what it is and what to do.',cap:null,svc:'Asbestos removal'},
    flooring:{l:'Flooring / vinyl',sub:'Old vinyl or floor tiles? Don\u2019t lift or sand them.',desc:'Older vinyl sheet, tiles and the glue underneath can contain asbestos. Leave the floor covering down until it\u2019s tested.',cap:'On site \u00b7 Flooring',svc:'Asbestos removal'},
    meter:{l:'Meter board',sub:'Old meter board? Don\u2019t drill, screw or cut it.',desc:'Older meter boards often have asbestos backing. Your electrician isolates the power, we remove the board and clean up, it\u2019s independently checked, and the new board goes in.',cap:null,svc:'Meter board removal'},
    emergency:{l:'Damaged / emergency',sub:'Storm, fire or impact damage? Call now.',desc:'We make the site safe first, then plan the removal. Call 0403 126 276, any time, and send photos if you can.',cap:'On site \u00b7 Danger tape and skip bin',svc:'Emergency / storm damage'},
    notsure:{l:'Not sure',sub:'Not sure what it is? Start with a photo.',desc:'Send a photo and your suburb. We\u2019ll tell you what it looks like and whether it needs testing.',cap:'On site \u00b7 Porch taped off',svc:'Asbestos testing & inspection'}
  };
  var root=$('.finder');if(!root)return;
  var opts=$$('.fopt',root),sub=$('#heroSub'),desc=$('#heroDesc'),cap=$('#heroCap'),cta=$('#heroCta'),out=$('.hero-out'),imgs=$$('.hp-stack .hp'),defSub=sub.textContent,defCap=cap.textContent,defCta=cta.innerHTML;
  opts.forEach(function(o,i){o.tabIndex=i===0?0:-1});
  function pick(key,focus){
    var j=JOBS[key];if(!j)return;warm();
    opts.forEach(function(o){var on=o.dataset.job===key;o.setAttribute('aria-checked',on?'true':'false');o.tabIndex=on?0:-1;if(on&&focus)o.focus()});
    sub.textContent=j.sub;desc.textContent=j.desc;desc.hidden=false;
    out.classList.remove('swap');void out.offsetWidth;out.classList.add('swap');
    var has=imgs.some(function(im){return im.dataset.job===key});imgs.forEach(function(im){im.classList.toggle('on',has?im.dataset.job===key:im.dataset.job==='default')});
    if(key==='emergency'){cta.removeAttribute('data-open-quote');cta.href='tel:+61403126276';cta.innerHTML='Call now 0403 126 276';}
    else{cta.setAttribute('data-open-quote','');cta.href='#quote';cta.innerHTML='Start your quote <span class="btn-arrow" aria-hidden="true">\u2192</span>';}
    prefill(j.svc,j.l);
  }
  opts.forEach(function(o,i){
    o.addEventListener('click',function(){pick(o.dataset.job,false)});
    o.addEventListener('keydown',function(e){
      var n=opts.length,k=i;
      if(e.key==='ArrowRight'||e.key==='ArrowDown')k=(i+1)%n;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')k=(i-1+n)%n;else return;
      e.preventDefault();pick(opts[k].dataset.job,true);
    });
  });
  var warmed=false,warm=function(){if(warmed)return;warmed=true;imgs.forEach(function(p){var b=p.dataset.b;if(!b)return;var im=p.querySelector('img');['avif','webp'].forEach(function(f){var s=document.createElement('source');s.type='image/'+f;s.srcset=b+'.'+f;p.insertBefore(s,im)});im.src=b+'.jpg';p.removeAttribute('data-b')})};
  ['pointerenter','focusin','touchstart'].forEach(function(t){root.addEventListener(t,warm,{once:true,passive:true})});
  window.__alFinder=pick;
})();

/* ---- reviews ---- */
(function(){
  var slides=$$('.rslide'),dots=$$('[data-rgo]'),cur=0;if(!slides.length)return;
  function go(i){cur=(i+slides.length)%slides.length;slides.forEach(function(s,k){s.classList.toggle('on',k===cur)});dots.forEach(function(d,k){d.setAttribute('aria-selected',k===cur?'true':'false');d.tabIndex=k===cur?0:-1})}
  dots.forEach(function(d,k){d.addEventListener('click',function(){go(k)});d.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){e.preventDefault();go(cur+1);dots[cur].focus()}else if(e.key==='ArrowLeft'){e.preventDefault();go(cur-1);dots[cur].focus()}})});
  var p=$('[data-rprev]'),n=$('[data-rnext]');
  p&&p.addEventListener('click',function(){go(cur-1)});n&&n.addEventListener('click',function(){go(cur+1)});
  var st=$('#rstage'),sx=0;
  st&&st.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});
  st&&st.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)go(cur+(dx<0?1:-1))},{passive:true});
  go(0);
})();

/* ---- before/after sliders ---- */
(function(){
  $$('.ba').forEach(function(fig){
    var r=$('.ba-range',fig),view=$('.ba-view',fig);
    function set(v){fig.style.setProperty('--pos',v+'%')}
    r.addEventListener('input',function(){set(r.value)});
    if(!reduce&&io&&fig===$$('.ba')[0]){
      var hinted=false;
      new IntersectionObserver(function(es,ob){if(es[0].isIntersecting&&!hinted){hinted=true;ob.disconnect();
        var t0=performance.now(),dur=900;
        (function step(t){var k=Math.min(1,(t-t0)/dur),v=50+Math.sin(k*Math.PI*2)*16*(1-k*.3);
          if(!r.__touched){r.value=v;set(v)}if(k<1&&!r.__touched)requestAnimationFrame(step);else if(!r.__touched){r.value=50;set(50)}})(t0);
      }},{threshold:.6}).observe(view);
      ['pointerdown','keydown'].forEach(function(t){r.addEventListener(t,function(){r.__touched=true},{once:true})});
    }
  });
})();

/* ---- photo strip: buttons + mouse drag ---- */
(function(){
  var s=$('#strip');if(!s)return;
  var by=function(d){s.scrollBy({left:d*Math.max(240,s.clientWidth*.7),behavior:reduce?'auto':'smooth'})};
  var pv=$('[data-sprev]'),nx=$('[data-snext]');
  pv&&pv.addEventListener('click',function(){by(-1)});nx&&nx.addEventListener('click',function(){by(1)});
  var down=false,sx=0,sl=0,moved=false;
  s.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')return;down=true;moved=false;sx=e.clientX;sl=s.scrollLeft});
  addEventListener('pointermove',function(e){if(!down)return;var dx=e.clientX-sx;if(Math.abs(dx)>4){moved=true;s.classList.add('drag')}s.scrollLeft=sl-dx},{passive:true});
  addEventListener('pointerup',function(){down=false;s.classList.remove('drag')});
  s.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false}},true);
})();

/* ---- services ---- */
(function(){
  var ck='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 5 5 9-10" stroke="#ed713c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var S=[
    {t:'Asbestos removal',l:'Fibro walls, eaves, roofs, bathrooms and meter boards, taken out by a licensed crew and signed off.',b:['The area is sealed and signed before any work starts.','Material is wetted, wrapped and removed by the licensed crew.','Legal disposal, then an independent final inspection and the completion paperwork.','Friable asbestos is handed to licensed partners.'],svc:'Asbestos removal',u:'https://alliancegroups.com.au/asbestos-removal-brisbane/'},
    {t:'Testing & inspection',l:'Find out what it is before anyone touches it.',b:['We take a sample and send it to an accredited lab.','You get a clear result and what it means for the job.','Until the result is back, please don\u2019t cut, drill or sand the material.'],svc:'Asbestos testing & inspection',u:'https://alliancegroups.com.au/asbestos-testing-inspection-brisbane/'},
    {t:'Emergency make-safe',l:'Storm, fire or impact damage that has disturbed old materials.',b:['Call 0403 126 276 any time, 24/7.','We make the site safe first, then plan the removal.','Photos of the damage help us triage faster.'],svc:'Emergency / storm damage',u:'https://alliancegroups.com.au/emergency-hazmat-response/'},
    {t:'Mould & compliance',l:'Mould remediation and the paperwork landlords, strata and owners need.',b:['Mould remediation in homes and commercial spaces.','Asbestos registers and compliance documents.','Clear records you can hand to an agent, insurer or strata manager.'],svc:'Mould remediation',u:'https://alliancegroups.com.au/mould-remediation/'}
  ];
  var body=$('#svcBody'),det=$('#svcDetail'),list=$('.svc');if(!body)return;
  function render(i,swap){
    var s=S[i];
    body.innerHTML='<div><h3>'+s.t.replace('&','&amp;')+'</h3><p class="sd-lede">'+s.l+'</p><div class="sd-act"><button type="button" class="btn btn-p btn-sm" data-pick="'+i+'">Get a free quote <span class="btn-arrow" aria-hidden="true">\u2192</span></button><a class="btn btn-g btn-sm" href="tel:+61403126276">Call 0403 126 276</a></div><a class="sd-more" href="'+s.u+'">More about '+s.t.toLowerCase().replace('&','&amp;')+'</a></div><ul class="sd-list">'+s.b.map(function(x){return '<li>'+ck+'<span>'+x+'</span></li>'}).join('')+'</ul>';
    det.setAttribute('aria-labelledby','svc-t'+i);
    if(swap){body.classList.remove('swap');void body.offsetWidth;body.classList.add('swap')}
    $$('.card',list).forEach(function(c,k){c.classList.toggle('on',k===i)});
  }
  var go=tabs(list,'.card',function(i){render(i,true)});
  render(0,false);
  body.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(!b)return;var s=S[+b.dataset.pick];prefill(s.svc,s.t);openPanel(b)});
})();

/* ---- process tabs ---- */
(function(){
  var P=[
    {h:'Send the details',p:'Fill in the form or call. A photo, your suburb and a rough idea of how much is plenty to start.',c:'01 \u00b7 What you\u2019ve found'},
    {h:'Inspection & written quote',p:'We look at what you\u2019ve sent, inspect where needed, and send a clear written quote.',c:'02 \u00b7 Marked up and assessed'},
    {h:'Safe, contained removal',p:'The area is sealed and signed, material is wetted and wrapped, and the licensed crew removes it.',c:'03 \u00b7 Sealed and contained'},
    {h:'Final inspection & paperwork',p:'Legal disposal, an independent final inspection and the completion paperwork in your hands.',c:'04 \u00b7 Removed, bagged, signed off'}
  ];
  var tl=$('.st-tabs');if(!tl)return;
  var imgs=$$('.sti'),n=$('#stN'),h=$('#stH'),p=$('#stP'),c=$('#stCap'),body=$('.st-body'),panel=$('#stPanel'),cur=0;
  var go=tabs(tl,'[data-st]',function(i){
    cur=i;var s=P[i];n.textContent='0'+(i+1);h.textContent=s.h.replace('&amp;','&');p.textContent=s.p;c.textContent=s.c;
    imgs.forEach(function(im,k){im.classList.toggle('on',k===i)});
    panel.setAttribute('aria-labelledby','st-t'+i);
    body.classList.remove('swap');void body.offsetWidth;body.classList.add('swap');
    nx.textContent=i===3?'Back to step 1':'Next step \u2192';
  });
  var nx=$('#stNext');nx.addEventListener('click',function(){go((cur+1)%4,false)});
  panel.setAttribute('aria-labelledby','st-t0');
})();

/* ---- map tabs ---- */
(function(){
  var l=$('.gm-tabs');if(!l)return;
  var ps=$$('.gm-panel');
  tabs(l,'[data-gm]',function(i){ps.forEach(function(p,k){p.hidden=k!==i;p.classList.toggle('on',k===i)})});
  var fr=$('#gmapFrame'),ifr=$('.gmap-embed',fr);
  if(ifr)ifr.addEventListener('load',function(){fr.classList.add('is-live')});
})();

/* ---- FAQ search accordion ---- */
(function(){
  var q=$('#faqQ'),cnt=$('#faqCount'),none=$('#faqNone'),items=$$('.faq details');if(!q||!items.length)return;
  items.forEach(function(d){$$('summary,.ans p',d).forEach(function(n){n.__t=n.__t||n.firstChild&&n.firstChild.nodeValue})});
  var total=items.length;
  cnt.textContent=total+' questions';
  function esc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
  function mark(node,re){
    var tn=node.firstChild;if(!tn||tn.nodeType!==3)return;
    (node.__ins||[]).forEach(function(x){x.remove()});node.__ins=[];
    var txt=node.__t;
    if(!re){tn.nodeValue=txt;return}
    var last=0,m,parts=[],ref=tn.nextSibling;re.lastIndex=0;
    while((m=re.exec(txt))){if(m[0]==='')break;parts.push(D.createTextNode(txt.slice(last,m.index)));var mk=D.createElement('mark');mk.textContent=m[0];parts.push(mk);last=m.index+m[0].length}
    if(!parts.length){tn.nodeValue=txt;return}
    parts.push(D.createTextNode(txt.slice(last)));
    tn.nodeValue='';
    parts.forEach(function(x){node.insertBefore(x,ref);node.__ins.push(x)});
  }
  function run(){
    var v=q.value.trim().toLowerCase(),toks=v.split(/\s+/).filter(Boolean),re=toks.length?new RegExp(toks.map(esc).join('|'),'gi'):null,hit=0;
    items.forEach(function(d){
      var s=$('summary',d),a=$('.ans p',d),text=(s.__t+' '+a.__t).toLowerCase();
      var ok=toks.every(function(t){return text.indexOf(t)>-1});
      d.hidden=!ok;if(ok)hit++;
      mark(s,ok?re:null);mark(a,ok?re:null);
      if(toks.length&&ok)d.open=true;
    });
    if(!toks.length)items.forEach(function(d,k){d.open=k===0});
    none.hidden=hit>0;
    cnt.textContent=toks.length?(hit+' of '+total+' questions match'):(total+' questions');
  }
  q.addEventListener('input',run);
  items.forEach(function(d){d.addEventListener('toggle',function(){
    if(d.open&&!q.value.trim())items.forEach(function(o){if(o!==d)o.open=false});
  })});
})();

/* ---- thank-you state (?sent=1) ---- */
(function(){
  if(!/[?&]sent=1/.test(location.search))return;
  var w=$('#quoteWrap'),t=$('#qThanks');if(!w||!t)return;
  w.classList.add('sent');t.hidden=false;
  wait(function(){t.scrollIntoView({block:'center'});t.focus({preventScroll:true})},50);
})();
})();

