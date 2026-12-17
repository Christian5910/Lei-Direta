"""Smoke-test the same dist/ under a static hosting prefix, without rewrites."""
import os,tempfile,shutil,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp:
 shutil.copytree(root/'dist',Path(tmp)/'consulta')
 with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp)) as http:
  threading.Thread(target=http.serve_forever,daemon=True).start()
  base=f'http://127.0.0.1:{http.server_port}/consulta/'
  try:
   with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=br.new_context();page=ctx.new_page()
    page.goto(base)
    expect(page.locator('h1')).to_contain_text('Entenda a lei.')
    page.wait_for_function('navigator.serviceWorker.controller',timeout=65000)
    assert page.evaluate('navigator.serviceWorker.controller.scriptURL')==base+'service-worker.js'
    ctx.set_offline(True)
    page.goto(base+'temas/lgpd/decisoes-automatizadas')
    expect(page).to_have_url(base+'temas/lgpd/decisoes-automatizadas/')
    expect(page.locator('h1')).to_have_text('Revisão de decisões automatizadas')
    page.locator('#query').fill('artigo 20 LGPD')
    expect(page.locator('#suggest-pop')).to_be_visible()
    br.close()
   print('OK: PWA na subpasta /consulta/, endereço de seção offline e busca.')
  finally:http.shutdown()
