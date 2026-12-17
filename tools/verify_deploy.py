"""Verify deployed PWA bytes and public isolation without calling Groq. Run only against your own site."""
import argparse, base64, hashlib, json, re, urllib.request, urllib.error
from urllib.parse import urljoin,urlsplit
from concurrent.futures import ThreadPoolExecutor
p=argparse.ArgumentParser(description=__doc__);p.add_argument('site',help='https://your-site.netlify.app/');a=p.parse_args()
base=a.site.rstrip('/')+'/'
if urlsplit(base).scheme not in ('http','https'):p.error('Use uma URL HTTP(S).')
origin=urlsplit(base).netloc
def read(path,method='GET',body=None,headers=None):
 req=urllib.request.Request(urljoin(base,path),data=body,headers=headers or {},method=method)
 try:
  with urllib.request.urlopen(req,timeout=20) as r:
   if urlsplit(r.url).netloc!=origin:raise RuntimeError('Redirecionamento para outro domínio: '+path)
   return r.status,r.read(),r.headers
 except urllib.error.HTTPError as e:return e.code,e.read(),e.headers
code,worker,headers=read('service-worker.js');assert code==200 and 'no-cache' in headers.get('Cache-Control',''), 'Worker ou cabeçalho incorreto'
text=worker.decode();pins=json.loads(re.search(r'const ASSETS=(\{.*?\});',text).group(1));release=json.loads(re.search(r'const RELEASE=(".+?");',text).group(1))
assert read('sw.js')[1]==worker
assert read('sw-version.txt')[1].decode().splitlines()==[release,*pins]
def check(item):
 path,digest=item;status,data,_=read(path);return path,status==200 and 'sha256-'+base64.b64encode(hashlib.sha256(data).digest()).decode()==digest
with ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(check,pins.items()))
wrong=[name for name,ok in results if not ok]
assert not wrong,'Recursos divergentes: '+', '.join(wrong)
for path in ('backend/policy.json','backend/corpus/index.json','.env','docs/INDEX.md','tools/build_pages.py'):
 code,_,_=read(path);assert code in (403,404),f'Arquivo privado retornou HTTP {code}: {path}'
# Invalid consent: never contacts Groq. A disabled function may return 503 instead.
code,data,_=read('api/chat','POST',b'{"consent":false}',{'Origin':urlsplit(base).scheme+'://'+origin,'Content-Type':'application/json'})
assert code in (400,503),f'Rota API inesperada: HTTP {code}'
print('Build:',release,'| PWA:',len(results),'hashes confirmados | API:',code,'| Nenhuma chamada Groq realizada.')
