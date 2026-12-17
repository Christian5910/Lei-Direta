"""Local browser evidence for editorial Q&A, exact/absent articles and table/manual coexistence."""
import os, subprocess, sys
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright, expect
r=Path(__file__).resolve().parents[2]
s=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=r,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
try:
 base=s.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
  p=b.new_page(viewport={'width':390,'height':844},service_workers='block')
  errors=[];p.on('pageerror',lambda x:errors.append(str(x)))
  def answer(q):
   p.goto(base+'busca/index.html#'+urlencode({'q':q}))
   expect(p.locator('#answer-toggle')).to_be_visible()
   p.locator('#answer-toggle').click()
   return p.locator('#answer-box')
  a=answer('Artigo 52 LGPD')
  expect(a.get_by_role('heading',name='Tira-dúvidas local')).to_be_visible()
  expect(a).to_contain_text('2%')
  expect(a.locator('a[href*="l13709compilado.htm"]')).to_be_visible()
  expect(a.locator('a[href*="l13709.htm#art52"]')).to_be_visible()
  a=answer('LGPD e LAI')
  expect(a.get_by_role('heading',name='Qual é o contexto?')).to_be_visible()
  a.get_by_role('button',name='Direitos digitais').click()
  expect(p.locator('#search-category')).to_have_value('Direitos digitais')
  expect(p.locator('#search-category')).to_be_focused()
  a=answer('Artigo 999 LGPD')
  expect(p.locator('.exact-result')).to_contain_text('Dispositivo não localizado')
  expect(a).to_contain_text('Não encontrei uma resposta com base suficiente')
  a=answer('receita de rocambole')
  expect(a.get_by_role('heading',name='Fora do alcance deste acervo')).to_be_visible()
  assert p.locator('#search-results article').count()==0
  p.goto(base+'legislacao/lgpd/index.html?art=57')
  expect(p.locator('#law-57')).to_contain_text('VETADO')
  p.goto(base+'legislacao/lgpd/index.html?art=5')
  expect(p.locator('#law-5')).not_to_contain_text('VETADO')
  p.goto(base+'temas/marcas/indicacoes-geograficas/index.html')
  expect(p.locator('main')).to_contain_text('indicação de procedência')
  p.goto(base+'ferramentas/custos/index.html')
  p.locator('#cost-table-summary').click()
  p.locator('#cost-catalog-add').click()
  expect(p.locator('#cost-notice')).to_contain_text('Escolha')
  for code in ['730','824-6']:
   p.locator('#cost-tariff').select_option(code)
   p.locator('#cost-catalog-add').click()
  p.locator('#cost-name').fill('Consulta manual fictícia')
  p.locator('#cost-value').fill('0,01')
  p.locator('#cost-date').fill('2026-12-12')
  p.locator('#cost-form button[type=submit]').click()
  expect(p.locator('#cost-out .big')).to_contain_text('220,01')
  expect(p.locator('#cost-out tbody a')).to_have_count(2)
  expect(p.locator('#cost-out tbody')).to_contain_text('Manual')
  assert not errors,errors
  print('PASS: tira-dúvidas artigo 52, escolha de contexto, abstenção, referências unificadas; arts. 5º/57 separados; indicação geográfica; catálogo INPI + centavos manuais.')
  b.close()
finally:
 s.terminate()
 s.wait(5)
