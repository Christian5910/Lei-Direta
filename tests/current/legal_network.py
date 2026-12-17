import json,sys,hashlib,zipfile
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
R=Path(__file__).resolve().parents[2];D=R/'dist';P=json.loads((R/'data/law-editorial.json').read_text());records=json.loads((R/'backend/corpus/index.json').read_text());by={r['id']:r for r in records}
assert len(P)==15 and sum(len(p['points']) for p in P.values())==45
assert all(p.get('relations') for p in P.values())
class Parse(HTMLParser):
 def __init__(self,html):super().__init__();self.ids=set();self.links=[];self.feed(html)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:self.ids.add(a['id'])
  if t=='a' and 'href' in a:self.links.append(a['href'])
for id,p in P.items():
 rel=f'legislacao/{id}/index.html';h=Parse((D/rel).read_text());assert 'normas-relacionadas' in h.ids
 paths={urlsplit(urljoin('https://test.invalid/'+rel,a)).path for a in h.links}
 for r in p['relations']:assert '/legislacao/'+r['source']+'/index.html' in paths and (D/('legislacao/'+r['source']+'/index.html')).is_file()
 row=by['legislacao/'+id];raw=(R/'backend/corpus'/row['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==row['sha256']
 for r in p['relations']:assert ('/legislacao/'+r['source']+'/index.html') in raw.decode()
for id in ('eca','ecad'):
 text=(D/f'legislacao/{id}/index.html').read_text();assert '17/03/2026' in text and '18/03/2026' in text and 'Lei Felca' in text and 'atualizacoes-lei' in text
if len(sys.argv)>1:
 with zipfile.ZipFile(sys.argv[1]) as z:
  for f in ('data/knowledge.json','data/laws.json','data/search.js','assets/search.js','assets/simulation-rules.js','assets/workspace.js','docs/quality/rubric.json'):
   assert z.read('portal-juridico/'+f)==(R/f).read_bytes(),f
print('OK: 15 perfis, 45 pontos, relações navegáveis, cronologia ECA e corpus com hashes.')
