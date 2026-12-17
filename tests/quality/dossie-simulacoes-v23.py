"""Browser acceptance for assets, notes in simulators, saved revisions, print and migration."""
import json, os, re, subprocess, sys, threading
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from server import Handler, ThreadingHTTPServer

class Quiet(Handler):
    def log_message(self,*args):
        pass

def suite(base, ctx):
    page=ctx.new_page()
    requests=[]
    errors=[]
    page.on('request',lambda r:requests.append(r.url))
    page.on('pageerror',lambda err:errors.append(str(err)))
    p=page.locator
    route=lambda kind: base+f'ferramentas/{kind}/index.html'
    page.goto(route('casos'))
    p('#load-kana').click()
    p('#case-assets summary').click()
    for kind,label in [('brand','Marca fictícia'),('software','Código próprio')]:
        p('#add-case-asset').click()
        box=p('[data-object]').last
        box.locator('[data-object-field=label]').fill(label)
        box.locator('[data-object-field=track]').select_option(kind)
        box.locator('[data-object-field=owner]').select_option('own')
        box.locator('[data-object-field=record]').select_option('none')
    run=lambda: p('#case-form button[type=submit]').click()
    save=lambda: p('#save-case').click()
    run()
    expect(p('#case-out')).to_contain_text('Marca fictícia')
    expect(p('#case-out')).to_contain_text('Código próprio')
    expect(p('[data-task^="brand-file--"]')).to_have_count(1)
    expect(p('[data-task^="software-register--"]')).to_have_count(1)
    expect(p('[data-task^="patent-file"]')).to_have_count(0)
    p('[data-task="inventory"]').check()
    save()
    expect(p('#toast')).to_contain_text('Dossiê salvo')
    state=lambda: page.evaluate("""JSON.parse(localStorage.getItem('bd:'+RightsWorkspace.storageKey))""")
    ident=state()['dossiers'][0]['id']
    old_case=ctx.new_page()
    old_case.goto(route('casos')+'#dossie='+ident)
    expect(old_case.locator('#case-result-heading')).to_be_visible()
    page.goto(route('multas'))
    p('#amount').fill('1250,50')
    p('#sim-attach').click()
    expect(p('#sim-error')).to_contain_text('Escolha um dossiê')
    assert not state()['dossiers'][0].get('simulations')
    p('#sim-case').select_option(ident)
    p('#sim-attach').click()
    expect(p('#sim-status')).to_contain_text('anexada')
    old_case.locator('#save-case').click()
    expect(old_case.locator('#case-save-alert')).to_contain_text('mudou em outra aba')
    old_case.close()
    p('#sim-open-saved').click()
    expect(p('#case-result-heading')).to_be_visible()
    first=p('#case-simulations').locator('..').locator('[data-reopen-simulation]').first
    expect(first).to_be_visible()
    first.click()
    expect(p('#amount')).to_have_value('1250,50')
    assert not urlparse(page.url).query and '1250' not in page.url and 'simulacao=' in page.url
    p('#amount').fill('5000')
    p('#sim-case').select_option(ident)
    p('#sim-attach').click()
    expect(p('#sim-status')).to_contain_text('continua no histórico')
    p('#sim-open-saved').click()
    expect(p('#case-result-heading')).to_be_visible()
    last=state()['dossiers'][0]['simulations'][-1]
    assert last['supersedes']==state()['dossiers'][0]['simulations'][0]['id']
    assert last['result'].replace('\xa0',' ')=='R$ 100,00'
    expect(p('#case-out')).to_contain_text('25,01')

    page.goto(route('prazos'))
    p('#date-type').select_option('marca')
    p('#date-input').fill('2025-12-31')
    p('#date-marker').select_option('documented')
    p('#sim-case').select_option(ident)
    p('#sim-attach').click()
    expect(p('#sim-status')).to_contain_text('anexada')
    assert state()['dossiers'][0]['simulations'][-1]['inputs']['marker']=='documented'

    page.goto(route('custos'))
    p('#cost-table-summary').click()
    p('#cost-tariff').select_option('730')
    p('#cost-catalog-add').click()
    p('#cost-name').fill('Manual fictício')
    p('#cost-value').fill('0,01')
    p('#cost-date').fill('2026-12-12')
    p('#cost-form button[type=submit]').click()
    expect(p('#cost-out .big')).to_contain_text('210,01')
    p('#sim-case').select_option(ident)
    p('#sim-attach').click()
    expect(p('#sim-status')).to_contain_text('anexada')
    if p('#cost-tariff option[value="389"]').count():
        p('#cost-tariff').select_option('389')
        p('#cost-rate').select_option('discount')
        p('#cost-catalog-add').click()
        expect(p('#cost-notice')).to_contain_text('Confirme')
        expect(p('#cost-out .big')).to_contain_text('210,01')
        p('#cost-discount-confirm').check()
        p('#cost-catalog-add').click()
        expect(p('#cost-out .big')).to_contain_text('650,01')
        expect(p('#cost-out')).to_contain_text('desconto informado')
        p('#cost-tariff').select_option('389')
        p('#cost-rate').select_option('exemption')
        p('#cost-discount-confirm').check()
        p('#cost-catalog-add').click()
        expect(p('#cost-out .big')).to_contain_text('650,01')
        expect(p('#cost-out')).to_contain_text('isenção informada')
    p('#sim-open-saved').click()
    expect(p('[data-reopen-simulation]')).to_have_count(4)
    expect(p('[data-task="inventory"]')).to_be_checked()
    with page.expect_download() as transfer:
        p('#export-case').click()
    dump=transfer.value.path()
    record=json.loads(dump.read_text())
    assert record['schemaVersion']==3 and len(record['objects'])==2 and len(record['simulations'])==4
    assert record['simulations'][0]['inputs']['amount']=='1250,50'
    assert all(r['references'] and r['formula'] and r['authority'] and r['created'] for r in record['simulations'])
    with page.expect_download() as transfer:
        p('#md-case').click()
    md=transfer.value.path().read_text()
    assert '## Simulações anexadas' in md and '210,01' in md
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    page.emulate_media(media='print')
    expect(p('[data-sim-details]').first).to_have_attribute('open','')
    pdf=page.pdf()
    assert pdf.startswith(b'%PDF')
    page.emulate_media(media='screen')
    page.evaluate("dispatchEvent(new Event('afterprint'))")
    assert p('[data-sim-details]').first.get_attribute('open') is None
    browser=ctx.browser
    with browser.new_context(viewport={'width':320,'height':840},accept_downloads=True,service_workers='block') as fresh:
        q=fresh.new_page()
        q.goto(base+'espaco/index.html')
        q.locator('#import-file').set_input_files(dump)
        q.get_by_role('button',name='Continuar',exact=True).click()
        expect(q.locator('[data-reopen-simulation]')).to_have_count(4)
        assert q.evaluate('document.documentElement.scrollWidth===innerWidth')
    page.once('dialog',lambda d:d.accept())
    p('[data-remove-simulation]').first.click()
    expect(p('#case-save-alert')).to_contain_text('Salve')
    assert len(state()['dossiers'][0]['simulations'])==4
    save()
    assert len(state()['dossiers'][0]['simulations'])==3
    assert not errors,errors
    assert all(url.startswith(base) for url in requests), requests
    print('PASS: Kana fictício, ativos separados; três simuladores, associação explícita, revisão histórica, exportação, reimportação, impressão, remoção e sem rede externa.')
    page.close()

def offline_suite(base,browser):
    with browser.new_context(viewport={'width':390,'height':844},locale='pt-BR') as ctx:
        page=ctx.new_page()
        page.goto(base)
        page.wait_for_function("() => navigator.serviceWorker.getRegistration().then(r=>Boolean(r?.active))",timeout=15000)
        page.reload()
        page.wait_for_function("() => Boolean(navigator.serviceWorker.controller)",timeout=10000)
        ctx.set_offline(True)
        page.goto(base+'ferramentas/casos/index.html')
        page.locator('#load-kana').click()
        page.locator('#case-form button[type=submit]').click()
        page.locator('#save-case').click()
        expect(page.locator('#toast')).to_contain_text('Dossiê salvo')
        did=page.evaluate("JSON.parse(localStorage.getItem('bd:'+RightsWorkspace.storageKey)).dossiers[0].id")
        page.goto(base+'ferramentas/custos/index.html')
        page.locator('#cost-table-summary').click()
        page.locator('#cost-tariff').select_option('730')
        page.locator('#cost-catalog-add').click()
        page.locator('#sim-case').select_option(did)
        page.locator('#sim-attach').click()
        expect(page.locator('#sim-status')).to_contain_text('anexada')
        page.locator('#sim-open-saved').click()
        expect(page.locator('#case-out')).to_contain_text('210,00')
        ctx.set_offline(False)
        print('PASS: PWA com rede bloqueada, rota direta não visitada, regra de cálculo e associação gravadas offline.')

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                args=['--no-sandbox','--disable-dev-shm-usage']
                browser=p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=args)
                with browser.new_context(viewport={'width':390,'height':844},accept_downloads=True,service_workers='block',locale='pt-BR') as ctx:
                    suite(f'http://127.0.0.1:{http.server_port}/',ctx)
                offline_suite(f'http://127.0.0.1:{http.server_port}/',browser)
                browser.close()
        finally:
            http.shutdown()
