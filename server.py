"""Local preview. Binds to loopback and serves only the public allowlist."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import argparse,json,gzip,io
from functools import lru_cache
ROOT=Path(__file__).resolve().parent
PUBLIC_ROOT=ROOT/'dist' if (ROOT/'tools/build_public.py').is_file() or (ROOT/'dist').is_dir() else ROOT
PAGES=set(json.loads((ROOT/'tools/pages.json').read_text(encoding='utf-8')))
RUNTIME={
 'manifest.json','service-worker.js','sw.js','sw-version.txt','offline.html',
 'assets/legal-refs.js','assets/style.css','assets/tailwind.css','assets/icons.svg','assets/icon.svg',
 'assets/brand-mark.svg','assets/favicon-32.png','assets/rawline.css',
 'assets/pwa-192.png','assets/pwa-512.png','assets/pwa-maskable-512.png','assets/apple-touch-icon.png',
 'assets/prefs.js','assets/routes.js','assets/navigation.js','assets/legacy.js','assets/filter.js','assets/actions.js',
 'assets/chat.js','assets/law-reader.js','assets/context-glossary.js','assets/space-help.js','assets/guided.js','data/guided-units.js','assets/law-finder.js','assets/search-ui.js','assets/query-page.js','assets/pwa-register.js','assets/interactive.js',
 'assets/case-rules.js','assets/case-flow.js','assets/simulation-rules.js','assets/revisao-v24.js','assets/chapter.js','assets/inventory.js','assets/search.js','assets/workspace.js','assets/portfolio.js','assets/data-map.js',
 'assets/LICENSE-bootstrap-icons.txt','assets/LICENSE-tailwindcss.txt','data/knowledge.js','data/knowledge-compact.js','data/laws.js','data/law-review.js','data/search.js',
}
FONT_FILES={f'assets/fonts/rawline-{w}.woff2' for w in (400,500,600,700,800)} | {'assets/fonts/OFL-Rawline.txt','assets/fonts/Copyright-Rawline.txt'}
# Exact names only, no broad directory exposure. Source/stage and compact package share this contract.
if all((ROOT/f).is_file() for f in FONT_FILES):RUNTIME.update(FONT_FILES)
PUBLIC=PAGES | RUNTIME
WORKER={'service-worker.js','sw.js','sw-version.txt'}
SAFETY_HEADERS={
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'X-Frame-Options':'DENY',
 'Permissions-Policy':'camera=(), geolocation=(), microphone=()',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'self'",
}
ENTRY_ALIASES={p[:-len('index.html')] for p in PAGES}
SEARCH_PATH='data/search.js'
SEARCH_BUNDLES={SEARCH_PATH,'assets/search.js'}
@lru_cache(maxsize=len(SEARCH_BUNDLES))
def packed_search(rel=SEARCH_PATH):
 return gzip.compress((PUBLIC_ROOT/rel).read_bytes(),compresslevel=5,mtime=0)
def accepts_gzip(header):
 for value in header.split(','):
  name,*params=value.strip().lower().split(';')
  if name!='gzip':continue
  weight=1
  for param in params:
   k,_,v=param.strip().partition('=')
   if k=='q':
    try: weight=float(v)
    except ValueError: weight=0
  if 0<weight<=1:return True
 return False
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(PUBLIC_ROOT),**kwargs)
 def log_request(self, code='-', size='-'):
  # Do not record visitor-supplied URLs, queries or identifiers in terminal logs.
  # Log only the HTTP method, status and byte count for local diagnostics.
  method=self.command if self.command in ('GET','HEAD','POST','OPTIONS','PUT','DELETE','PATCH') else 'OTHER'
  self.log_message('%s %s %s',method,str(code),str(size))
 def log_error(self, format, *args):
  # BaseHTTPRequestHandler can include the request target in parsing errors.
  self.log_message('HTTP request error')
 def do_POST(self):
  if urlsplit(self.path).path!='/api/chat':return self.fail()
  def reply(code,data):
   body=json.dumps(data,ensure_ascii=False).encode('utf8');self.send_response(code);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  origin=f'http://127.0.0.1:{self.server.server_port}'
  if self.headers.get('Origin') not in (origin,f'http://localhost:{self.server.server_port}') or self.headers.get('Host') not in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}') or self.headers.get('Content-Type','').split(';')[0]!='application/json':return reply(403,{'error':'Origem ou formato inválido.'})
  try:n=int(self.headers.get('Content-Length','0'))
  except ValueError:return reply(400,{'error':'Tamanho inválido.'})
  if not 0<n<=524288:return reply(413,{'error':'Entrada muito longa.'})
  try:data=json.loads(self.rfile.read(n))
  except (ValueError,UnicodeError):return reply(400,{'error':'JSON inválido.'})
  try:from backend.chat import call
  except ImportError:return reply(503,{'error':'Assistente disponível somente no projeto completo. Use a pesquisa local.'})
  try:code,result=call(data)
  except Exception:return reply(500,{'error':'Falha interna do assistente local. Execute o diagnóstico Groq.','code':'local_backend'})
  return reply(code,result)
 def send_head(self):
  path=urlsplit(self.path).path
  if path.startswith('//'): return self.fail()
  rel=unquote(path[1:]) if path.startswith('/') else unquote(path)
  if rel in SEARCH_BUNDLES and rel in PUBLIC and accepts_gzip(self.headers.get('Accept-Encoding','')):
   payload=packed_search(rel)
   self.send_response(200)
   self.send_header('Content-Type','application/javascript')
   self.send_header('Content-Encoding','gzip')
   self.send_header('Content-Length',str(len(payload)))
   self.end_headers()
   return io.BytesIO(payload)
  if rel in WORKER:
   # Deterministic ZIPs can give different builds the same file timestamp.
   # Serve these three small files on revalidation instead of using mtime
   # alone to return 304 for a stale worker. Other assets keep normal HTTP.
   try: payload=(PUBLIC_ROOT/rel).read_bytes()
   except OSError:return self.fail()
   self.send_response(200)
   self.send_header('Content-Type',self.guess_type(rel))
   self.send_header('Content-Length',str(len(payload)))
   self.end_headers()
   return io.BytesIO(payload)
  if rel in ENTRY_ALIASES or rel in PUBLIC or rel+'/' in ENTRY_ALIASES:return super().send_head()
  return self.fail()
 def fail(self):
  self.send_error(404);return None
 def end_headers(self):
  if unquote(urlsplit(self.path).path.lstrip('/')) in SEARCH_BUNDLES: self.send_header('Vary','Accept-Encoding')
  if unquote(urlsplit(self.path).path.lstrip('/')) in WORKER: self.send_header('Cache-Control','no-cache')
  for k,v in SAFETY_HEADERS.items():self.send_header(k,v)
  super().end_headers()
if __name__=='__main__':
 parser=argparse.ArgumentParser(description='Abre a Lei Direta neste computador.')
 parser.add_argument('--port',type=int,default=8010)
 parser.add_argument('--open',action='store_true',dest='open_browser')
 a=parser.parse_args()
 if not (PUBLIC_ROOT/'index.html').is_file():parser.exit(1,'Distribuicao ausente. Execute CONFIGURAR-E-ABRIR.cmd no projeto completo.\n')
 try:
  for rel in sorted(SEARCH_BUNDLES):
   packed_search(rel)  # Compress once before listening; workers verify decoded original bytes.
  with ThreadingHTTPServer(('127.0.0.1',a.port),Handler) as http:
   url=f'http://127.0.0.1:{http.server_port}/'
   print(url,flush=True)
   if a.open_browser:
    from threading import Thread
    import webbrowser
    Thread(target=webbrowser.open,args=(url,),daemon=True).start()
   http.serve_forever()
 except KeyboardInterrupt:pass
 except OSError as e:parser.exit(1,f'Não foi possível iniciar: {e}. Feche a versão anterior ou use --port 8001.\n')
