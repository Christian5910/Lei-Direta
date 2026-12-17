"""CP05 presentation contracts against exact CP04. Does not claim rendered quality."""
import json,sys,zipfile,hashlib,re
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
R=Path(__file__).resolve().parents[2];D=R/'dist'
class Page(HTMLParser):
 def __init__(self,text):super().__init__();self.items=[];self.feed(text)
 def handle_starttag(self,t,a):self.items.append((t,dict(a)))
 def ids(self):return [a['id'] for _,a in self.items if 'id' in a]
 def hrefs(self,n):return {urljoin('https://ld.invalid/'+n,a['href']) for t,a in self.items if t=='a' and 'href'in a and urlsplit(urljoin('https://ld.invalid/'+n,a['href'])).netloc=='ld.invalid'}
 def classes(self):return {c for _,a in self.items for c in a.get('class','').split()}
 def attr(self,id):return next(a for _,a in self.items if a.get('id')==id)
with zipfile.ZipFile(sys.argv[1]) as z:
 base='portal-juridico/'; routes=json.loads((R/'tools/pages.json').read_text()); links=0
 for n in routes:
  old=Page(z.read(base+'dist/'+n).decode());new=Page((D/n).read_text())
  assert set(old.ids())<=set(new.ids()) and len(new.ids())==len(set(new.ids())),n
  assert old.hrefs(n)<=new.hrefs(n),n
  assert 'block' not in new.classes(),n
  links+=len(new.hrefs(n))
 invariant=[p.relative_to(R).as_posix() for p in (R/'data').glob('*') if p.is_file()]+['assets/'+p.name for p in (R/'assets').glob('*.js') if p.name not in ['interactive.js','navigation.js']]+['assets/icons.svg','package.json','package-lock.json','tools/pages.json','tools/worker-template.js','server.py','docs/quality/rubric.json']
 for n in invariant:assert z.read(base+n)==(R/n).read_bytes(),n
 old=z.read(base+'assets/interactive.js').decode();new=(R/'assets/interactive.js').read_text()
 assert old.replace('id="fine-fields" class="min-w-0"','id="fine-fields" class="ld-fine-input"').replace('id="fine-out" class="min-w-0"','id="fine-out" class="ld-fine-result"')==new
 for p in (R/'tests').rglob('*'):
  n=p.relative_to(R).as_posix()
  if p.is_file() and n in {x[len(base):] for x in z.namelist() if x.startswith(base+'tests/')}:
   assert z.read(base+n)==p.read_bytes(),n
src=(R/'design/tailwind.input.css').read_text();css=(R/'assets/tailwind.css').read_text();res=(R/'assets/style.css').read_text()
assert not re.search(r'\.block\s*\{',src) and not re.search(r'\.block(?=[\s.>{:])',res)
assert re.search(r'\.block\s*\{\s*display:\s*block',css) # utility only
assert '.sr-only' in css and '.sr-only{' not in res
for cls in ['.ld-section','.ld-mode','.ld-legal-reading','.ld-guided','.ld-fine-input','.ld-fine-result','.sr-only']:
 assert cls in css,cls
assert not re.search(r'@(?:tailwind|apply)\b',css)
assert (D/'assets/tailwind.css').read_bytes()==(R/'assets/tailwind.css').read_bytes()
assert len(json.loads((R/'data/guided-units.json').read_text())['units'])==13
print(json.dumps({'build':(R/'sw-version.txt').read_text().splitlines()[0],'routes':len(routes),'unique_local_targets_per_page_total':links,'preserved_ids_and_links':True,'invariant_files':len(invariant),'historical_tests_unchanged':True,'simulator_only_markup':True,'css_contract':'pass','compiler':'4.1.10 preview' if 'PREVIEW' in css else '3.4.19 canonical (banner)','residual_bytes':len(res.encode()),'compiled_bytes':len(css.encode())},ensure_ascii=False,indent=2))
