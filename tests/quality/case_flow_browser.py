"""Playwright checks for the adaptive workflow and cross-tab preservation."""
import json, os, shutil, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from server import Handler, ThreadingHTTPServer

def suite(page, base, ctx):
    page.goto(base+'ferramentas/casos/index.html')
    loc=page.locator
    expect(loc('#case-form')).to_be_visible()
    expect(loc('#case-out')).to_have_text('')
    def group(key):
        q=loc(f'[data-question="{key}"]')
        d=q.locator('xpath=ancestor::details[1]')
        if d.get_attribute('open') is None:
            d.locator('summary').click()
        return q
    def set_answer(key,value):
        group(key).locator(f'input[data-answer="{value}"]').check()
    def run():
        loc('#case-form button[type=submit]').click()
        expect(loc('#case-result-heading')).to_be_focused()
    def has(key):
        expect(loc(f'[data-task="{key}"]')).to_have_count(1)
    def none(key):
        expect(loc(f'[data-task="{key}"]')).to_have_count(0)
    loc('#load-kana').click()
    run()
    has('method-scope');has('plain-links');has('map-data');none('copy-permission');none('embed-review')
    loc('[data-task="inventory"]').check()
    set_answer('media','yes')
    expect(loc('#case-stale')).to_contain_text('perfil mudou')
    expect(loc('#save-case')).to_be_disabled()
    expect(group('permission')).to_be_visible()
    run()
    expect(loc('[data-task="inventory"]')).to_be_checked()
    has('copy-permission');none('embed-review')
    expect(loc('#task-copy-permission a[href="#task-inventory"]')).to_be_visible()
    loc('[data-task="copy-permission"]').check()
    set_answer('media','no');set_answer('embeds','yes')
    expect(loc('[data-question="permission"]')).to_be_hidden()
    run()
    expect(loc('[data-task="inventory"]')).to_be_checked()
    has('embed-review');none('copy-permission')
    loc('#case-out summary:has-text("Histórico")').click()
    expect(loc('#case-out')).to_contain_text('fora do perfil atual (marcada antes)')
    loc('#save-case').click()
    with page.expect_download() as download:
        loc('#export-case').click()
    downloaded=download.value.path()
    record=json.loads(downloaded.read_text())
    assert record['format']=='lei-direta-dossie' and record['schemaVersion']==2
    assert record['answers']['media']=='no' and record['answers']['tech']=='unknown'
    assert record['taskProgress']==['inventory'] and record['obsoleteCompleted']==['copy-permission']
    assert all(any(r['url'].startswith('https://') for r in t['refs']) for t in record['taskSnapshot'])
    with page.expect_download() as mdbook:loc('#md-case').click()
    md=mdbook.value.path().read_text()
    assert all(text in md for text in ('## Hipóteses informadas','Versão de regras','https://','copy-permission'))
    page.emulate_media(media='print')
    expect(loc('#case-form')).to_be_hidden()
    expect(loc('#case-result-heading')).to_be_visible()
    pdf=page.pdf()
    assert pdf.startswith(b'%PDF')
    if shutil.which('pdftotext'):
        content=subprocess.run(['pdftotext','-','-'],input=pdf,check=True,capture_output=True).stdout.decode('utf-8')
        assert 'Kana no Michi' in content and 'Jornada do projeto' in content and 'Montar roteiro jurídico' not in content
    page.emulate_media(media='screen')
    page.goto(base+'espaco/index.html')
    page.get_by_role('button',name='Continuar',exact=True).click()
    expect(loc('[data-task="inventory"]')).to_be_checked()
    expect(loc('#case-result-heading')).to_have_text('Kana no Michi')
    other=ctx.new_page();other.goto(page.url)
    other.locator('#project-name').fill('Roteiro salvo na outra aba')
    other.locator('#case-form button[type=submit]').click()
    other.locator('#save-case').click()
    expect(other.locator('#toast')).to_contain_text('Dossiê salvo')
    loc('#save-case').click()
    expect(loc('#case-save-alert')).to_contain_text('mudou em outra aba')
    other.close()
    secondary=ctx.browser.new_context(viewport={'width':390,'height':844})
    try:
        fresh=secondary.new_page();fresh.goto(base+'espaco/index.html')
        fresh.locator('#import-file').set_input_files(downloaded)
        fresh.get_by_role('button',name='Continuar',exact=True).click()
        expect(fresh.locator('[data-task="inventory"]')).to_be_checked()
        assert fresh.evaluate('document.documentElement.scrollWidth===innerWidth')
    finally:secondary.close()
    print('PASS celulares simulados: casos, controle de stale, ancoragem, arquivo JSON/Markdown, impressão PDF, reimportação, histórico, concorrência sequencial entre abas.',flush=True)

if __name__=='__main__':
    class Quiet(Handler):
        def log_message(self,*args): pass
    with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            base=f'http://127.0.0.1:{http.server_port}/'
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
                ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',locale='pt-BR')
                page=ctx.new_page();suite(page,base,ctx)
                browser.close()
        finally:http.shutdown()
