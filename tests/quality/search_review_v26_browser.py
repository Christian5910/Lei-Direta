"""Known 2.6 UI scenario, with optional offline replay and portable browser selection."""
from __future__ import annotations
import json, os, threading
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit
from playwright.sync_api import expect, sync_playwright
import sys
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from server import Handler,ThreadingHTTPServer

class Quiet(Handler):
    def log_message(self,*args):pass

QUESTION='Quero registrar meu logotipo, proteger meu código, usar capas de mangá e cadastrar alunos menores de idade.'
READINGS='Como registrar uma marca e como solicitar acesso aos meus dados pessoais?'
FOLLOW='Como comprovar autoria do software? Também confira se meu pedido no INPI foi concedido ontem.'
CHROMIUM=os.environ.get('PORTAL_CHROMIUM')
OFFLINE=os.environ.get('PORTAL_OFFLINE_REVIEW')=='1'
BROWSER=os.getenv('QUALITY_BROWSER','chromium')
WAIT=12000

def keys(page):
    return page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('lei-direta:pesquisa'))")
def data(page):
    return page.evaluate("JSON.parse(localStorage.getItem('bd:'+RightsWorkspace.storageKey)||'null')")
def search(page, text):
    page.locator('#query').fill(text)
    # Search by click to avoid a highlighted autocomplete item receiving Enter.
    page.locator('button.search-submit').click()
    expect(page.locator('#query-edit')).to_have_value(text,timeout=WAIT)
    expect(page.locator('#research-controls')).to_be_visible(timeout=WAIT)
    q=urlsplit(page.url);assert not q.query and not q.fragment,(q.query,q.fragment)
def activate(p,selector):
    target=p.locator(selector);target.focus();p.keyboard.press('Enter')
def exercise(page,session,root):
    errors,requests=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.goto(root)
    if OFFLINE:
        page.wait_for_function("() => navigator.serviceWorker.getRegistration().then(r=>Boolean(r?.active))",timeout=WAIT)
        page.reload()
        page.wait_for_function("() => Boolean(navigator.serviceWorker.controller)",timeout=WAIT)
        expect(page.locator('#offline-state')).to_contain_text('Páginas prontas',timeout=WAIT)
        session.set_offline(True)
    search(page,QUESTION)
    assert not keys(page),keys(page)
    activate(page,'#query-review-toggle')
    expect(page.locator('#query-review-heading')).to_be_focused()
    rows=page.locator('.review-objective')
    expect(rows.first).to_be_visible()
    n=rows.count()
    assert 2<=n<=7,n
    first=rows.first.locator('textarea')
    text='Como comprovar autoria do software; como pedir registro de marca'
    first.fill(text)
    first.evaluate("(n,i)=>n.setSelectionRange(i,i)",text.index(';')+1)
    activate(page,'.review-objective:first-child [data-review-action=split]')
    expect(rows).to_have_count(n+1)
    expect(rows.nth(1).locator('textarea')).to_be_focused()
    activate(page,'.review-objective:first-child [data-review-action=join]')
    expect(rows).to_have_count(n)
    activate(page,'#query-review-add')
    expect(rows).to_have_count(n+1)
    expect(rows.last.locator('textarea')).to_be_focused()
    rows.last.locator('textarea').fill('Como solicitar acesso aos próprios dados?')
    activate(page,'.review-objective:last-child [data-review-action=remove]')
    expect(rows).to_have_count(n)
    first.fill('Como comprovar autoria do software?')
    rows.first.locator('input').fill('programa de computador')
    activate(page,'.review-objective:first-child [data-review-action=run]')
    expect(page.locator('#query-overview')).to_contain_text('Foi pesquisada somente a parte escolhida')
    expect(page.locator('#query-edit')).to_have_value(QUESTION)
    expect(page.locator('#query-plan-heading')).to_be_focused()
    assert 'programa+de+computador' not in page.url
    activate(page,'#query-review-run')
    expect(page.locator('#query-overview')).to_contain_text('Resultado da revisão manual')
    page.locator('#query-engine-lane').select_option('v25')
    expect(page.locator('#query-engine-status')).to_contain_text('Comparação com a mesma pergunta na 2.5')
    expect(page.locator('#query-review-toggle')).to_have_count(0)
    expect(page.locator('#query-edit')).to_have_value(QUESTION)
    page.locator('#query-engine-lane').select_option('hybrid')
    expect(page.locator('#query-overview')).to_contain_text('Resultado da revisão manual')
    activate(page,'#query-review-toggle')
    expect(rows.first.locator('input')).to_have_value('programa de computador')
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
    search(page,FOLLOW)
    activate(page,'#answer-toggle')
    expect(page.locator('#answer-box')).to_contain_text('Não consultamos dados ou casos reais')
    expect(page.get_by_role('link',name='Revisar leituras num dossiê')).to_have_attribute('target','_blank')
    assert not keys(page)
    over=('Como solicitar acesso aos meus dados pessoais? '*20).strip()
    assert 720<len(over)<1400
    page.goto(root+'busca/index.html#'+urlencode({'q':over}))
    expect(page.locator('#results-info')).to_contain_text('não foi cortada nem executada')
    expect(page.locator('#query-edit')).to_have_value(over)
    page.get_by_text('Separar o texto sem perder o restante').click()
    pieces=page.locator('#query-overview details p')
    first_chunk=pieces.nth(1).text_content()
    remainder=pieces.nth(2).text_content()
    assert first_chunk+remainder==over and len(first_chunk)<=720
    page.get_by_role('button',name='Continuar com o texto restante').click()
    expect(page.locator('#query-edit')).to_have_value(remainder)
    assert not urlsplit(page.url).fragment
    # A named law and article retain reader access without turning history into current legal advice.
    search(page,'Art. 52 da LGPD')
    reader=page.get_by_role('link',name='Abrir dispositivo no leitor')
    expect(reader).to_be_visible()
    reader.click()
    expect(page.locator('#law-list')).to_contain_text('52')
    page.locator('button.search-submit').wait_for()
    search(page,READINGS)
    options=page.locator('.query-to-case')
    expect(options.locator('summary')).to_be_visible(timeout=WAIT)
    options.locator('summary').click()
    candidates=options.locator('[data-reading-candidate]')
    assert candidates.count()>=2
    chosen=candidates.first.get_attribute('value')
    candidates.first.focus();page.keyboard.press('Space')
    options.get_by_role('button',name='Revisar apenas as selecionadas no dossiê').click()
    expect(page.locator('[data-reading]')).to_have_count(1)
    fragment=parse_qs(urlsplit(page.url).fragment)
    assert fragment.get('leituras')==[chosen] and fragment.get('voltar')==['1']
    assert not any(x in page.url for x in ['logotipo','mangá','Quero'])
    expect(page.locator('input[data-answer]:checked')).to_have_count(0)
    expect(page.locator('#case-topic-options .refs a').first).to_be_visible()
    activate(page,'[data-reading]')
    assert data(page) is None
    page.locator('#project-name').fill('Roteiro sintético de idioma')
    page.locator('#case-assets summary').click()
    page.locator('#add-case-asset').click()
    asset=page.locator('[data-object]').first
    identity=asset.get_attribute('data-object')
    asset.locator('[data-object-field=label]').fill('Ativo sintético')
    page.locator('#case-form button[type=submit]').click()
    page.locator('[data-reading-asset]').select_option(identity)
    expect(page.locator('#case-save-alert')).to_contain_text('Vínculo atualizado')
    page.locator('#save-case').click()
    expect(page.locator('#toast')).to_contain_text('Dossiê salvo')
    saved=data(page)['dossiers'][0]
    assert saved['subjects']==[chosen] and saved['readingAssets']=={chosen:identity}
    with page.expect_download() as download:page.locator('#export-case').click()
    backup=json.loads(download.value.path().read_text())
    assert backup['readingAssets']==saved['readingAssets'] and READINGS not in json.dumps(backup,ensure_ascii=False)
    page.locator('#case-return-query').click()
    expect(page.locator('#query-edit')).to_have_value(READINGS,timeout=WAIT)
    assert not keys(page),keys(page)
    page.locator('#query-editor summary').click()
    activate(page,'#query-clear')
    expect(page.locator('#query-edit')).to_have_value('')
    expect(page.locator('#query')).to_have_value('')
    assert not keys(page) and not urlsplit(page.url).fragment
    assert not errors,errors
    assert all(r.startswith(root) for r in requests),requests
    assert all('logotipo' not in r and 'software%3F' not in r for r in requests)
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server,sync_playwright() as w:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            kwargs={'args':['--no-sandbox','--disable-dev-shm-usage']} if BROWSER=='chromium' else {}
            exe=os.getenv('PORTAL_BROWSER') or (CHROMIUM if BROWSER=='chromium' else None)
            if exe:kwargs['executable_path']=exe
            b=getattr(w,BROWSER).launch(**kwargs)
            ctx=b.new_context(viewport={'width':320,'height':844},accept_downloads=True,locale='pt-BR',service_workers='allow' if OFFLINE else 'block')
            exercise(ctx.new_page(),ctx,f'http://127.0.0.1:{server.server_port}/')
            print(f'PASS {BROWSER} {b.version} em 320 CSS px: {"offline" if OFFLINE else "loopback"}, teclado, revisão, leitor, seleção, vínculo/exportação, retorno e limpeza; zero solicitações externas.')
            b.close()
        finally:server.shutdown()

