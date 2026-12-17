"""Simulate deploying this build over the preceding static build at one URL."""
import os, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright,expect
old=Path(os.environ['PORTAL_PREVIOUS_DIST']).resolve()
new=Path(__file__).resolve().parents[1]/'dist'
assert (old/'index.html').is_file() and (new/'service-worker.js').is_file()
class BuildHandler(SimpleHTTPRequestHandler):
    directory_to_serve=old
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(type(self).directory_to_serve),**kwargs)
    def do_GET(self):
        if self.path=='/observador':
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(b'<!doctype html><title>Observador de teste</title>')
            return
        super().do_GET()
    def log_message(self,*args):pass
    def end_headers(self):
        if self.path in ('/service-worker.js','/sw.js','/sw-version.txt'):self.send_header('Cache-Control','no-cache')
        super().end_headers()
http=ThreadingHTTPServer(('127.0.0.1',0),BuildHandler)
threading.Thread(target=http.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{http.server_port}/'
try:
 with sync_playwright() as p:
    br=p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    context=br.new_context()
    page=context.new_page()
    page.goto(url)
    assert page.title()=='Lei Clara · LGPD e propriedade intelectual'
    page.wait_for_function('navigator.serviceWorker.controller',timeout=60000)
    page.evaluate("""localStorage.setItem('bd:workspace-v1', JSON.stringify({saved:['biblioteca/lgpd/direitos'],notes:{lgpd:'Nota legada'},dossiers:[],flows:[]}))""")
    rel=(new/'sw-version.txt').read_text().splitlines()[0]
    page.evaluate("window.__abaAntiga='aberta'; window.__anterior=navigator.serviceWorker.controller")
    BuildHandler.directory_to_serve=new
    page.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
    def wait_for_async(target,expression,arg=None):
        end=monotonic()+65
        while monotonic()<end:
            if target.evaluate(expression,arg):return
            target.wait_for_timeout(100)
        raise AssertionError('O estado esperado do PWA não foi alcançado')
    wait_for_async(page,"()=>navigator.serviceWorker.getRegistration().then(r=>r.waiting?.state==='installed')")
    assert page.evaluate("window.__abaAntiga==='aberta' && window.__anterior===navigator.serviceWorker.controller")
    # In a legacy root-scope install a test observer must bypass that
    # worker; otherwise the observer itself keeps the old version waiting.
    probe=context.new_page()
    cd=context.new_cdp_session(probe)
    cd.send('Network.enable')
    cd.send('Network.setBypassServiceWorker',{'bypass':True})
    probe.goto(url+'observador')
    assert probe.evaluate('!navigator.serviceWorker.controller')
    page.close()
    wait_for_async(probe,"""async rel=>{
      const r=await navigator.serviceWorker.getRegistration();
      const keys=await caches.keys();
      return r?.active?.state==='activated'&&!r.waiting&&keys.some(k=>k.endsWith(rel))&&!keys.some(k=>k.includes(':1.1-'));
    }""",rel)
    page=context.new_page()
    page.goto(url)
    expect(page.locator('h1')).to_contain_text('Entenda a lei.')
    page.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')",timeout=65000)
    expect(page.locator('#offline-state')).to_contain_text('Páginas prontas')
    page.goto(url+'espaco/index.html')
    expect(page.locator('#tool-content')).to_contain_text('Nota legada')
    assert page.locator('a[href$="temas/lgpd/direitos/index.html"]').count()==1
    print('OK: migração 1.1 → edição atual sem recarga forçada; favoritos e notas recuperados.')
    br.close()
finally:
 http.shutdown();http.server_close()
