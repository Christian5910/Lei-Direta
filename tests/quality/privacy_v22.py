"""Selective deletion and another open tab; real browser, no personal data."""
import os,sys
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R))
from server import Handler, ThreadingHTTPServer
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as http:
 thread=Thread(target=http.serve_forever,daemon=True);thread.start()
 root=f'http://127.0.0.1:{http.server_port}/'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
   ctx=browser.new_context(service_workers='block')
   a=ctx.new_page();b=ctx.new_page()
   a.goto(root)
   a.evaluate("""()=>{
    const inv={id:'ficticio',title:'Diagrama de teste',mode:'link',source:'',basis:'',evidence:''};
    localStorage.setItem('bd:asset-register', JSON.stringify([inv]));
    localStorage.setItem('bd:workspace-v1',JSON.stringify({saved:['biblioteca/lgpd/direitos'],notes:{lgpd:'Nota fictícia'},dossiers:[],flows:[]}));
    localStorage.setItem('bd:theme',JSON.stringify('dark'));
    localStorage.setItem('aplicacao-vizinha','preservada');
   }""")
   a.goto(root+'espaco/index.html')
   b.goto(root+'ferramentas/acervo/index.html')
   expect(b.get_by_role('heading',name='Diagrama de teste')).to_be_visible()
   expect(a.get_by_text('Nota fictícia')).to_be_visible()
   a.locator('#clear-all').click();expect(a.locator('#clear-dialog')).to_be_visible()
   a.get_by_role('button',name='Apagar os dados selecionados').click()
   expect(a.locator('#clear-error')).not_to_be_empty()
   a.locator('#clear-inventory').check();a.get_by_role('button',name='Cancelar',exact=True).click()
   expect(b.get_by_role('heading',name='Diagrama de teste')).to_be_visible()
   a.locator('#clear-all').click();a.locator('#clear-inventory').check();a.get_by_role('button',name='Apagar os dados selecionados').click()
   expect(b.get_by_text('Nenhum material registrado.')).to_be_visible()
   expect(a.get_by_text('Nota fictícia')).to_be_visible()
   assert a.evaluate("localStorage.getItem('aplicacao-vizinha')")=='preservada'
   a.locator('#clear-all').click();a.locator('#clear-space').check();a.locator('#clear-preferences').check()
   a.get_by_role('button',name='Apagar os dados selecionados').click()
   expect(a.get_by_text('Nota fictícia')).to_have_count(0)
   assert a.evaluate("['bd:workspace-v1','bd:workspace-v2','bd:workspace-v3','bd:asset-register','bd:theme'].every(k=>localStorage.getItem(k)===null)")
   assert a.evaluate("localStorage.getItem('aplicacao-vizinha')")=='preservada'
   print('PASS exclusão local: seleção obrigatória, cancelamento, inventário separado entre abas, notas, preferências e isolamento da origem compartilhada.')
 finally:
  http.shutdown();thread.join()
