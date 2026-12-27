"""Build the v7 preview: python3 build.py V6_CHECKOUT SNAPSHOT_SITE OUT
V6_CHECKOUT: a checkout of claude/v4-convert-remaining-pages (photo library). SNAPSHOT_SITE: kv-snapshot/site."""
import sys,os,re,shutil
from PIL import Image,ImageOps
v6,snap,out=sys.argv[1:4]
here=os.path.dirname(os.path.abspath(__file__))
sys.path[:0]=[here,v6+'/tools/v6']
from library import LIB
from pages import PAGES
os.makedirs(out,exist_ok=True)
used={}
def img(k):
    if k=='video': return 'job.mp4'
    src=snap+'/assets/img/hero-flyover-poster-1280.webp' if k=='film' else v6+'/'+LIB[k][0]
    f=k+'.webp'
    if k not in used:
        im=ImageOps.exif_transpose(Image.open(src)).convert('RGB')
        im.thumbnail((1400,1300)); im.save(f'{out}/{f}',quality=80,method=6); used[k]=1
    return f
body=''
for id,_,h in PAGES:
    body+=f'<main id="{id}" hidden>'+re.sub(r'\{([a-z0-9-]+)\}',lambda m:img(m[1]),h)+'</main>\n'
for k in('stud-before','stud-during','stud-after'): img(k)
shutil.copy(snap+'/assets/video/hero-flyover-m.mp4',out+'/job.mp4')
shutil.copy(snap+'/assets/nd/fonts/archivo-var.woff2',out)
for n in('ink','copper'): shutil.copy(f'{snap}/assets/img/logo-full-{n}.png',f'{out}/logo-{n}.png')
shutil.copy(here+'/style.css',out)
tabs=''.join(f'<a href="#{i}">{n}</a>' for i,n,_ in PAGES)
open(out+'/index.html','w').write(open(here+'/shell.html').read().replace('<!--TABS-->',tabs).replace('<!--PAGES-->',body))
print(sorted(used))
