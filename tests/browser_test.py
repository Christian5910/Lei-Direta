"""User entry point, real multipage navigation, search, tools and offline."""
import json, os, sys, tempfile
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from server import Handler, ThreadingHTTPServer, PUBLIC
HTTP_PORTAL=os.environ.get('PORTAL_TEST_URL')
server=None
if HTTP_PORTAL:
    base=HTTP_PORTAL.rstrip('/')+'/'
else:
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
screens=os.environ.get("PORTAL_SCREENSHOTS")
with sync_playwright() as pw:
    args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
    exe=os.environ.get('PORTAL_CHROMIUM')
    browser=pw.chromium.launch(executable_path=exe,args=args)
    print('Chromium',browser.version,flush=True)
    ctx=browser.new_context(viewport={'width':1370,'height':950},reduced_motion='reduce')
    reqs=[];errors=[]
    page=ctx.new_page()
    page.on('request',lambda r:reqs.append((r.resource_type,r.url)))
    page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(base,wait_until='domcontentloaded')
        expect(page.locator('h1')).to_contain_text('Entenda a lei.')
        expect(page.get_by_role('contentinfo')).to_contain_text('© 2026 Christian de Oliveira Rodrigues')
        assert 'projeto escolar' not in page.locator('body').inner_text().lower()
        expect(page.locator('#query')).to_be_visible()
        if screens:page.screenshot(path=str(Path(screens)/'desktop.png'))
        page.locator('#query').fill('pa')
        expect(page.locator('#suggest-pop')).to_be_hidden()
        page.locator('#query').fill('pat')
        expect(page.locator('#suggest-pop')).to_be_visible()
        expect(page.locator(".suggest-row").first).to_be_visible()
        assert 1<=page.locator('.suggest-row').count()<=10
        # The popup may be visible while the lazy index is still loading.
        page.locator('#query').fill('Expiração de propriedade intelectual')
        expect(page.locator('#suggest-0')).to_contain_text('Vigência')
        if screens:page.screenshot(path=str(Path(screens)/'busca.png'))
        page.locator('#query').press('ArrowDown')
        expect(page.locator('#query')).to_have_attribute('aria-activedescendant','suggest-0')
        page.evaluate('window.__previousDocument=123')
        with page.expect_navigation():page.locator('#query').press('Enter')
        expect(page).to_have_url(base+'temas/patentes/vigencia/index.html')
        assert page.evaluate('window.__previousDocument===undefined')
        expect(page.locator('h1')).to_contain_text('Vigência')
        expect(page.locator('.reading-detail h2')).to_have_text('Entenda a regra em detalhe')
        expect(page.locator('a[href$="#art40"]').first).to_be_visible()
        page.locator('[data-save]').click()
        expect(page.locator('[data-save]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-note]').click()
        page.locator('#note-value').fill('Rever data de depósito')
        page.locator('button[value="save"]').click()
        page.goto(base+'espaco/index.html')
        expect(page.locator('#tool-content')).to_contain_text('Rever data de depósito')
        expect(page.locator('#tool-content a[href$="temas/patentes/vigencia/index.html"]')).to_be_visible()
        page.goto(base+'temas/lgpd/index.html')
        page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
        expect(page.locator('#back-top')).to_be_visible()
        expect(page.locator('#query')).to_be_in_viewport()
        assert not page.locator('#theme').bounding_box() or page.locator('#theme').bounding_box()['y']<0
        page.locator('#back-top').click()
        assert page.evaluate('window.scrollY')==0
        expect(page.locator('#back-top')).to_be_hidden()
        page.locator('#theme').click()
        expect(page.locator('#theme')).to_contain_text('Escuro')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.locator('#contrast').click()
        expect(page.locator('#contrast')).to_have_attribute('aria-pressed','true')
        page.goto(base+'legislacao/lgpd/index.html?art=20')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        expect(page.locator('html')).to_have_attribute('data-contrast','true')
        expect(page.locator('#law-20')).to_contain_text('Ponto de leitura')
        page.locator('#theme').click();page.locator('#contrast').click()
        page.locator('#query').fill('Artigo 52 LGPD')
        page.locator('#query').press('Escape')
        with page.expect_navigation():page.get_by_role('button',name='Pesquisar',exact=True).click()
        expect(page.locator('.exact-result')).to_contain_text('art. 52')
        expect(page.locator('#search-results article').first).to_be_visible()
        page.locator('#answer-toggle').click()
        expect(page.locator('#answer-box')).to_contain_text('Trechos da biblioteca')
        page.goto(base+'ferramentas/casos/index.html')
        page.locator('#load-kana').click();page.locator('#suggest').click()
        expect(page.locator('#suggestions')).to_contain_text('Sugestões')
        page.locator('#case-form button[type="submit"]').click()
        expect(page.locator('#case-out')).to_contain_text('O link comum aponta')
        page.locator('input[value="media"]').check();page.locator('#case-form button[type="submit"]').click()
        expect(page.locator('#case-out')).to_contain_text('Antes de publicar um arquivo copiado')
        page.locator('[data-step="0"]').check();page.locator('#save-case').click()
        page.goto(base+'espaco/index.html');page.get_by_role('button',name='Continuar',exact=True).click()
        expect(page.locator('[data-step="0"]')).to_be_checked()
        assert '#dossie=' in page.url and 'dossie=' not in urlparse(page.url).query
        page.goto(base+'ferramentas/multas/index.html')
        page.locator('#amount').fill('6000000000')
        expect(page.locator('#fine-out')).to_contain_text('50.000.000,00')
        page.goto(base+'ferramentas/acervo/index.html')
        page.locator('#asset-title').fill('Capa fictícia')
        page.locator('#asset-mode').select_option('copy')
        page.locator('#asset-save').click()
        expect(page.locator('#asset-list')).to_contain_text('Capa fictícia')
        page.goto(base+'ferramentas/mapa-dados/index.html')
        page.locator('#flow-title').fill('Contato')
        page.locator('#flow-purpose').fill('Responder dúvidas')
        page.locator('#flow-form button[type=submit]').click()
        expect(page.locator('#flow-list')).to_contain_text('Contato')
        page.goto(base+'#biblioteca/lgpd/direitos')
        expect(page).to_have_url(base+'temas/lgpd/direitos/index.html')
        expect(page.locator('h1')).to_contain_text('Direitos do titular')
        # Browser-controlled install event: validate handoff and hiding, not OS app install.
        result=page.evaluate("""async ()=>{
         let count=0;const event=new Event('beforeinstallprompt',{cancelable:true});
         event.prompt=async()=>{count++;};event.userChoice=Promise.resolve({outcome:'accepted'});
         window.dispatchEvent(event);const b=document.querySelector('#install-btn'),revealed=!b.hidden;
         b.click();await Promise.resolve();window.dispatchEvent(new Event('appinstalled'));
         return [revealed,count,b.hidden,event.defaultPrevented];
        }""")
        assert result==[True,1,True,True],result
        mobile=ctx.new_page()
        mobile.set_viewport_size({'width':390,'height':844});mobile.goto(base)
        expect(mobile.locator('#query')).to_be_visible()
        assert mobile.evaluate('document.documentElement.scrollWidth===innerWidth')
        if screens:mobile.screenshot(path=str(Path(screens)/'mobile.png'))
        mobile.locator('#query').fill('Meu site precisa de encarregado?')
        expect(mobile.locator('#suggest-pop')).to_be_visible()
        assert mobile.evaluate('document.documentElement.scrollWidth===innerWidth')
        mobile.locator('.suggest-row').first.click()
        expect(mobile.locator('h1')).to_be_visible()
        mobile.evaluate('scrollTo(0,document.body.scrollHeight)')
        expect(mobile.locator('#query')).to_be_in_viewport()
        expect(mobile.locator('#back-top')).to_be_visible()
        # JS disabled: documents, content and links are usable independently.
        nojs=browser.new_context(java_script_enabled=False)
        static=nojs.new_page()
        static.goto(base+'temas/lgpd/index.html')
        static.locator('#obj-direitos').get_by_role('link',name='Direitos do titular e como fazer um pedido').click()
        expect(static.locator('h1')).to_contain_text('Direitos do titular')
        expect(static.locator('.reading-detail')).to_contain_text('15 dias')
        nojs.close()
        print('OK: desktop/mobile, busca e navegação real, JS desligado, atalhos, cores, instalação simulada e dados locais.',flush=True)
        page.wait_for_function('navigator.serviceWorker.controller',timeout=55000)
        worker=page.evaluate('navigator.serviceWorker.controller.scriptURL')
        assert worker.endswith('/service-worker.js'),worker
        counts=page.evaluate("""async ()=>{
         const names=await caches.keys();
         const c=await caches.open(names.find(n=>n.startsWith('biblioteca-direitos-release:')));
         return (await c.keys()).length;
        }""")
        assert counts==len(PUBLIC)-2,(counts,len(PUBLIC))
        if server:
            server.shutdown();server.server_close();server=None
        ctx.set_offline(True)
        page.goto(base+'temas/software/licencas/index.html')
        expect(page.locator('h1')).to_contain_text('Licenças de código')
        page.goto(base+'busca/index.html#q=expira%C3%A7%C3%A3o+de+propriedade+intelectual')
        expect(page.locator('#search-results article').first).to_contain_text('Vigência')
        page.goto(base+'ferramentas/acervo/index.html')
        expect(page.locator('#asset-list')).to_contain_text('Capa fictícia')
        assert not errors, errors
        assert not [url for kind,url in reqs if urlparse(url).netloc!=urlparse(base).netloc or any(x in urlparse(url).query for x in ('q=','dossie='))],reqs
        print('OK: PWA com',counts,'recursos; rota nunca visitada, pesquisa e inventário offline; sem API/ CDN.',flush=True)
    finally:
        if server:server.shutdown();server.server_close()
        browser.close()
