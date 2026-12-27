"""Package live ("now") and calm ("new") copies as one private preview.
  python3 -I preview.py NOW_DIR NEW_DIR OUT_DIR
Forms, tracking and the lead handler are removed so a test tap can never send an enquiry."""
import re, sys, shutil
from pathlib import Path
NOW, NEW, OUT = map(Path, sys.argv[1:4])
PAGES = {'home': 'index.html', 'roof': 'asbestos-roof-removal-brisbane/index.html', 'redcliffe': 'asbestos-removal-redcliffe/index.html'}
GUARD = '''<script>
addEventListener('submit',function(e){e.preventDefault();e.stopImmediatePropagation();if(e.target.checkValidity())parent.postMessage('sent','*')},true);
addEventListener('click',function(e){var a=e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');if(h.charAt(0)==='#')return;e.preventDefault();
if(/^tel:|^mailto:/.test(h))return;var p=h.replace(/^https?:\\/\\/alliancegroups\\.com\\.au/,'');
parent.postMessage(p==='/'?'home':/roof-removal-brisbane/.test(p)?'roof':/removal-redcliffe/.test(p)?'redcliffe':'other','*')},true);
</script>'''
used = set()

def rel(s, up=''):
    def f(m):
        used.add(m[2].split('?')[0]); return m[1] + up + m[2].split('?')[0]
    s = re.sub(r'''(["'(\s,])/?((?:assets/|abg-)[A-Za-z0-9_./-]+(?:\?v=\w+)?)''', f, s)
    return s

def page(s):
    s = re.sub(r'<script id="alliance-lead-handler-v2">.*?</script>', '', s, flags=re.S)
    s = re.sub(r'<script[^>]*src=[^>]*(ahrefs|cloudflareinsights|analytics)[^>]*>\s*</script>', '', s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>', '', s, flags=re.S)
    s = re.sub(r'<source[^>]*type="image/avif"[^>]*>', '', s)
    s = re.sub(r'<link[^>]*(\.avif|canonical|og:)[^>]*>|<meta[^>]*(og:|twitter:)[^>]*>', '', s)
    s = re.sub(r'action="https://formsubmit\.co/[^"]*"', 'action="#"', s)
    s = re.sub(r'<input type="hidden" name="_cc"[^>]*>', '', s)
    s = re.sub(r'<head>', '<head>' + GUARD, s, count=1)
    assert 'formsubmit' not in s and 'submitLead' not in s
    return rel(s)

shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True)
for kind, d in (('now', NOW), ('new', NEW)):
    for k, p in PAGES.items():
        (OUT/f'{kind}-{k}.html').write_text(page((d/p).read_text()))
done = set()
while used - done:
    f = (used - done).pop(); done.add(f)
    src = NEW/f if (NEW/f).exists() else NOW/f
    if not src.is_file(): print('skip', f); continue
    dst = OUT/f; dst.parent.mkdir(parents=True, exist_ok=True)
    if f.endswith('.css'):
        t = src.read_text(); base = Path(f).parent
        def u(m):
            t_ = m[1].strip('"\''); 
            if t_.startswith(('data:', '#', 'http')): return m[0]
            t_ = t_.split('?')[0].split('#')[0]
            tgt = Path(t_[1:]) if t_.startswith('/') else Path(*(base/t_).parts)
            parts = []
            for x in tgt.parts: parts.pop() if x == '..' else parts.append(x)
            used.add('/'.join(parts)); return 'url(' + '../'*len(base.parts if str(base) != '.' else ()) + '/'.join(parts) + ')'
        dst.write_text(re.sub(r'url\(([^)]{1,200})\)', u, t))
    elif f.endswith('.js'):
        dst.write_text(rel(src.read_text()))
    else: shutil.copy(src, dst)
shutil.copy(Path(__file__).with_name('preview.html'), OUT/'index.html')
print(len(list(OUT.rglob('*'))), 'files')
