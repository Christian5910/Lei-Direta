"""Release contract: actual generated files, editorial references, direct search and deploy isolation."""
import json, re, hashlib, subprocess, sys, zipfile, tomllib, struct
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit,unquote
R=Path(__file__).resolve().parents[2];D=R/'dist';sys.path.insert(0,str(R))
from server import PUBLIC,PAGES,WORKER
K=json.loads((R/'data/knowledge.json').read_text());P=json.loads((R/'data/law-editorial.json').read_text());N=json.loads((R/'data/law-notes.json').read_text());sections={p['id']+'/'+s['id'] for p in K['pages'] for s in p['sections']}
assert len(P)==15 and sum(len(p['points']) for p in P.values())==68 and len(P['lgpd']['points'])==18
assert len(N)==15 and all(n['topic'] in sections and n['related'] in P for n in N.values())
assert all(p['summary'] and all(x['topic'] in sections and x['articles'] for x in p['points']) for p in P.values())
for sid in [*P,*N]:
 s=(D/f'legislacao/{sid}/index.html').read_text();assert 'Resumo em palavras comuns' in s and 'normas-relacionadas' in s,sid
 assert 'data-chat-prompt' in s,sid
class Parse(HTMLParser):
 def __init__(self,b):super().__init__();self.ids=[];self.links=[];self.feed(b.decode('utf-8'))
 def handle_starttag(self,t,a):
  d=dict(a)
  if 'id'in d:self.ids.append(d['id'])
  if 'href'in d:self.links.append(d['href'])
parsed={p:Parse((D/p).read_bytes()) for p in PAGES}; count=0
for p,h in parsed.items():
 assert len(h.ids)==len(set(h.ids)),p
 assert {'query','search-all','search-ask-ai'}<=set(h.ids),p
 for x in h.links:
  u=urlsplit(urljoin('https://test.invalid/'+p,x));target=unquote(u.path.lstrip('/'))
  if u.netloc=='test.invalid' and target in parsed and u.fragment and '=' not in u.fragment:
   assert unquote(u.fragment) in parsed[target].ids,(p,x);count+=1
if len(sys.argv)>1:
 with zipfile.ZipFile(sys.argv[1]) as z:
  for p,h in parsed.items():assert set(Parse(z.read('portal-juridico/dist/'+p)).ids)<=set(h.ids),p
  for name in ('data/knowledge.json','data/laws.json','data/search.js','assets/search.js','assets/simulation-rules.js','assets/workspace.js','docs/quality/rubric.json'):
   assert z.read('portal-juridico/'+name)==(R/name).read_bytes(),name
records=json.loads((R/'backend/corpus/index.json').read_text());by={r['id']:r for r in records};assert len(records)==128
for sid in [*P,*N]:
 row=by['legislacao/'+sid];b=(R/'backend/corpus'/row['file']).read_bytes();assert hashlib.sha256(b).hexdigest()==row['sha256'];assert (P[sid]['summary'] if sid in P else N[sid]['text']) in b.decode()
config=tomllib.loads((R/'netlify.toml').read_text());assert config['build']['publish']=='dist' and config['build']['processing']['html']['pretty_urls'] is False;assert 'backend/corpus/**' in config['functions']['included_files']
assert {p.relative_to(D).as_posix() for p in D.rglob('*') if p.is_file()}==PUBLIC|{'_headers'}
for size in (192,512):
 b=(D/f'assets/pwa-{size}.png').read_bytes();assert struct.unpack('>II',b[16:24])==(size,size)
assert 'no-cache' in (D/'_headers').read_text() and 'Content-Security-Policy' in (D/'_headers').read_text()
subprocess.run(['node','tests/current/direct_law_search.test.cjs'],cwd=R,check=True)
print(f'OK: {len(PAGES)} rotas, {count} fragmentos locais, 15 perfis/68 pontos, 15 notas complementares, corpus e configuração de publicação.')
