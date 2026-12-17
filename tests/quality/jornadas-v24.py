"""Six fictitious journeys, checked in an offline Chromium context after PWA install."""
import json, os, subprocess, sys, tempfile, threading
from pathlib import Path
from urllib.parse import urlencode, urlparse
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from server import Handler, ThreadingHTTPServer

class Quiet(Handler):
    def log_message(self,*args):
        pass

def group(page,name):
    el=page.locator(f'[data-question="{name}"]')
    details=el.locator('xpath=ancestor::details[1]')
    if details.get_attribute('open') is None:
        details.locator('summary').click()
    return el

def answer(page,name,value):
    group(page,name).locator(f'input[data-answer="{value}"]').check()

def add_asset(page,label,track,owner='own',record='none',event='unknown'):
    outer=page.locator('#case-assets')
    if outer.get_attribute('open') is None:
        outer.locator('summary').click()
    outer.locator('#add-case-asset').click()
    node=outer.locator('[data-object]').last
    for name,value in [('track',track),('owner',owner),('record',record),('event',event)]:
        node.locator(f'[data-object-field="{name}"]').select_option(value)
    node.locator('[data-object-field=label]').fill(label)
    return node

def add_event(node,kind,date,origin='documented',proof='Ato fictício de teste'):
    timeline=node.locator('details[data-event-panel]')
    if timeline.get_attribute('open') is None:
        timeline.locator('summary').click()
    timeline.locator('[data-add-event]').click()
    entry=timeline.locator('[data-event-record]').last
    entry.locator('[data-event-field=type]').select_option(kind)
    entry.locator('[data-event-field=origin]').select_option(origin)
    entry.locator('[data-event-field=date]').fill(date)
    entry.locator('[data-event-field=proof]').fill(proof)
    return entry.get_attribute('data-event-record')

def scope(page):
    return page.evaluate('''() => JSON.parse(localStorage.getItem('bd:'+RightsWorkspace.storageKey))''')

def complete(page):
    page.locator('#case-form button[type=submit]').click()
    expect(page.locator('#case-result-heading')).to_be_focused()

def save(page):
    page.locator('#save-case').click()
    expect(page.locator('#toast')).to_contain_text('Dossiê salvo')

def install(browser,base,width=390):
    ctx=browser.new_context(viewport={'width':width,'height':844},locale='pt-BR',accept_downloads=True)
    page=ctx.new_page()
    page.goto(base)
    page.wait_for_function("() => navigator.serviceWorker.getRegistration().then(r=>Boolean(r?.active))",timeout=15000)
    page.reload()
    page.wait_for_function("() => !!navigator.serviceWorker.controller",timeout=12000)
    return ctx,page

JOURNEYS=[
  dict(name='Kana no Michi fictício',subject='direitos-autorais/catalogo',query='licença capa cópia offline',kind='Site editorial e educacional',
       flags={'code':'yes','name':'yes','works':'yes','links':'yes','media':'yes','embeds':'yes','local':'yes','accounts':'yes','method':'yes','tech':'no'},
       assets=[('Marca do site','brand','own','none','unknown'),('Código próprio','software','own','none','unknown'),('Capas copiadas','media','third','unknown','unknown'),('Cadastro de alunos','data','own','unknown','unknown')],
       has=('method-scope','copy-permission','embed-review','data-security','brand-file--','software-register--'),no=('patent-file','patent-before'),
       calc=('custos','389'),official=('software-register--','gov.br')),
  dict(name='Software encomendado fictício',subject='software/titularidade',query='titularidade código encomenda',kind='Software ou aplicativo',
       flags={'code':'yes','team':'yes','commissioned':'yes','deps':'yes','accounts':'yes','international':'yes'},
       assets=[('Código contratado','software','joint','none','unknown'),('Hospedagem no exterior','data','third','unknown','unknown')],
       has=('code-title','dependency-license','transfer-review'),no=('patent-file','consumer-notices'),calc=('custos','730'),official=('code-title','planalto.gov.br')),
  dict(name='Artesã fictícia',subject='direitos-autorais/uso',query='uso de obra por terceiros',kind='Produção artística',stage='Possível violação',
       flags={'name':'yes','works':'yes'},assets=[('Marca da artesã','brand','own','granted','infringement'),('Ilustrações originais','work','own','none','unknown')],
       has=('identify-use--','authorship','maintain-brand--'),no=('brand-opposition','brand-nullity'),
       events=[(0,'grant','2025-01-15','documented','Certificado fictício de marca'),(0,'use','2025-06-12','reported','Imagem fictícia de anúncio')],
       calc=('prazos','2035-01-15'),official=('identify-use--','planalto.gov.br')),
  dict(name='Invenção e desenho fictícios',subject='patentes/procedimento',query='depósito e anuidade de patente',kind='Produto ou invenção',
       flags={'tech':'yes','disclosure':'no','product':'yes'},assets=[('Pedido de patente','patent','own','pending','requirement'),('Peça ornamental','design','own','granted','unknown')],
       has=('meet-requirement--','maintain-design--','patent-before'),no=('patent-nullity','patent-file'),events=[(0,'filing','2025-03-04','documented','Protocolo fictício')],
       calc=('prazos','2045-03-04'),official=('meet-requirement--','inpi.gov.br')),
  dict(name='Loja com incidente fictício',subject='lgpd/seguranca',query='incidente de dados comunicação ANPD',kind='Comércio ou serviço',economic='Comercial',
       flags={'accounts':'yes','consumer':'yes'},assets=[('Cadastro da loja','data','own','unknown','unknown')],
       has=('consumer-notices','data-security','event-review--'),no=('brand-file','patent-file','data-petition'),
       events=[(0,'incident','2025-07-15','reported','Evento hipotético')],
       calc=('multas','250,00'),official=('event-review--','gov.br')),
  dict(name='Pesquisa acadêmica fictícia',subject='lgpd/alcance',query='pesquisa acadêmica dados pessoais',kind='Projeto acadêmico',
       flags={'accounts':'yes','academic':'yes','sensitive':'yes','works':'yes','team':'yes'},assets=[('Dados do estudo','data','unknown','unknown','unknown'),('Material da equipe','work','unknown','unknown','unknown')],
       has=('academic-review','sensitive-basis','authorship'),no=('work-register','software-register','patent-file'),calc=None,official=('academic-review','planalto.gov.br'))
]

def visit(page,base,j):
    page.goto(base+'busca/index.html#'+urlencode({'q':j['query']}))
    expect(page.locator('#results-info')).to_be_visible()
    expect(page.locator('#results-info')).not_to_contain_text('Carregando')
    expect(page.locator('#search-results article').first).to_be_visible()
    target=base+'temas/'+j['subject']+'/index.html'
    candidates=page.locator('#search-results article h2 a')
    matching=candidates.and_(page.locator(f'a[href="{target}"]')).first
    expect(matching).to_be_visible()
    rank=candidates.evaluate_all('(links,target)=>links.findIndex(link=>link.href===target)+1',target)
    assert 1<=rank<=10,(j['name'],rank)
    matching.click()
    expect(page.locator('h1')).to_be_visible()
    study=page.locator('a[href*="assunto="]').first
    expect(study).to_be_visible()
    study.click()
    expect(page.locator('#case-topic-intro')).to_contain_text('Leitura escolhida')
    page.locator('#case-topic-add').click()
    page.locator('#project-name').fill(j['name'])
    page.locator('#project-kind').select_option(j['kind'])
    if j.get('stage'):page.locator('#project-stage').select_option(j['stage'])
    if j.get('economic'):page.locator('#project-economic').select_option(j['economic'])
    page.locator('#project-area').select_option('br')
    for name,value in j['flags'].items():answer(page,name,value)
    assets=[add_asset(page,*x).get_attribute('data-object') for x in j['assets']]
    first=assets[0]
    eids=[]
    for i,kind,when,origin,proof in j.get('events',[]):
        part=page.locator(f'[data-object="{assets[i]}"]')
        eid=add_event(part,kind,when,origin,proof)
        eids.append(eid)
    complete(page)
    for prefix in j['has']:expect(page.locator(f'[data-task^="{prefix}"]').first).to_be_visible()
    for prefix in j['no']:expect(page.locator(f'[data-task^="{prefix}"]')).to_have_count(0)
    task,site=j['official']
    loc=page.locator(f'article[id^="task-{task}"]').first
    official=loc.locator(f'a[href*="{site}"]').first
    expect(official).to_be_attached()
    official_host=urlparse(official.get_attribute('href')).hostname
    assert official_host and (official_host==site or official_host.endswith('.'+site)),(j['name'],official_host)
    page.locator('[data-task="inventory"]').check()
    if j['calc']:
        link=page.locator(f'[data-asset-handoff="{first}"][href*="ferramentas/{j["calc"][0]}/"]')
        expect(link).to_be_hidden()
    save(page)
    record=next(d for d in scope(page)['dossiers'] if d['name']==j['name'])
    assert record['subjects']==[j['subject']]
    data_id=record['id']
    if not j['calc']:
        return data_id,record,rank
    tool,arg=j['calc']
    link.click()
    expect(page.locator('#sim-case')).to_have_value(data_id)
    expect(page.locator('#sim-object')).to_have_value(first)
    assert not urlparse(page.url).query and j['name'] not in page.url
    if tool=='custos':
        page.locator('#sim-show-services').click()
        page.locator('#cost-tariff').select_option(arg)
        page.locator('#cost-catalog-add').click()
        expect(page.locator('#cost-out tbody tr')).to_have_count(1)
    elif tool=='prazos':
        expect(page.locator('#date-input')).to_have_value('')
        if j['name'].startswith('Invenção'):
            expect(page.locator('#date-type')).to_have_value('')
            page.locator('#date-type').select_option('pat')
        page.locator('#sim-event').select_option(eids[0])
        page.locator('#sim-use-event').click()
        expect(page.locator('#date-marker')).to_have_value('exercise')
        expect(page.locator('#date-out')).to_contain_text('-'.join(reversed(arg.split('-'))).replace('-','/'))
    elif tool=='multas':
        expect(page.locator('#amount')).to_have_value('')
        page.locator('#amount').fill('12500,00')
        expect(page.locator('#fine-out')).to_contain_text(arg)
        expect(page.locator('#fine-out')).to_contain_text('Não é o valor')
    assert not next(d for d in scope(page)['dossiers'] if d['id']==data_id).get('simulations')
    if j['name'].startswith('Kana'):
        page.locator('#sim-return').click()
        expect(page.locator('#asset-'+first)).to_be_focused()
        assert not next(d for d in scope(page)['dossiers'] if d['id']==data_id).get('simulations')
        page.locator(f'[data-asset-handoff="{first}"][href*="ferramentas/custos/"]').click()
        page.locator('#sim-show-services').click()
        page.locator('#cost-tariff').select_option(arg)
        page.locator('#cost-catalog-add').click()
    page.locator('#sim-attach').click()
    expect(page.locator('#sim-status')).to_contain_text('anexada')
    page.locator('#sim-open-saved').click()
    expect(page.locator('#asset-'+first)).to_be_focused()
    latest=next(d for d in scope(page)['dossiers'] if d['id']==data_id)
    assert latest['simulations'][0]['asset']['id']==first
    if j['name'].startswith('Kana'):
        page.locator('[data-reopen-simulation]').click()
        page.locator('#cost-name').fill('Taxa avulsa hipotética')
        page.locator('#cost-value').fill('0,01')
        page.locator('#cost-date').fill('2026-12-12')
        page.locator('#cost-form button[type=submit]').click()
        page.locator('#sim-attach').click()
        page.locator('#sim-open-saved').click()
        page.locator('summary').get_by_text('Comparar cenários guardados').click()
        page.locator('#sim-compare-a').select_option('0')
        page.locator('#sim-compare-b').select_option('1')
        expect(page.locator('#sim-comparison')).to_contain_text('0,01')
        latest=next(d for d in scope(page)['dossiers'] if d['id']==data_id)
        assert latest['simulations'][1]['supersedes']==latest['simulations'][0]['id']
    return data_id,latest,rank

def suite(base,browser,tmp):
    ctx,page=install(browser,base)
    errors,outs=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:outs.append(r.url) if not r.url.startswith(base) else None)
    ctx.set_offline(True)
    exported={}
    for i,j in enumerate(JOURNEYS):
        ident,latest,rank=visit(page,base,j)
        with page.expect_download() as download:page.locator('#export-case').click()
        dest=tmp/f'{i+1:02}.json'
        download.value.save_as(dest)
        archive=json.loads(dest.read_text())
        assert archive['integrity']['algorithm']=='SHA-256' and archive['schemaVersion']==4
        assert all(x.get('references') for x in archive.get('simulations',[]))
        exported[ident]=(dest,latest)
        print(f'PASS offline produto: {j["name"]} (leitura clicada na posição {rank} da busca)',flush=True)
    assert not errors,errors
    assert not outs,outs
    ctx.set_offline(False)
    ctx.close()
    restore,q=install(browser,base,320)
    restore.set_offline(True)
    q.goto(base+'espaco/index.html')
    original=next(iter(exported.values()))[0]
    bad=json.loads(original.read_text());bad['name']='Mudança não validada'
    corrupted=tmp/'adulterado.json';corrupted.write_text(json.dumps(bad))
    q.locator('#import-file').set_input_files(corrupted)
    expect(q.locator('#space-alert')).to_contain_text('Integridade do arquivo não confirmada')
    for ident,(path,d) in exported.items():
        q.locator('#import-file').set_input_files(path)
        expect(q.get_by_text(d['name'],exact=True)).to_be_visible()
    q.locator('[data-resume]').first.click()
    expect(q.locator('#case-result-heading')).to_be_visible()
    assert q.evaluate('document.documentElement.scrollWidth===innerWidth')
    loaded={d['id']:d for d in scope(q)['dossiers']}
    for ident,(_,d) in exported.items():
        assert loaded[ident]==d
    print('PASS restauração offline em outro contexto: 6 dossiês íntegros; arquivo adulterado rejeitado, 320 px.',flush=True)
    q.goto(base+'ferramentas/multas/index.html')
    old=scope(q)
    d=next(iter(loaded))
    q.locator('#amount').fill('5000')
    q.locator('#sim-case').select_option(d)
    # Fill only this new private test origin's localStorage until the browser refuses a real write.
    storage=q.evaluate("""() => {
       let low=0,high=12000000,failed=false;
       while(low<high){
          const n=Math.floor((low+high+1)/2);
          try { localStorage.setItem('qa-quota-only','x'.repeat(n));low=n; }
          catch(e) { if(e.name!=='QuotaExceededError')throw e;failed=true;high=n-1; }
       }
       localStorage.setItem('qa-quota-only','x'.repeat(low));return {low,failed};
    }""")
    assert storage['failed'] and storage['low']>0
    try:
        q.locator('#sim-attach').click()
        expect(q.locator('#sim-error')).to_contain_text('Nenhuma alteração foi confirmada')
        assert scope(q)==old
    finally:
        q.evaluate("() => localStorage.removeItem('qa-quota-only')")
    print('PASS quota real Chromium: operação recusada; seis dossiês e memórias ficaram intactos.',flush=True)
    restore.close()

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, ThreadingHTTPServer(('127.0.0.1',0),Quiet) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
                suite(f'http://127.0.0.1:{http.server_port}/',browser,Path(tmp))
                browser.close()
        finally:
            http.shutdown()
