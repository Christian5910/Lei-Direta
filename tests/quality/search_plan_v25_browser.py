"""Use the rendered header, answers and reader; no external service requests."""
from pathlib import Path
from urllib.parse import urlencode, urlparse
import os, re, subprocess, sys
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[2]
srv=subprocess.Popen([sys.executable, "server.py", "--port", "0"],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
url=srv.stdout.readline().strip()
assert url.startswith('http://127.0.0.1:')
ext,errors=[],[]
try:
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
  context=b.new_context(viewport={'width':320,'height':790},service_workers='block')
  p=context.new_page()
  p.on('request',lambda r:ext.append(r.url) if not r.url.startswith(url) else None)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url)
  query=p.locator('#query')
  query.fill('patemte')
  expect(p.locator('#suggest-list [role="option"]').first).to_be_visible()
  query.press('ArrowDown')
  assert query.get_attribute('aria-activedescendant')
  query.press('Escape')
  p.get_by_role('button',name=re.compile('contraste', re.I)).click(timeout=3000)

  def send(question,answer=False):
   query.fill(question)
   p.get_by_role('button',name='Pesquisar',exact=True).first.click()
   expect(p.locator('#query-edit')).to_have_value(question)
   expect(p.locator('#research-controls')).to_be_visible()
   if answer:
    p.locator('#answer-toggle').focus()
    p.keyboard.press('Enter')
    expect(p.locator('#answer-box')).to_be_visible()

  four='Quero registrar meu logotipo, proteger meu código, usar capas de mangá e cadastrar alunos menores de idade. O que devo estudar?'
  send(four,True)
  expect(p.locator('.compound-scope')).to_have_count(4)
  expect(p.locator('#query-overview')).to_contain_text('Partes da pergunta')
  bridge=p.get_by_role('link',name='Revisar leituras num dossiê')
  expect(bridge).to_have_attribute('href',re.compile(r'/ferramentas/casos/index.html#leituras='))
  bridge_href=bridge.get_attribute('href')
  assert 'mang' not in bridge_href and 'logotipo' not in bridge_href
  assert p.evaluate('document.documentElement.scrollWidth === innerWidth')
  for anchor in p.locator('.compound-scope a[href*="index.html#"]').all():
   ref=anchor.get_attribute('href')
   if ref.startswith(url+'temas/'):
    local=urlparse(ref)
    frame=p.context.new_page();frame.goto(ref)
    assert frame.locator('[id="'+local.fragment+'"]').count()==1,ref
    frame.close()

  mixed='Como comprovar autoria do software? Também confira se meu pedido no INPI foi concedido ontem.'
  send(mixed,True)
  expect(p.locator('.compound-scope')).to_have_count(2)
  assert p.locator('.compound-scope').first.locator('a').count() >= 2
  expect(p.locator('.compound-scope').nth(1)).to_contain_text('Não consultamos dados')
  outgoing=p.locator('.compound-scope').nth(1).get_by_role('link',name=re.compile('INPI|Revista da Propriedade Industrial'))
  expect(outgoing).to_have_attribute('href','https://www.gov.br/inpi/pt-br/plataforma-integrada-de-atendimento/logica-dos-servicos')
  expect(outgoing).to_have_attribute('rel','noopener noreferrer')

  p.locator('#query-editor summary').click()
  editor=p.locator('#query-edit')
  long=' '.join(['Posso usar uma imagem de terceiros se eu já tenho a licença escrita?']*9)
  assert 500<len(long)<=720
  editor.fill(long)
  expect(p.locator('#query-count')).to_contain_text(f'{len(long)} de 720')
  p.locator('#query-editor button[type="submit"]').click()
  expect(p.locator('#research-controls')).to_be_visible()
  expect(query).to_have_value(long)
  query.fill(long*2)
  expect(p.locator('#suggest-status')).to_contain_text('Nada foi cortado')
  query.press('Enter')
  expect(query).to_have_value(long*2)
  p.goto(url+'busca/index.html#'+urlencode({'q':long*2}))
  expect(p.locator('#results-info')).to_contain_text('não foi cortada')
  expect(p.locator('#query-edit')).to_have_value(long*2)
  p.goto(url+'busca/index.html#'+urlencode({'q':'Qual foi o despacho publicado hoje no meu pedido de desenho industrial?'}))
  expect(p.get_by_role('heading',name='Não consultamos dados ou casos reais')).to_be_visible()
  expect(p.locator('#search-results article')).to_have_count(0)
  assert all(urlparse(q).query=='' for q in [p.url,bridge_href]), (p.url,bridge_href)
  assert not ext and not errors,(ext,errors)
  print(f'PASS {b.version}: teclado, contraste, 320 px, quatro aspectos, mista com link oficial fixo, dossiê só por IDs, edição >500, recusa >720, zero tráfego externo.')
  b.close()
finally:
 srv.terminate();srv.wait(6)
