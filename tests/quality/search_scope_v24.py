"""Real browser acceptance for scoped search after tools/build.py."""
import os,re,subprocess,sys
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
server=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
base=server.stdout.readline().strip()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
  p=b.new_page(viewport={'width':390,'height':844},service_workers='block')
  ext=[]; err=[]
  p.on('request',lambda r:ext.append(r.url) if not r.url.startswith(base) else None)
  p.on('pageerror',lambda e:err.append(str(e)))
  def result(query):
   p.goto(base+'busca/index.html#'+urlencode({'q':query}))
   expect(p.locator('#results-info')).not_to_contain_text('Carregando')
  result('Qual a patente de um sargento?')
  expect(p.get_by_text('Fora do alcance deste acervo',exact=True)).to_be_visible()
  expect(p.locator('#search-results .result-card')).to_have_count(0)
  result('Consulte o processo do INPI 123456789')
  expect(p.get_by_text('Não consultamos dados ou casos reais',exact=True)).to_be_visible()
  official=p.get_by_role('link',name='INPI: como acompanhar pedidos e consultar a RPI')
  expect(official).to_have_attribute('href','https://www.gov.br/inpi/pt-br/plataforma-integrada-de-atendimento/logica-dos-servicos')
  expect(p.locator('#search-results .result-card')).to_have_count(0)
  result('Como registrar uma marca? Como emitir carteira de identidade?')
  p.locator('#answer-toggle').focus()
  p.keyboard.press('Enter')
  expect(p.locator('#answer-box .compound-scope')).to_have_count(2)
  expect(p.locator('#answer-box .compound-scope').first.locator('a[target="_blank"]').first).to_be_visible()
  expect(p.locator('#answer-box .compound-scope').nth(1)).to_contain_text('Fora do alcance')
  result('Artigo 52 LGPD, § 2º-A')
  p.locator('#answer-toggle').click()
  expect(p.locator('#answer-box')).to_contain_text('Trecho específico a confirmar')
  expect(p.locator('#answer-box')).to_contain_text('§ 2-A')
  result('Qual era a redação original do artigo 52 da LGPD?')
  p.locator('#answer-toggle').click()
  expect(p.locator('#answer-box')).to_contain_text('Consulta de redação histórica')
  expect(p.locator('#answer-box a[href*="historico=1"]')).to_be_visible()
  expect(p.locator('#search-results .result-card')).to_have_count(0)
  result('Artigo 6')
  expect(p.get_by_text('De qual lei é o artigo 6?',exact=True)).to_be_visible()
  expect(p.locator('.exact-result a[href*="?art=6"]').first).to_be_visible()
  text='inventário de arquivos e fontes '*26+'última parte preservada'
  result(text)
  expect(p.locator('#results-info')).to_contain_text('consulta não foi cortada nem executada')
  expect(p.locator('#query')).to_have_value(text)
  p.goto(base)
  q=p.locator('#query');q.fill(text)
  expect(p.locator('#suggest-status')).to_contain_text('limite')
  q.press('Enter')
  assert p.url==base and q.input_value()==text
  q.fill('?LGPD');expect(p.locator('#suggest-list [role="option"]').first).to_be_visible()
  q.press('ArrowDown')
  assert q.get_attribute('aria-activedescendant')
  assert not ext and not err,(ext,err)
  print(f'PASS Chromium {b.version} 390×844: limite e paste, consulta concreta, domínio externo, assunto misto, §-A/histórico, escolha da lei, teclado e zero requisição externa.')
  b.close()
finally:
 server.terminate();server.wait(5)
