"""Read reviewed device journeys on the v2.5 local dist, without loading official external links."""
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
build=(root/'dist/sw-version.txt').read_text().splitlines()[0]
p=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
try:
    base=p.stdout.readline().strip()
    assert base.startswith('http://127.0.0.1:')
    with sync_playwright() as w:
        browser=w.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
        page=browser.new_page(service_workers='block',viewport={'width':390,'height':844})
        errors=[];external=[]
        page.on('pageerror',lambda v:errors.append(str(v)))
        page.on('request',lambda r:external.append(r.url) if not r.url.startswith(base) else None)
        for article,keep,excluded,adi in [('247','apreensão da publicação','suspensão da programação','869'),('254','sem aviso de sua classificação','em horário diverso do autorizado','2404')]:
            page.goto(base+'legislacao/eca/index.html?art='+article)
            law=page.locator('#law-'+article)
            expect(law.locator('.legal-status')).to_contain_text('ADI '+adi)
            assert 'stf.jus.br' in law.locator('.legal-status a').get_attribute('href')
            law.get_by_text('Ver cópia local preliminar').click()
            active=law.locator('details').first
            expect(active).to_contain_text(keep)
            expect(active).not_to_contain_text(excluded)
            law.get_by_text('Ver redações históricas marcadas na cópia').click()
            expect(law.locator('details').last).to_contain_text(excluded)
        page.goto(base+'legislacao/eca/index.html?art=249')
        law=page.locator('#law-249')
        law.get_by_text('Ver cópia local preliminar').click()
        expect(law.locator('details').first).to_contain_text('poder familiar')
        expect(law.locator('details').first).to_contain_text('Pena - multa')
        page.goto(base+'legislacao/eca/index.html?art=10-a')
        law=page.locator('#law-10-a')
        expect(law).to_contain_text('fora da cópia local')
        expect(law.locator('details')).to_have_count(0)
        expect(law.locator('a')).to_contain_text('Lei 15.556/2026')
        page.goto(base+'temas/patentes/exame-anuidades/index.html')
        expect(page.get_by_text('Pelo parágrafo único do art. 33',exact=False).first).to_be_visible()
        assert not errors and not external,(errors,external)
        print(f'PASS {build} · Chromium {browser.version} · 390 CSS px · ECA 247/249/254, histórico, vacância de 10-A e referência de exame de patente; sem erros JS ou requisição externa.')
        browser.close()
finally:
    p.terminate();p.wait(timeout=10)
