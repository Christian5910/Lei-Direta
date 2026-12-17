"""Check all documents, resources, CSP, and canonical /directory/ replies."""
import base64,gzip,hashlib,json,re,sys,threading
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,unquote
from urllib.error import HTTPError
from urllib.request import ProxyHandler,Request,build_opener
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from server import PUBLIC,WORKER,PAGES,Handler,ThreadingHTTPServer
D=ROOT/'dist'
assert {p.relative_to(D).as_posix() for p in D.rglob('*') if p.is_file()}==PUBLIC|{'_headers'}
for name in PUBLIC:
 assert (ROOT/name).read_bytes()==(D/name).read_bytes(),name
class Page(HTMLParser):
 def __init__(self):super().__init__();self.urls=[];self.h1s=0
 def handle_starttag(self,name,attrs):
  a=dict(attrs)
  self.urls+= [a[key] for key in ('href','src','action') if key in a]
  if name=='h1':self.h1s+=1
for p in PAGES:
 text=(D/p).read_text(encoding='utf-8')
 assert 'projeto escolar' not in text.lower() and '© 2026 Christian de Oliveira Rodrigues' in text,p
 assert 'id="query"' in text and 'assets/tailwind.css' in text,p
 parser=Page();parser.feed(text)
 assert parser.h1s==1,p
 for l in parser.urls:
  assert not re.match(r'#(?:biblioteca|espaco|ferramentas|legislacao|busca)/',l),l
  if l.startswith('#'):continue
  url=urlsplit(urljoin('https://example.invalid/teste/'+p,l))
  if url.netloc=='example.invalid':
   assert url.path.startswith('/teste/') and unquote(url.path[len('/teste/'):]) in PUBLIC,(p,l,url.path)
   assert 'q=' not in url.query,(p,l)
script=(D/'service-worker.js').read_text()
assert (D/'sw.js').read_bytes()==(D/'service-worker.js').read_bytes()
pins=json.loads(re.search(r"const ASSETS=(\{.*?\});",script).group(1))
assert set(pins)==PUBLIC-WORKER
version,*paths=(D/'sw-version.txt').read_text().splitlines()
assert paths==list(pins) and f'const RELEASE="{version}";' in script
for path,h in pins.items():
 assert h=="sha256-"+base64.b64encode(hashlib.sha256((D/path).read_bytes()).digest()).decode('ascii'),path
manifest=json.loads((D/'manifest.json').read_text())
assert manifest['display']=='standalone' and manifest['start_url']=='./index.html' and manifest['scope']=='./'
assert all(x['src'].removeprefix('./') in PUBLIC for x in manifest['icons'])
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
 t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
 opener=build_opener(ProxyHandler({}));origin=f'http://127.0.0.1:{server.server_port}/'
 try:
  for name in sorted(PUBLIC|{'','temas/lgpd/','temas/lgpd/direitos/'}):
   with opener.open(origin+name,timeout=5) as r:
    assert r.status==200 and "connect-src 'self'" in r.headers["Content-Security-Policy"],name
    check=name+'index.html' if not name or name.endswith('/') else name
    assert r.read()==(D/check).read_bytes(),name
  source=(D/'data/search.js').read_bytes()
  with opener.open(Request(origin+'data/search.js',headers={'Accept-Encoding':'gzip'}),timeout=4) as response:
   assert response.headers['Content-Encoding']=='gzip' and response.headers['Vary']=='Accept-Encoding'
   packed=response.read();assert len(packed)<len(source) and gzip.decompress(packed)==source
  with opener.open(Request(origin+'data/search.js',headers={'Accept-Encoding':'gzip;q=0'}),timeout=4) as response:
   assert not response.headers.get('Content-Encoding') and response.read()==source
  print(f'Índice HTTP local: {len(packed)} bytes gzip / {len(source)} identidade.')
  for name in ('AGENTS.md','data/knowledge.json','data/legal-device-review.json','docs/validacao/registro-sessao.csv','experiments/neural/index.html','server.py','research/manifesto.json','tools/pages.json','node_modules/tailwindcss/package.json'):
   for method in ('GET','HEAD'):
    try:opener.open(Request(origin+name,method=method),timeout=4)
    except HTTPError as e:assert e.code==404,(name,e.code)
    else:raise AssertionError(name)
 finally:server.shutdown();t.join(timeout=3)
print(f'OK: {len(PAGES)} documentos, {len(PUBLIC)} recursos, links relativos, cache íntegro e HTTP restrito.')
