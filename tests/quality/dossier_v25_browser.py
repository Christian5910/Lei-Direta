"""The 2.5 bridge and procedural changes in a disposable localhost Chromium profile."""
import os,subprocess,sys
from pathlib import Path
from urllib.parse import urlencode,urlparse
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
server=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
base=server.stdout.readline().strip()
ask='Quero registrar meu logotipo, proteger meu código, usar capas de mangá e cadastrar alunos menores de idade. O que devo estudar?'
topics=['marcas/registro','software/protecao','direitos-autorais/catalogo','lgpd/criancas']
def tool(name):return base+'ferramentas/'+name+'/index.html'
def scope(page):return page.evaluate("JSON.parse(localStorage.getItem('bd:'+RightsWorkspace.storageKey)||'null')")
def assemble(page):page.locator('#case-form button[type=submit]').click()
def save(page):
    page.locator('#save-case').click()
    expect(page.locator('#toast')).to_contain_text('Dossiê salvo')
def asset(page,label,track,record):
    section=page.locator('#case-assets')
    if section.get_attribute('open') is None:section.locator('summary').click()
    section.locator('#add-case-asset').click()
    node=section.locator('[data-object]').last
    node.locator('[data-object-field=label]').fill(label)
    for k,v in {'track':track,'record':record,'owner':'own'}.items():
        node.locator(f'[data-object-field={k}]').select_option(v)
    return node.get_attribute('data-object')
def add_cost(p,code):
    p.locator('#cost-tariff').select_option(code)
    p.locator('#cost-catalog-add').click()
try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':360,'height':800},locale='pt-BR',service_workers='block')
    page=ctx.new_page()
    issues=[];outs=[]
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('request',lambda req:outs.append(req.url) if not req.url.startswith(base) else None)
    if os.getenv('PORTAL_SEARCH_ENTRY')=='1':
        page.goto(base+'busca/index.html#'+urlencode({'q':ask}))
        launch=page.locator('a[href*="leituras="]').first
        expect(launch).to_be_visible()
        launch.click()
        offered=page.locator('[data-reading]').evaluate_all('(buttons)=>buttons.map(b=>b.dataset.reading)')
        assert len(offered)>=3,offered
        chosen=offered[:2]
    else:
        page.goto(tool('casos')+'#'+urlencode({'leituras':','.join(topics+['fora/errado',topics[0]])}))
        expect(page.locator('#case-topic-intro')).to_contain_text('Algumas sugestões')
        expect(page.locator('[data-reading]')).to_have_count(4)
        chosen=topics[:2]
    assert urlparse(page.url).query=='' and 'Quero' not in page.url
    expect(page.locator('#case-topic-heading')).to_contain_text('pela busca')
    expect(page.locator('input[data-answer]:checked')).to_have_count(0)
    for k in chosen:
        b=page.locator(f'[data-reading="{k}"]')
        expect(b).to_have_attribute('aria-pressed','false')
        b.click();expect(b).to_have_attribute('aria-pressed','true')
    chosen_btn=page.locator(f'[data-reading="{chosen[1]}"]')
    chosen_btn.click();expect(chosen_btn).to_have_attribute('aria-pressed','false')
    assert scope(page) is None
    page.locator('#project-name').fill('Katakana — fictício')
    page.locator('#project-area').select_option('br')
    marca=asset(page,'Sinal inventado','brand','granted')
    patent=asset(page,'Pedido inventado','patent','pending')
    page.locator('details.case-group summary').get_by_text('Tecnologia e aparência').click()
    page.locator('[data-question=tech] [data-answer=yes]').check()
    assemble(page)
    expect(page.locator('#case-subjects').locator('..').locator('li')).to_have_count(1)
    save(page)
    first=scope(page)['dossiers'][0]
    assert first['answers']=={'tech':'yes'} and first['subjects']==[chosen[0]]
    test_guide=page.locator('#asset-'+patent+' [data-procedure-guide="exame-patente"]')
    test_guide.click()
    expect(page.locator('#orientacao-exame-patente summary')).to_be_focused()
    expect(page.locator('#orientacao-exame-patente')).to_contain_text('36 meses')
    expect(page.locator('#orientacao-exame-patente')).to_contain_text('Não calcula o último dia')
    expect(page.locator('#rev24-publication')).to_have_value('')
    assert scope(page)['dossiers'][0]==first
    page.locator('#sim-return').click()
    expect(page.locator('#asset-'+patent)).to_be_focused()
    page.locator('#asset-'+marca+' [data-asset-handoff][href*="/custos/"]').click()
    page.locator('#sim-show-services').click()
    add_cost(page,'374');add_cost(page,'375')
    expect(page.locator('#cost-total-paused')).to_be_visible()
    page.locator('#sim-attach').click()
    expect(page.locator('#sim-error')).to_contain_text('Não há resultado válido')
    page.locator('#cost-conflict-confirm').check()
    expect(page.locator('#cost-total-paused')).to_have_count(0)
    page.locator('#sim-attach').click()
    expect(page.locator('#sim-status')).to_contain_text('anexada')
    saved=scope(page)['dossiers'][0];old=saved['simulations'][0]
    assert old['asset']['id']==marca and '374/375' in old['caution'] and 'distintos' in old['caution']
    page.locator('#sim-open-saved').click()
    expect(page.locator('#asset-'+marca)).to_be_focused()
    with page.expect_download() as download:
        page.locator('#export-case').click()
    snapshot=download.value.path().read_bytes()
    page.locator('[data-reopen-simulation]').click()
    expect(page.locator('#cost-conflict-confirm')).not_to_be_checked()
    expect(page.locator('#cost-total-paused')).to_be_visible()
    page.locator('#cost-conflict-confirm').check()
    other=ctx.new_page()
    ref='#dossie='+saved['id']
    other.goto(tool('casos')+ref)
    other.locator(f'[data-object="{marca}"] [data-object-field=label]').fill('Sinal editado em outra aba')
    assemble(other);save(other)
    page.locator('#sim-attach').click()
    expect(page.locator('#sim-error')).to_contain_text('ativo mudou')
    other.locator(f'[data-remove-object="{marca}"]').click()
    assemble(other);save(other)
    page.locator('#sim-attach').click()
    expect(page.locator('#sim-error')).to_contain_text('ativo mudou')
    after=scope(page)['dossiers'][0]
    assert after['simulations']==[old] and after['objects'][0]['id']==patent
    other.goto(base+'espaco/index.html')
    other.locator('#import-file').set_input_files({'name':'snapshot-ficticio.json','mimeType':'application/json','buffer':snapshot})
    expect(other.locator('#toast')).to_contain_text('Integridade confirmada; registros locais mantidos')
    assert scope(other)['dossiers']==[after]
    assert not issues and not outs,(issues,outs)
    browser.close()
    print('PASS Chromium: seleção individual, fonte e guia, alternativa de tarifa sem soma automática, edição/remoção do ativo em outra aba e colisão de ID preservando registro local.')
finally:
    server.terminate();server.wait(5)

