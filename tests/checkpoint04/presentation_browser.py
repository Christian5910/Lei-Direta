"""CP04 browser evidence, no claims before actual execution. Requires Playwright."""
import argparse,json,platform,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
R=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--before',type=Path);p.add_argument('--out',type=Path,default=Path('cp04-browser'));p.add_argument('--browser',choices=['chromium','firefox','webkit'],default='chromium');p.add_argument('--executable');p.add_argument('--full',action='store_true');a=p.parse_args();a.out=a.out.resolve();a.out.mkdir(parents=True,exist_ok=True)
servers=[];results=[];checks=[];errors=[];blocker=None;version=None
routes={'home':'index.html','reading':'temas/software/protecao/index.html','search':'busca/index.html','fine':'ferramentas/multas/index.html'}
sizes=[(320,800),(390,844),(768,900),(1024,768),(1440,900),(568,320)]
if a.full:sizes += [(w,900) for w in (360,414,480,640,767,769,820,1023,1025,1259,1260,1261,1280,1920)]+[(844,390)]
def serve(root):
 s=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True);servers.append(s);return s.stdout.readline().strip()
def check(name,fn):
 try:fn();checks.append({'check':name,'status':'pass'})
 except Exception as e:checks.append({'check':name,'status':'fail','error':str(e)})
try:
 bases={'after':serve(R)}
 if a.before:bases={'before':serve(a.before.resolve()),**bases}
 with sync_playwright() as p:
  b=getattr(p,a.browser).launch(**({'executable_path':a.executable} if a.executable else {}));version=b.version
  for phase,base in bases.items():
   for w,h in sizes:
    for theme in ['light','dark','contrast']:
     c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if theme=='dark' else 'light',reduced_motion='reduce',service_workers='block')
     if theme=='contrast':c.add_init_script("localStorage.setItem('bd:contrast','true')")
     page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(6000)
     for name,route in routes.items():
      page.goto(base+route,wait_until='domcontentloaded',timeout=15000);expect(page.locator('h1')).to_be_visible()
      if name=='fine':expect(page.locator('#fine-type')).to_be_visible()
      if name=='search':page.locator('#guided-study summary').click()
      metrics=page.evaluate("""()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,query:Math.round(document.querySelector('#query').getBoundingClientRect().width),header:Math.round(document.querySelector('.site-header').getBoundingClientRect().height),direct:!!document.querySelector('.direct-nav')&&getComputedStyle(document.querySelector('.direct-nav')).display!=='none'})""")
      img=f'{phase}-{name}-{w}x{h}-{theme}.png';page.screenshot(path=str(a.out/img));results.append({'phase':phase,'route':route,'viewport':[w,h],'theme':theme,'screenshot':img,**metrics})
      if phase=='after':
       def layout():
        assert metrics['scrollWidth']<=w+1,metrics;assert metrics['direct']==(w>=1024),metrics
        assert metrics['query']>=120,metrics
       check(f'layout:{name}:{w}x{h}:{theme}',layout)
     c.close()
  base=bases['after'];c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');page=c.new_page();page.set_default_timeout(6000)
  def desktop():
   page.goto(base+'temas/software/protecao/index.html');expect(page.locator('.direct-nav a')).to_have_count(5);expect(page.locator('.direct-nav a[aria-current="location"]')).to_be_visible();page.locator('#mobile-menu').click();expect(page.locator('#navigation-panel')).to_be_visible();expect(page.locator('.nav-task-primary').first).to_be_hidden();page.keyboard.press('Escape');expect(page.locator('#mobile-menu')).to_be_focused();page.set_viewport_size({'width':390,'height':844});expect(page.locator('.direct-nav')).to_be_hidden();page.locator('#mobile-menu').click();expect(page.locator('.nav-task-primary').first).to_be_visible()
  check('direct desktop navigation / mobile disclosure / Escape',desktop)
  def fine():
   page.goto(base+'ferramentas/multas/index.html');page.locator('#fine-type').select_option('lgpd');page.locator('#amount').fill('1000000');expect(page.locator('#fine-out')).to_contain_text('20.000,00');page.locator('#amount').fill('abc');expect(page.locator('#amount-error')).not_to_be_empty();expect(page.locator('#amount')).to_have_attribute('aria-invalid','true')
  check('simulator result and invalid input',fine)
  def guide():
   page.goto(base+'busca/index.html#guided-study');expect(page.locator('#guided-study form')).to_be_visible();page.locator('#guided-object').select_option('software');page.locator('#guided-study button[type=submit]').click();expect(page.locator('#guided-result')).to_contain_text('Leitura educacional experimental')
  check('guided form',guide);c.close()
  def nojs():
   c=b.new_context(java_script_enabled=False,viewport={'width':1440,'height':900});page=c.new_page();page.goto(base+'index.html');expect(page.locator('.direct-nav')).to_be_hidden();expect(page.locator('#main-nav')).to_be_visible();page.locator('#main-nav a[href$="temas/index.html"]').click();expect(page.locator('#all-chapters')).to_be_visible();c.close()
  check('navigation without JavaScript',nojs);b.close()
except Exception as e:blocker=str(e);print(blocker)
finally:
 for s in servers:s.terminate();s.wait(timeout=10)
 (a.out/'results.json').write_text(json.dumps({'build':(R/'sw-version.txt').read_text().splitlines()[0],'platform':platform.platform(),'browser':a.browser,'version':version,'records':results,'checks':checks,'errors':errors,'blocker':blocker,'limits':'viewport CSS; not native zoom, physical device, accessibility certification or human evaluation'},ensure_ascii=False,indent=2),encoding='utf-8')
if blocker or errors or any(x['status']=='fail' for x in checks):sys.exit(1)
