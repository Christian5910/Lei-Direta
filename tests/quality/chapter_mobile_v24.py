"""Same route at the same CSS widths; compare start of reading and keep the index usable."""
import os, sys, subprocess, json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
roots=[Path(sys.argv[1]).resolve(),Path(__file__).resolve().parents[2]]
servers=[subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=r,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True) for r in roots]
urls=[x.stdout.readline().strip() for x in servers]
try:
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'),args=['--no-sandbox'])
  evidence={}
  for i in range(2):
   key=('before','after')[i]; evidence[key]={}
   for width in [320,390,768,1440]:
    p=b.new_page(viewport={'width':width,'height':844},service_workers='block')
    p.goto(urls[i]+'temas/lgpd/index.html')
    section=p.locator('#obj-conceitos')
    toc=p.locator('.chapter-contents')
    evidence[key][width]={'start_y':round(section.bounding_box()['y'],1),'index_height':round(toc.bounding_box()['height'],1)}
    assert p.evaluate('document.documentElement.scrollWidth===innerWidth')
    if i==1 and width<900:
     assert toc.get_attribute('open') is None
     toc.locator('summary').focus()
     p.keyboard.press('Enter')
     a=p.get_by_role('navigation',name='Sumário do percurso').locator('a[href="#obj-direitos"]')
     expect(a).to_be_visible();a.click()
     expect(a).to_have_attribute('aria-current','location')
     assert p.url.endswith('#obj-direitos')
    p.close()
  assert evidence['after'][390]['start_y']<evidence['before'][390]['start_y']-500
  print(json.dumps({'browser':b.version,'evidence':evidence},indent=2))
  b.close()
finally:
 for s in servers:s.terminate();s.wait(5)
