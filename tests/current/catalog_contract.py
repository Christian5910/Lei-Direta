"""Validate the new editorial/catalog contract against real generated HTML and source data.
No dependency beyond the standard library and Node for the actual browser filter predicate.
"""
from pathlib import Path
from html.parser import HTMLParser
import json, subprocess, sys, zipfile, hashlib, re
R=Path(__file__).resolve().parents[2]; D=R/'dist'
K=json.loads((R/'data/knowledge.json').read_text(encoding='utf8')); profiles=json.loads((R/'data/law-editorial.json').read_text(encoding='utf8'))
sources={**K['sources'],**json.loads((R/'data/tariff-sources.json').read_text(encoding='utf8'))}; topics={p['id'] for p in K['pages']}; keys={p['id']+'/'+s['id'] for p in K['pages'] for s in p['sections']}
class Parse(HTMLParser):
 def __init__(self,path):super().__init__();self.rows=[];self.families=[];self.ids=set();self.main=False;self.mainlinks=0;self.feed(path.read_text(encoding='utf8'))
 def handle_starttag(self,tag,attrs):
  d=dict(attrs);classes=d.get('class','').split()
  if tag=='main':self.main=True
  if 'id'in d:self.ids.add(d['id'])
  if self.main and tag=='a' and 'href'in d:self.mainlinks+=1
  if 'source-tile'in classes:self.rows.append(dict(id=d['id'],family=d['data-canonical'],kind=d['data-kind'],topics=d['data-topics'].split(),text=d['data-filter-text']))
  if 'data-source-family'in d:self.families.append(d['data-source-family'])
 def handle_endtag(self,tag):
  if tag=='main':self.main=False
catalog=Parse(D/'legislacao/index.html')
assert len(catalog.rows)==len(sources)==97
assert len(catalog.families)==len(set(catalog.families))==83
assert {x['id'] for x in catalog.rows}=={'fonte-'+sid for sid in sources}
assert {x['family'] for x in catalog.rows}==set(catalog.families)
assert all(set(x['topics'])<=topics for x in catalog.rows)
assert catalog.mainlinks==143
assert {'source-topic','source-kind','local-filter','filter-reset'}<=catalog.ids
assert len(profiles)==6 and sum(len(p['points']) for p in profiles.values())==17
corpus=json.loads((R/'backend/corpus/index.json').read_text(encoding='utf8'));by={r['id']:r for r in corpus};assert len(corpus)==128
for sid,profile in profiles.items():
 assert profile['verified_url'].startswith('https://') and profile['checked']=='2026-12-17'
 assert profile['summary'] and profile['example'] and profile['limit'] and 'pendente' in profile['review']
 assert all(p['topic'] in keys for p in profile['points'])
 assert all(re.fullmatch(r'(?:[0-9]+(?:-[a-z])?)?',a) for p in profile['points'] for a in p['articles'])
 html=(D/f'legislacao/{sid}/index.html').read_text(encoding='utf8');assert 'id="pontos-lei"' in html and 'id="exemplo-lei"' in html and profile['checked'] in html
 row=by['legislacao/'+sid];path=R/'backend/corpus'/row['file'];assert row['sha256']==hashlib.sha256(path.read_bytes()).hexdigest();txt=path.read_text(encoding='utf8');assert profile['summary'] in txt and profile['limit'] in txt
 assert {a for p in profile['points'] for a in p['articles'] if a}<={s['article'] for s in row['sources']}
assert sum('class="ld-law-column"' in p.read_text(encoding='utf8') for p in (D/'legislacao').glob('*/index.html'))==39
assert not (D/'data/law-editorial.json').exists() and not (D/'backend').exists()
subprocess.run(['node',str(R/'tests/current/catalog_filter.test.cjs')],input=json.dumps(catalog.rows,ensure_ascii=False).encode(),check=True,cwd=R)
if len(sys.argv)>1:
 z=zipfile.ZipFile(sys.argv[1]);base='portal-juridico/'
 for name in z.namelist():
  if name.startswith(base+'data/') and not name.endswith('/'):
   assert z.read(name)==(R/name[len(base):]).read_bytes(),name
 for name in ('assets/search.js','assets/guided.js','assets/interactive.js','assets/chat.js','assets/portfolio.js','assets/workspace.js','assets/case-rules.js','assets/simulation-rules.js','assets/tailwind.css','assets/brand-mark.svg','backend/chat.py','netlify/functions/chat.mjs','backend/policy.json','docs/quality/rubric.json'):
  assert z.read(base+name)==(R/name).read_bytes(),name
 previous=json.loads(z.read(base+'backend/corpus/index.json'))
 assert {r['id']:(r['title'],r['keywords'],r['summary']) for r in previous}=={r['id']:(r['title'],r['keywords'],r['summary']) for r in corpus},'ranking metadata changed'
 print('Base: dados, políticas, pesquisa, chat, fórmulas, marca e CSS Tailwind anteriores preservados por bytes.')
print('OK: 97 publicações, 83 famílias, 39 templates, 6 perfis e 17 pontos; paridade do corpus e isolamento.')
