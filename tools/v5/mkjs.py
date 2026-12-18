# Emits v5.js: the same transforms as transform.py + copy.py, for running inside the Cloudflare connector.
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import transform as t, copy as c
J = json.dumps
js = f'''const V5=(function(){{
const VIDEO={J(t.VIDEO)},BX_CSS={J(t.BX_CSS)},BX_HTML={J(t.BX_HTML)},BX_JS={J(t.BX_JS)},POLISH_CSS={J(t.POLISH_CSS)},EMG_CSS={J(t.EMG_CSS)};
const FOOT_BAD={J(t.FOOT_BAD)},FOOT_OK={J(t.FOOT_OK)},GMAP_BAD={J(t.GMAP_BAD)},GMAP_OK={J(t.GMAP_OK)},R={J(c.R)};
const rep1=(s,a,b)=>{{const i=s.indexOf(a);return i<0?s:s.slice(0,i)+b+s.slice(i+a.length)}};
function inner(h){{if(h.includes('id="heroFilm"'))return[h,false];let n=0;
 h=h.replace(/(<section class="hero phero" id="top"[^>]*>\\s*<div class="hero-film" aria-hidden="true"><img class="hf-poster"[^>]*>)(<\\/div>)/,(m,a,b)=>{{n++;return a+VIDEO+b}});
 h=h.replace(/(<p class="hero-film-cap mono"><i aria-hidden="true"><\\/i><span>)[^<]*(<\\/span>)/,(m,a,b)=>a+'Real Alliance job footage'+b);return[h,n===1]}}
function fixes(h){{let n=0;if(h.includes('hcall btn-emg')&&!h.includes('id="v5-emg"')){{h=rep1(h,'</head>',EMG_CSS+'\\n</head>');n++}}
 if(h.includes(FOOT_BAD)){{h=rep1(h,FOOT_BAD,FOOT_OK);n++}}if(h.includes(GMAP_BAD)){{h=rep1(h,GMAP_BAD,GMAP_OK);n++}}return[h,n]}}
function home(h){{if(h.includes('id="bx"'))return[h,false];const a=h.indexOf('<div class="ba-grid ba-one" data-in>'),b=h.indexOf('<div class="strip-wrap" data-in>');
 if(a<0||b<0||b<a)return[h,false];h=h.slice(0,a)+BX_HTML+'\\n    '+h.slice(b);
 h=rep1(h,'Drag to <span>see the difference.</span>','Drag to <span>see the strip-out.</span>');
 h=rep1(h,'<p>A real porch ceiling, before and after. Drag the handle, or use the arrow keys.</p>','<p>One real house, from lined rooms to bare frame. Drag the bar, tap a stage, or use the arrow keys.</p>');
 h=rep1(h,'</head>',BX_CSS+'\\n'+POLISH_CSS+'\\n</head>');h=rep1(h,'</body>',BX_JS+'\\n</body>');return[h,true]}}
function apply(h){{const miss=[];for(const[o,nw]of R){{const k=h.split(o).length-1;if(k!==1){{miss.push([k,o.slice(0,70)]);continue}}h=rep1(h,o,nw)}}return[h,miss]}}
return{{inner,fixes,home,apply}}}})();
'''
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'v5.js'),'w').write(js)
print(len(js))
