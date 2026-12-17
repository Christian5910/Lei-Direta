"""CP07 static identity + route preservation. Original CP06 return is argument."""
import json,sys,zipfile,hashlib,re
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
R=Path(__file__).resolve().parents[2]
class Page(HTMLParser):
 def __init__(self,text):super().__init__();self.items=[];self.feed(text)
 def handle_starttag(self,t,attrs):self.items.append((t,dict(attrs)))
 def ids(self):return [a['id'] for t,a in self.items if 'id'in a]
 def hrefs(self,n):return {urljoin('https://ld.invalid/'+n,a['href']) for t,a in self.items if t=='a' and 'href'in a and urlsplit(urljoin('https://ld.invalid/'+n,a['href'])).netloc=='ld.invalid'}
 def node(self,id):return next(a for t,a in self.items if a.get('id')==id)
 def count(self,id):return self.ids().count(id)
with zipfile.ZipFile(sys.argv[1]) as z:
 base='portal-juridico/'; routes=json.loads((R/'tools/pages.json').read_text());links=0
 for n in routes:
  old=Page(z.read(base+'dist/'+n).decode());text=(R/'dist'/n).read_text();new=Page(text)
  assert set(old.ids())<=set(new.ids()) and len(new.ids())==len(set(new.ids())),n
  assert old.hrefs(n)<=new.hrefs(n),n
  assert 'menu-context' not in text and 'Plataforma independente ·' not in text,n
  assert new.count('theme')==new.count('contrast')==new.count('back-top')==1,n
  assert text.index('id="back-top"')>text.index('</footer>'),n
  assert 'assets/brand-mark.svg' in text and 'assets/favicon-32.png' in text and 'assets/rawline.css' in text,n
  links+=len(new.hrefs(n))
 # no search, legal content, simulator, storage or rubric changes.
 invariant=[p.relative_to(R).as_posix() for p in (R/'data').glob('*') if p.is_file()]+['assets/'+p.name for p in (R/'assets').glob('*.js') if p.name not in ['prefs.js','navigation.js']]+['assets/icons.svg','assets/tailwind.css','package.json','package-lock.json','tools/worker-template.js','docs/quality/rubric.json']
 assert json.loads(z.read(base+'tools/pages.json'))==routes
 for n in invariant:assert z.read(base+n)==(R/n).read_bytes(),n
 for n in ('pwa-192.png','pwa-512.png','pwa-maskable-512.png','apple-touch-icon.png','icon.svg'):
  assert z.read(base+'assets/'+n)!=(R/'assets'/n).read_bytes(),n
 assert len(json.loads((R/'data/guided-units.json').read_text())['units'])==13
print(json.dumps({'routes':len(routes),'unique_local_targets_per_page_total':links,'invariant_files':len(invariant),'previous_ids_and_links_preserved':True,'logo_pwa_replaced':True,'tailwind_reused_cp06':True},indent=2))
