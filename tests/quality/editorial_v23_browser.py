"""Local proof of editorial links, progressive reading and historical text, using no network."""
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
server=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
try:
    base=server.stdout.readline().strip()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
        context=b.new_context(service_workers='block',viewport=dict(width=390,height=844))
        p=context.new_page()
        p.set_default_timeout(7000)
        errors=[]
        p.on('pageerror',lambda x:errors.append(str(x)))
        p.goto(base+'temas/lgpd/direitos/index.html#pedido-correcao')
        body=p.locator('#pedido-correcao')
        expect(body.get_by_role('heading')).to_contain_text('O que enviar')
        expect(body).to_contain_text('data de nascimento')
        expect(body.locator('small').filter(has_text='Trecho indicado: III e §§ 3º a 6º.')).to_be_visible()
        expect(body.locator('a[href$="?art=18"]')).to_be_visible()
        individual=body.locator(':scope > p').text_content()
        p.goto(base+'temas/lgpd/index.html#obj-direitos')
        obj=p.locator('#obj-direitos')
        expect(obj.get_by_role('heading',name='Direitos do titular e como fazer um pedido')).to_be_visible()
        if obj.locator('details').first.get_attribute('open') is None:
            obj.locator('summary').first.click()
        trail=obj.locator('#obj-direitos-pedido-correcao')
        expect(trail).to_be_visible()
        assert individual == trail.locator(':scope > p').text_content()
        p.goto(base+'legislacao/lgpd/index.html?art=14-a')
        card=p.locator('#law-14-a')
        expect(card).to_contain_text('Marcado como vetado')
        expect(card.locator('a[href*="camara.leg.br"]')).to_be_visible()
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).to_contain_text('VETADO na Lei nº 15.134')
        p.goto(base+'legislacao/lgpd/index.html?art=52')
        card=p.locator('#law-52')
        card.get_by_text('Ver cópia local preliminar').click()
        expect(card).to_contain_text('§ 2º-A. (VETADO')
        expect(card).not_to_contain_text('aplicada em dobro em caso')
        p.goto(base+'legislacao/autor/index.html?art=109-b')
        h=p.locator('#law-109-b')
        expect(h.get_by_text('Ver redações históricas marcadas na cópia')).to_be_visible()
        expect(h.get_by_text('Ver cópia local preliminar')).to_have_count(0)
        h.get_by_text('Ver redações históricas marcadas na cópia').click()
        expect(h).to_contain_text('Rejeitada')
        assert not errors,errors
        print('PASS Chromium '+b.version+' em 390 CSS px: bloco canônico no percurso e objeto, referências, LGPD 14-A e 52 § 2º-A como veto, LDA 109-B em histórico separado.')
        b.close()
finally:
    server.terminate();server.wait(timeout=10)
