"""Critical v2.3 UI journeys: canonical blocks, legal statuses, compound and ambiguous search."""
import os, subprocess, sys
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import expect,sync_playwright
r=Path(__file__).resolve().parents[2]
s=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=r,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
base=s.stdout.readline().strip()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
  p=b.new_page(viewport={'width':390,'height':844},service_workers='block')
  ext=[]; errors=[]; p.on('request',lambda x:ext.append(x.url) if not x.url.startswith(base) else None);p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base+'temas/lgpd/index.html')
  if p.locator('.chapter-contents').get_attribute('open') is None:
   p.locator('.chapter-contents summary').click()
  l=p.get_by_role('navigation',name='Sumário do percurso')
  l.locator('a[href="#obj-direitos"]').click()
  expect(p.locator('#obj-direitos')).to_be_visible()
  assert p.url.endswith('#obj-direitos')
  expect(l.locator('a[href="#obj-direitos"]')).to_have_attribute('aria-current','location')
  d=p.locator('#obj-direitos details')
  d.locator('summary').click()
  r0=d.locator('.legal-claim').first
  expect(r0).to_be_visible()
  expect(r0.locator('a[href^="https://"]').first).to_be_visible()
  child_id=r0.get_attribute('id').removeprefix('obj-direitos-')
  quote=r0.locator('p').inner_text()
  p.goto(base+'temas/lgpd/direitos/index.html#'+child_id)
  expect(p.locator('#'+child_id)).to_contain_text(quote)
  p.goto(base+'temas/lgpd/index.html#obj-direitos-'+child_id)
  expect(p.locator('#obj-direitos-'+child_id)).to_be_visible()
  p.get_by_role('button',name='Abrir todas as explicações').click()
  expect(p.get_by_role('button',name='Recolher explicações')).to_be_visible()
  def q(text):
   p.goto(base+'busca/index.html#'+urlencode({'q':text}))
   return p.locator('#answer-toggle')
  q('Artigo 52').wait_for()
  expect(p.locator('.exact-result')).to_contain_text('De qual lei')
  expect(p.locator('.exact-result a[href*="lgpd/index.html?art=52"]')).to_be_visible()
  p.locator('.exact-result a[href*="lgpd/index.html?art=52"]').click()
  expect(p.locator('#law-52')).to_contain_text('Confira a redação oficial')
  expect(p.locator('#law-52 a[href*="camara.leg.br"]')).to_be_visible()
  p.goto(base+'legislacao/lgpd/index.html?art=57')
  expect(p.locator('#law-57')).to_contain_text('Marcado como vetado')
  p.goto(base+'legislacao/lgpd/index.html?art=5')
  expect(p.locator('#law-5')).not_to_contain_text('VETADO')
  q('Artigo 52 LGPD e artigo 15 do Marco Civil').click()
  expect(p.locator('#answer-box .compound-scope')).to_have_count(2)
  expect(p.locator('#answer-box .compound-scope').nth(0).locator('a[href*="l13709"]')).not_to_have_count(0)
  expect(p.locator('#answer-box .compound-scope').nth(1).locator('a[href*="l12965"]')).not_to_have_count(0)
  q('O que é patente e quando vence uma marca?').click()
  expect(p.locator('#answer-box .compound-scope')).to_have_count(2)
  q('Artigo 999 LGPD').click()
  expect(p.locator('#answer-box')).to_contain_text('Não encontrei uma resposta com base suficiente')
  assert not ext and not errors,(ext,errors)
  print(f'PASS Chromium {b.version}: sumário e profundidade sem duplicar fonte; auditoria por artigo; escolha de lei; duas consultas compostas; abstenção; sem requisição externa.')
  b.close()
finally:
 s.terminate();s.wait(5)
