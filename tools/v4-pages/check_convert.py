import re,os,html
import sys; src,out=sys.argv[1],sys.argv[2]  # usage: python3 check_convert.py <snapshot> <converted>
norm=lambda s: re.sub(r'\s+',' ',html.unescape(s)).strip()
def nodes(s): return [norm(x) for x in re.findall(r'>([^<]+)<',s) if len(norm(x))>20]
def txt(s): s=re.sub(r'<(script|style)[\s\S]*?</\1>','',s); return norm(re.sub(r'<[^>]+>',' ',s))
bad=0; dropped=0
for root,_,fs in os.walk(out):
  for f in fs:
    o=os.path.join(root,f); k=o[len(out):]; live=open(src+k).read(); new=open(o).read()
    art=re.search(r'<article class="prose">([\s\S]*?)</article>',live).group(1)
    m=re.search(r'<section[^>]*id="faq"[^>]*>[\s\S]*?</section>',live); faq=m.group(0) if m else ''
    # text intentionally dropped: the "Get a quote" chunk (v4 quote section replaces it)
    gq=re.search(r'<h2[^>]*>Get a (free )?quote</h2>([\s\S]*?)(?=<h2|$)',art,re.I)
    skip=set(nodes(gq.group(2))) if gq else set()
    dropped+=len(skip)
    newt=txt(new)
    faqhead=set(re.findall(r'<h2[^>]*>([^<]+)</h2>',faq))
    miss=[x for x in nodes(art)+nodes(faq) if x not in newt and x not in skip and x not in faqhead]
    links=set(re.findall(r'href="(/[^"#]*)"',art.replace(gq.group(0),'') if gq else art)); ml=links-set(re.findall(r'href="(/[^"#]*)"',new))
    if miss or ml: bad+=1; print(k,'missing',miss[:3],'links',ml)
print('pages checked',sum(len(f) for _,_,f in os.walk(out)),'with issues',bad,'| text nodes dropped with "Get a quote" chunks:',dropped)
