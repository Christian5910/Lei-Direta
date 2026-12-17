"""Static editorial contracts; optional prior project path checks route/anchor/data continuity."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit,unquote
import json,sys,hashlib,collections
R=Path(__file__).resolve().parents[2];D=R/'dist';P=json.loads((R/'tools/pages.json').read_text())
class Parse(HTMLParser):
 def __init__(self,p):super().__init__();self.ids=[];self.links=[];self.classes=collections.Counter();self.feed(p.read_text(encoding='utf8'))
 def handle_starttag(self,tag,attrs):
  d=dict(attrs);self.classes.update(d.get('class','').split());self.ids.extend([d['id']] if 'id' in d else []);self.links.extend([d['href']] if 'href' in d else [])
parsed={p:Parse(D/p) for p in P};links=anchors=0
for p,doc in parsed.items():
 assert len(doc.ids)==len(set(doc.ids)),p
 for href in doc.links:
  u=urlsplit(urljoin('https://test.invalid/'+p,href))
  if u.netloc!='test.invalid' or u.scheme not in ('https','http'):continue
  target=unquote(u.path.lstrip('/'));links+=1
  if target in parsed and u.fragment and '=' not in u.fragment:
   anchors+=1;assert unquote(u.fragment) in parsed[target].ids,(p,href)
assert len(P)==195
assert parsed['index.html'].classes['ld-home-intro']==1 and not parsed['index.html'].classes['feature-card']
assert parsed['temas/index.html'].classes['ld-library-group']==4
assert parsed['legislacao/index.html'].classes['ld-source-group']==5
assert parsed['legislacao/index.html'].classes['ld-source-editions']>=10
assert parsed['ferramentas/index.html'].classes['ld-service-group']==3
assert sum(x.classes['ld-reading-column'] for x in parsed.values())==73
assert not (R/'docs/history').exists()
assert not any((D/p).exists() for p in ['.env','backend','docs','tests','netlify'])
if len(sys.argv)>1:
 baseline=Path(sys.argv[1]);old=baseline/'dist'
 for p in P:assert set(Parse(old/p).ids)<=set(parsed[p].ids),p
 for p in (baseline/'data').glob('*'):
  if p.is_file():assert p.read_bytes()==(R/'data'/p.name).read_bytes(),p.name
 for name in ('search.js','guided.js','workspace.js','portfolio.js','case-rules.js','case-flow.js','simulation-rules.js','interactive.js','query-page.js','tailwind.css','brand-mark.svg'):
  assert (baseline/'assets'/name).read_bytes()==(R/'assets'/name).read_bytes(),name
print(f'OK: {len(P)} routes, {links} local hrefs, {anchors} static HTML fragments; editorial templates and clean package')
