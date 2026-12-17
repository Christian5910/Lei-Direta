"""Validate CP04 presentation contracts against original CP03 ZIP. No render claims."""
import hashlib, json,re,sys,zipfile
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
R=Path(__file__).resolve().parents[2];D=R/'dist'; routes=json.loads((R/'tools/pages.json').read_text())
class P(HTMLParser):
 def __init__(self,s):super().__init__();self.items=[];self.feed(s)
 def handle_starttag(self,t,a):self.items.append((t,dict(a)))
 def ids(self):return [a['id'] for _,a in self.items if 'id'in a]
 def hrefs(self,n):return {urljoin('https://ld.invalid/'+n,a['href']) for t,a in self.items if t=='a' and 'href'in a and urlsplit(urljoin('https://ld.invalid/'+n,a['href'])).netloc=='ld.invalid'}
 def find(self,cls):return [(t,a) for t,a in self.items if cls in a.get('class','').split()]
 def byid(self,id):return [a for _,a in self.items if a.get('id')==id]
with zipfile.ZipFile(sys.argv[1]) as z:
 old='portal-juridico/'
 for n in routes:
  a=P(z.read(old+'dist/'+n).decode());b=P((D/n).read_text())
  assert set(a.ids())<=set(b.ids()) and len(b.ids())==len(set(b.ids())),n
  assert a.hrefs(n)<=b.hrefs(n),n
  assert len(b.find('direct-nav'))==1 and len(b.find('nav-task-primary'))==2,n
  assert len(b.byid('query'))==1 and len(b.byid('main-nav'))==1,n
  assert len(b.find('section-index'))==len(a.find('section-index')),n
 invariant=[]
 for p in sorted((R/'data').glob('*')):
  if p.is_file():invariant.append(p.relative_to(R).as_posix())
 invariant+=['assets/'+p.name for p in (R/'assets').glob('*.js') if p.name not in ['interactive.js','navigation.js']]
 invariant+=['assets/icons.svg','package-lock.json','package.json','tools/pages.json','tools/worker-template.js','server.py']
 for n in invariant:assert z.read(old+n)==(R/n).read_bytes(),n
 # Verify the only simulator script edit is a layout wrapper, not arithmetic or behavior.
 before=z.read(old+'assets/interactive.js').decode();after=(R/'assets/interactive.js').read_text()
 x='<div id="fine-fields"></div><div id="fine-out" role="status" aria-atomic="true"></div></div>`';y='<div class="grid gap-4 lg:grid-cols-2 items-start"><div id="fine-fields" class="min-w-0"></div><div id="fine-out" class="min-w-0" role="status" aria-atomic="true"></div></div></div>`'
 assert before.replace(x,y,1)==after
css=(R/'assets/tailwind.css').read_text();res=(R/'assets/style.css').read_text();src=(R/'design/tailwind.input.css').read_text()
assert '@apply ' not in css and '@tailwind ' not in css
for token in ['--paper','--ink','--green','--danger','--brand','--gold','--focus','--radius','--shadow']:
 assert token in css,token
for sel in ['.panel','.reading-grid','.header-inner','.direct-nav','.feature-card','.fieldgrid','.search-results','.site-footer','.section-index','.suggest-row']:
 assert sel in css or (sel=='.direct-nav' and sel in res),sel
for cls in ['col-span-full','min-w-0','gap-4','lg\\:grid-cols-2','sm\\:grid-cols-2','border-s-4','text-on-header','focus-visible\\:outline-gold']:
 assert '.'+cls in css,cls
assert re.search(r'nav-ready\s+\.direct-nav\{display:flex\}',res)
assert (D/'assets/tailwind.css').read_bytes()==(R/'assets/tailwind.css').read_bytes()
print(json.dumps({'routes':len(routes),'preserved_ids_and_local_destinations':True,'invariant_files':len(invariant),'simulator_only_markup':True,'css_contract':'pass','compiled_bytes':len(css.encode()),'residual_bytes':len(res.encode()),'source_apply_count':src.count('@apply'),'build':(R/'sw-version.txt').read_text().splitlines()[0]},ensure_ascii=False,indent=2))
