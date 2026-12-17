"""Run against the locally built v2.4 dist; browser checks do not open external sources."""
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
server=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
try:
    base=server.stdout.readline().strip()
    assert base.startswith('http://127.0.0.1:'),base
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':390,'height':844},service_workers='block')
        faults=[]
        remote=[]
        page.on('pageerror',lambda e:faults.append(str(e)))
        page.on('request',lambda r: remote.append(r.url) if not r.url.startswith(base) else None)
        page.goto(base+'temas/patentes/definicao/index.html#forma-funcao-metodo')
        p=page.locator('#forma-funcao-metodo')
        expect(p.get_by_role('heading')).to_contain_text('desenho e o método')
        expect(p).to_contain_text('enquanto método educativo')
        expect(p.locator('a[href$="?art=10"]')).to_be_visible()
        text=p.locator(':scope > p').text_content()
        page.goto(base+'temas/patentes/index.html#obj-definicao')
        obj=page.locator('#obj-definicao')
        if obj.locator('details').first.get_attribute('open') is None:
            obj.locator('summary').first.click()
        dst=obj.locator('#obj-definicao-forma-funcao-metodo')
        expect(dst).to_be_visible()
        assert text==dst.locator(':scope > p').text_content()
        page.goto(base+'legislacao/lai/index.html?art=8-a')
        card=page.locator('#law-8-a')
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).to_contain_text('serviço social autônomo')
        expect(card.locator('a[href*="camara.leg.br"]')).to_be_visible()
        page.goto(base+'legislacao/lai/index.html?art=8')
        card=page.locator('#law-8')
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).not_to_contain_text('serviço social autônomo')
        page.goto(base+'legislacao/eca/index.html?art=241-a')
        card=page.locator('#law-241-a')
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).to_contain_text('Pena')
        expect(card.get_by_text('Ver redações históricas marcadas na cópia')).to_be_visible()
        page.goto(base+'legislacao/autor/index.html?art=113')
        card=page.locator('#law-113')
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).to_contain_text('selos ou sinais de identificação')
        expect(card.get_by_text('Ver redações históricas marcadas na cópia')).to_have_count(0)
        page.goto(base+'legislacao/autor/index.html?art=109-b')
        card=page.locator('#law-109-b')
        expect(card.get_by_text('Ver cópia local preliminar')).to_have_count(0)
        expect(card.get_by_text('Ver redações históricas marcadas na cópia')).to_be_visible()
        assert not faults and not remote,(faults,remote)
        print(f'PASS Chromium {browser.version}, 390 px, sem erro JS e sem tráfego externo: bloco idêntico no capítulo e detalhe, LAI nº 8/8-A separados, ECA 241-A com pena restaurada + história, LDA 113 e 109-B em estados distintos.')
        browser.close()
finally:
    server.terminate()
    server.wait(10)
