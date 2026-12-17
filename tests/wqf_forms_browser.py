"""F14: eight tool routes in a real browser, with fictional input only."""
import json
import os
import re
import sys
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server import Handler, ThreadingHTTPServer

server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
checks, errors, requests = [], [], []

def check(case):
    checks.append(case)
    print('PASS', case, flush=True)

def main(browser):
    ctx = browser.new_context(viewport={'width': 390, 'height': 850}, locale='pt-BR', reduced_motion='reduce')
    page = ctx.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    def loc(selector):
        return page.locator(selector)
    def tool(name, first):
        assert page.goto(base + f'ferramentas/{name}/index.html', wait_until='domcontentloaded').ok
        expect(loc(first)).to_be_visible()
    def set_value(selector, value):
        loc(selector).fill(value)
    def press_submit(selector):
        loc(selector).press('Enter')
    def fine_amount(value, expected):
        set_value('#amount', value)
        expect(loc('#fine-out .big')).to_contain_text(expected)
    def capture(name):
        screenshots = os.environ.get('PORTAL_FORM_SCREENSHOTS')
        if screenshots:
            Path(screenshots).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(Path(screenshots)/f'{name}.png'), full_page=True)

    tool('multas', '#fine-type')
    fine_amount('100,25', '2,01')
    expect(loc('#fine-out')).to_contain_text('aproximação em centavos')
    expect(loc('#fine-out a[href$="#art52"]').first).to_be_visible()
    fine_amount('2499999999,49', '49.999.999,99')
    fine_amount('2500000000', '50.000.000,00')
    fine_amount('6000000000', '50.000.000,00')
    check('M01 LGPD: centavos, abaixo/no/acima do teto e link oficial')
    set_value('#amount', '0')
    expect(loc('#fine-out')).to_contain_text('outra base de cálculo')
    expect(loc('#fine-out .big')).to_have_count(0)
    for value, text in [('', 'Informe o valor'), ('-5', 'duas casas'), ('1.000,20', 'sem pontos'), ('4e6', 'duas casas'), ('1,999', 'duas casas'), ('1000000000000,01', 'entre')]:
        set_value('#amount', value)
        expect(loc('#amount')).to_have_attribute('aria-invalid', 'true')
        expect(loc('#amount-error')).to_contain_text(text)
        expect(loc('#fine-out .big')).to_have_count(0)
    capture('multas-validacao-mobile')
    fine_amount('100.25', '2,01')
    expect(loc('#amount')).not_to_have_attribute('aria-invalid', 'true')
    check('M02 LGPD: zero não presume isenção; vazios, negativos, milhares, expoente, precisão, máximo e recuperação')
    loc('#fine-type').select_option('copyright')
    fine_amount('30,01', '90.030,00')
    expect(loc('#fine-out')).to_contain_text('apreendidos')
    loc('#fine-type').select_option('lgpd')
    expect(loc('#amount')).to_have_value('100.25')
    loc('#fine-type').select_option('copyright')
    expect(loc('#amount')).to_have_value('30,01')
    check('M03 LDA: 3.000 exemplares e campos preservados ao alternar hipóteses')
    loc('#fine-type').select_option('software')
    expect(loc('#fine-out')).to_contain_text('6 meses a 2 anos')
    loc('#software-type').select_option('trade')
    expect(loc('#fine-out')).to_contain_text('1 a 4 anos')
    expect(loc('#fine-out')).to_contain_text('Reclusão e multa')
    loc('#fine-type').select_option('penal')
    expect(loc('#fine-out')).to_contain_text('3 meses a 1 ano')
    loc('#fine-type').select_option('lucros')
    expect(loc('#fine-out')).to_contain_text('Critérios do art. 210')
    expect(loc('#fine-out .big')).to_have_count(0)
    check('M04 consultas de faixa penal e de lucros cessantes sem falsa indenização')
    loc('#fine-type').select_option('days')
    for invalid_days in ['','9','361','23.5','1e2']:
        set_value('#days', invalid_days)
        expect(loc('#days-error')).to_contain_text('inteiro de 10 a 360')
        expect(loc('#fine-out .big')).to_have_count(0)
    set_value('#days', '10')
    fine_amount('10,01', '100,10')
    set_value('#days', '360')
    expect(loc('#fine-out .big')).to_contain_text('3.603,60')
    set_value('#amount', '0')
    expect(loc('#amount')).to_have_attribute('aria-invalid','true')
    set_value('#days', '359')
    fine_amount('999999999999,99', '358.999.999.999.996,41')
    expect(loc('#fine-out')).to_contain_text('não aplica os limites legais')
    check('M05 dias-multa: limites, inteiros, zero inválido, centavos exatos no produto elevado')

    tool('prazos','#date-type')
    for mode, expected in [('pat','15/06/2040'),('mu','15/06/2035'),('marca','15/06/2030'),('design','15/06/2030'),('soft','01/01/2071'),('autor','01/01/2091'),('foto','01/01/2091')]:
        loc('#date-type').select_option(mode)
        set_value('#date-input','2020-06-15')
        expect(loc('#date-out .big')).to_have_text(expected)
    set_value('#date-input','')
    expect(loc('#date-error')).to_have_text('Informe uma data de referência.')
    expect(loc('#date-out .big')).to_have_count(0)
    set_value('#date-input','9999-12-31')
    expect(loc('#date-error')).to_contain_text('31/12/9928')
    set_value('#date-input','9928-12-31')
    expect(loc('#date-out .big')).to_have_text('01/01/9999')
    loc('#date-type').select_option('marca')
    set_value('#date-input','2024-02-29')
    expect(loc('#date-out .big')).to_have_count(0)
    expect(loc('#date-out')).to_contain_text('Não há 29 de fevereiro')
    loc('#date-type').select_option('pat')
    set_value('#date-input','2024-02-29')
    expect(loc('#date-out .big')).to_have_text('29/02/2044')
    check('P01 prazos: sete modalidades, marco em janeiro, vazio, ano limite, 29/02 e recuperação')

    tool('custos','#cost-form')
    press_submit('#cost-name')
    expect(loc('#cost-name')).to_be_focused()
    expect(loc('#cost-form [aria-invalid=true]')).to_have_count(3)
    expect(loc('#cost-error')).to_contain_text('foram mantidos')
    set_value('#cost-name','Serviço fictício 100')
    set_value('#cost-date','2026-12-01')
    for invalid in ['-1','1000000000,01','1,001']:
        set_value('#cost-value',invalid)
        press_submit('#cost-value')
        expect(loc('#cost-value')).to_be_focused()
        expect(loc('#cost-value')).to_have_attribute('aria-invalid','true')
        expect(loc('#cost-name')).to_have_value('Serviço fictício 100')
        expect(loc('#cost-date')).to_have_value('2026-12-01')
    set_value('#cost-value','0,10')
    press_submit('#cost-value')
    expect(loc('#cost-out tbody tr')).to_have_count(1)
    expect(loc('#cost-name')).to_be_focused()
    loc('#cost-form button[type=submit]').dblclick()
    expect(loc('#cost-out tbody tr')).to_have_count(1)
    set_value('#cost-name','Serviço fictício 101')
    set_value('#cost-date','2026-12-02')
    set_value('#cost-value','0.20')
    press_submit('#cost-value')
    expect(loc('#cost-out .big')).to_contain_text('0,30')
    expect(loc('#cost-notice')).to_contain_text('Serviço adicionado')
    page.get_by_role('button',name='Remover: Serviço fictício 100').click()
    expect(page.get_by_role('button',name='Remover: Serviço fictício 101')).to_be_focused()
    expect(loc('#cost-out .big')).to_contain_text('0,20')
    expect(loc('#cost-out time')).to_have_text('02/12/2026')
    check('C01 custos: campos, limites, recuperação por teclado, duplo clique, decimal e remover')
    page.evaluate("""()=>{
      const form=document.querySelector('#cost-form');
      for(let i=1;i<=300;i++){
       form.querySelector('#cost-name').value='Limite '+i;form.querySelector('#cost-value').value='0';
       form.querySelector('#cost-date').value='2026-12-01';form.requestSubmit();
      }
    }""")
    expect(loc('#cost-out tbody tr')).to_have_count(300)
    expect(loc('#cost-error')).to_contain_text('300 serviços')
    expect(loc('#cost-name')).to_have_value('Limite 300')
    expect(loc('#cost-out .big')).to_contain_text('0,20')
    check('C02 custos: rejeita 301ª linha sem apagar valores do formulário')

    tool('comparar','.table-wrap')
    expect(page.get_by_role('table',name='Modalidades de proteção').locator('tbody tr')).to_have_count(6)
    assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
    expect(loc('.table-wrap a[href]')).to_have_count(6)
    loc('.table-wrap a[href$="patentes/vigencia/index.html"]').click()
    expect(page).to_have_url(re.compile('/temas/patentes/vigencia/'))
    page.go_back()
    expect(page.get_by_role('table',name='Modalidades de proteção')).to_be_visible()
    check('CP01 comparador: seis modalidades, links funcionais, voltar e reflow 390 px')

    tool('violacao','#incident')
    for value,expected in [('0','código próprio'),('1','trecho, tradução ou imagem'),('2','usando o sinal'),('3','reivindicações'),('4','petição de titular')]:
        loc('#incident').select_option(value)
        expect(loc('#incident-out')).to_contain_text(expected)
        expect(loc('#incident-out a[href]').first).to_be_visible()
        expect(loc('#incident-status')).to_contain_text(loc('#incident option:checked').inner_text())
    check('V01 triagem: cinco cenários retornam passos distintos e links')

    tool('casos','#case-form')
    loc('#suggest').press('Enter')
    expect(loc('#project-desc')).to_be_focused()
    expect(loc('#case-suggest-status')).to_contain_text('Escreva uma descrição')
    loc('#load-kana').click()
    loc('#suggest').click()
    expect(loc('#suggestions')).to_contain_text('Sugestões da busca local')
    button=loc('#suggestions button').first
    feature=loc('input[data-answer=yes][value="'+button.get_attribute('data-suggest')+'"]')
    old=feature.is_checked()
    button.press('Enter')
    assert feature.is_checked() is not old
    expect(button).to_have_attribute('aria-pressed',str(not old).lower())
    button.press('Enter')
    assert feature.is_checked() is old
    loc('#case-form button[type=submit]').click()
    expect(loc('#case-out')).to_contain_text('O link comum aponta')
    expect(loc('#case-result-heading')).to_be_focused()
    loc('input[value="media"]').check()
    set_value('#project-desc','Exercício alterado')
    expect(loc('#suggestions button')).to_have_count(0)
    loc('#case-form button[type=submit]').click()
    expect(loc('#case-out')).to_contain_text('Antes de publicar um arquivo copiado')
    loc('[data-step="1"]').check()
    loc('#save-case').click()
    with page.expect_download() as dossier:
        loc('#export-case').click()
    exported=json.loads(dossier.value.path().read_text())
    assert exported['completed']==[1] and 'media' in exported['features']
    page.goto(base+'espaco/index.html')
    page.get_by_role('button',name='Continuar',exact=True).click()
    expect(loc('[data-step="1"]')).to_be_checked()
    check('D01 casos: sugestão, seleção via teclado, descarte do resultado velho, persistência e exportação JSON')

    tool('acervo','#asset-form')
    set_value('#asset-title','  ')
    loc('#asset-save').click()
    expect(loc('#asset-title')).to_be_focused()
    expect(loc('#asset-error')).to_contain_text('nome do material')
    set_value('#asset-title','Material fictício A')
    set_value('#asset-source','https://arquivo.example/origem')
    loc('#asset-save').click()
    expect(loc('#asset-list h3')).to_contain_text('Material fictício A')
    page.get_by_role('button',name='Editar: Material fictício A').click()
    set_value('#asset-title','Material fictício editado')
    bad=dict(name='invalido.json',mimeType='application/json',buffer=b'not json')
    loc('#asset-file').set_input_files(bad)
    expect(loc('#asset-import-error')).to_contain_text('JSON válido')
    expect(loc('#asset-title')).to_have_value('Material fictício editado')
    assert loc('#asset-list h3').count()==1
    incoming=dict(id='wqf-fixture-01',title='Material fictício B',mode='copy',source='',basis='',evidence='')
    fixture=json.dumps(dict(format='biblioteca-acervo',version=1,records=[incoming])).encode()
    page.get_by_role('button',name='Importar inventário').focus()
    loc('#asset-file').set_input_files(dict(name='bom.json',mimeType='application/json',buffer=fixture))
    expect(loc('#asset-list h3')).to_have_count(2)
    expect(loc('#asset-title')).to_have_value('Material fictício editado')
    loc('#asset-save').click()
    expect(loc('#asset-list h3').first).to_contain_text('Material fictício editado')
    assert loc('#asset-list h3').count()==2
    with page.expect_download() as inventory:
        loc('#asset-export').click()
    assert len(json.loads(inventory.value.path().read_text())['records'])==2
    page.once('dialog',lambda dialog:dialog.dismiss())
    page.get_by_role('button',name='Excluir: Material fictício B').click()
    expect(loc('#asset-list h3')).to_have_count(2)
    page.once('dialog',lambda dialog:dialog.accept())
    page.get_by_role('button',name='Excluir: Material fictício B').click()
    expect(loc('#asset-list h3')).to_have_count(1)
    loc('#asset-title').fill('Teste de endereço')
    loc('#asset-source').fill('ftp://arquivo.example/origem')
    loc('#asset-save').click()
    expect(loc('#asset-source')).to_have_attribute('aria-invalid','true')
    expect(loc('#asset-error')).to_contain_text('HTTP ou HTTPS')
    check('A01 inventário: validação, importação ruim/boa sem apagar edição, exportação e exclusão confirmada')

    tool('mapa-dados','#flow-form')
    set_value('#flow-title','   ')
    set_value('#flow-purpose','Finalidade fictícia')
    loc('#flow-form [type=submit]').click()
    expect(loc('#flow-error')).to_contain_text('Informe a atividade')
    expect(loc('#flow-title')).to_be_focused()
    set_value('#flow-title','Operação fictícia A')
    loc('#flow-form [type=submit]').click()
    set_value('#flow-title','Operação fictícia B')
    set_value('#flow-purpose','Outra finalidade fictícia')
    loc('#flow-form [type=submit]').click()
    expect(loc('#flow-list h3')).to_have_count(2)
    page.get_by_role('button',name='Editar: Operação fictícia A').click()
    set_value('#flow-purpose','Finalidade modificada')
    page.once('dialog',lambda dialog:dialog.accept())
    page.get_by_role('button',name='Excluir: Operação fictícia B').click()
    expect(loc('#flow-purpose')).to_have_value('Finalidade modificada')
    loc('#flow-form [type=submit]').click()
    expect(loc('#flow-list')).to_contain_text('Finalidade modificada')
    expect(loc('#flow-list h3')).to_have_count(1)
    check('T01 mapa: campos obrigatórios, recuperação, manutenção de edição e persistência')

    page.wait_for_function('navigator.serviceWorker.controller', timeout=30000)
    ctx.set_offline(True)
    tool('multas','#fine-type')
    fine_amount('300,01','6,00')
    tool('acervo','#asset-form')
    expect(loc('#asset-list')).to_contain_text('Material fictício editado')
    tool('mapa-dados','#flow-form')
    expect(loc('#flow-list')).to_contain_text('Finalidade modificada')
    assert all(urlsplit(req).netloc in (urlsplit(base).netloc,'') for req in requests),requests
    assert not errors,errors
    check('O01 cálculo e acervos funcionam offline; sem exceções JS ou requisições a terceiros')
    ctx.close()

try:
    with sync_playwright() as pw:
        executable=os.environ.get('PORTAL_CHROMIUM')
        browser=pw.chromium.launch(executable_path=executable,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        print('Chromium',browser.version, '| 390 × 850 CSS px | pt-BR | localhost', flush=True)
        main(browser)
        browser.close()
    print(f'{len(checks)} grupos de casos passaram.',flush=True)
finally:
    server.shutdown();server.server_close()
