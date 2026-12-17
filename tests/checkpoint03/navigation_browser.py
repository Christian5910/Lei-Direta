"""Run locally with Playwright. Browser results are evidence only after execution.
python tests/checkpoint03/navigation_browser.py --before C:/.../portal-juridico --out C:/.../cp03-evidence
"""
import argparse,json,os,subprocess,sys,platform,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--before',type=Path);ap.add_argument('--out',type=Path,default=Path('cp03-browser-evidence'));ap.add_argument('--browser',choices=['chromium','firefox','webkit'],default='chromium');ap.add_argument('--full',action='store_true');ap.add_argument('--executable');a=ap.parse_args();a.out=a.out.resolve();a.out.mkdir(parents=True,exist_ok=True)
ROUTES={'inicio':'index.html','temas':'temas/index.html','capitulo':'temas/software/index.html','secao':'temas/software/protecao/index.html','legislacao':'legislacao/lgpd/index.html','glossario':'glossario/index.html','busca':'busca/index.html','ferramentas':'ferramentas/index.html','dossie':'ferramentas/casos/index.html','espaco':'espaco/index.html'}
widths=[320,390,768,1440] if not a.full else sorted(set([320,350,351,360,375,390,414,420,421,480,540,541,640,760,761,768,820,850,1023,1024,1025,1259,1260,1261,1440,1920]))
sizes=[(w,844 if w<600 else 900) for w in widths]+[(568,320),(844,390)]
servers=[];records=[];checks=[];errors=[];failure=None

def serve(root):
    s=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    servers.append(s);url=s.stdout.readline().strip();assert url.startswith('http://127.0.0.1:'),url;return url

def verify(name,fn):
    try:fn();checks.append({'check':name,'status':'pass'})
    except Exception as e:checks.append({'check':name,'status':'fail','detail':str(e)});print('FAIL',name,str(e)[:250],flush=True)

try:
    bases={'after':serve(ROOT)}
    if a.before:bases={'before':serve(a.before.resolve()),**bases}
    with sync_playwright() as p:
        browser=getattr(p,a.browser).launch(**({'executable_path':a.executable} if a.executable else {}));version=browser.version
        for label,base in bases.items():
            for width,height in sizes:
                context=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce',color_scheme='light',service_workers='block')
                page=context.new_page();page.set_default_timeout(4500)
                page.on('pageerror',lambda e:errors.append({'phase':label,'url':page.url,'error':str(e)}))
                for name,path in ROUTES.items():
                    response=page.goto(base+path,wait_until='domcontentloaded',timeout=15000);assert response and response.ok,(path,response.status if response else None)
                    page.locator('h1').wait_for();page.wait_for_timeout(120)
                    img=f'{label}-{name}-{width}x{height}.png';page.screenshot(path=str(a.out/img))
                    metrics=page.evaluate('''()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,header:Math.round(document.querySelector('.site-header').getBoundingClientRect().height),query:Math.round(document.querySelector('#query').getBoundingClientRect().width),overflow:[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('.table-wrap,.table-scroll')}).slice(0,10).map(e=>e.tagName+'.'+e.className)})''')
                    records.append({'phase':label,'route':path,'viewport':[width,height],'theme':'light','screenshot':img,**metrics})
                    if label=='after':verify(f'reflow:{name}:{width}x{height}',lambda: (_ for _ in ()).throw(AssertionError(metrics)) if metrics['scrollWidth']>width+1 else None)
                context.close()
        base=bases['after']
        context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',service_workers='block');page=context.new_page();page.set_default_timeout(6000);page.on('pageerror',lambda e:errors.append({'phase':'journey','url':page.url,'error':str(e)}))
        def nav():
            page.goto(base+'temas/lgpd/index.html');page.evaluate('window.scrollTo(0,800)');expect(page.locator('#query')).to_be_in_viewport();expect(page.locator('#mobile-menu')).to_be_in_viewport();expect(page.locator('#back-top')).to_be_in_viewport()
            page.locator('#mobile-menu').click();expect(page.locator('#navigation-panel')).to_be_visible();expect(page.locator('#mobile-menu')).to_have_attribute('aria-expanded','true');expect(page.locator('#main-nav a').first).to_be_focused();page.keyboard.press('Escape');expect(page.locator('#navigation-panel')).to_be_hidden();expect(page.locator('#mobile-menu')).to_be_focused()
            page.locator('#mobile-menu').click();page.locator('#query').click();expect(page.locator('#navigation-panel')).to_be_hidden()
            page.locator('#back-top').click();expect(page.locator('#back-top')).to_be_hidden();assert page.evaluate('window.scrollY')<=1
        verify('persistent menu, focus, Escape and return',nav)
        def anchor():
            page.goto(base+'temas/software/protecao/index.html');index=page.locator('.section-index');assert index.count()==1;expect(index).not_to_have_attribute('open','')
            index.locator('summary').click();link=index.locator('a[href="#fontes"]');expect(link).to_be_visible();link.click();expect(page.locator('#fontes')).to_be_focused();assert page.url.endswith('#fontes');assert page.evaluate('document.querySelector("#fontes").getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom-2');page.reload();expect(page.locator('#fontes')).to_be_in_viewport()
        verify('single index, deep anchor, focus and refresh',anchor)
        def guided():
            page.goto(base+'index.html');page.locator('#mobile-menu').click();page.locator('#main-nav a[href$="#guided-study"]').click();expect(page.locator('#guided-study form')).to_be_visible();page.locator('#guided-object').select_option('software');selected=page.locator('#guided-action').input_value();page.locator('#guided-study button[type=submit]').click();expect(page.locator('#guided-result')).to_contain_text('Leitura educacional experimental');page.get_by_role('link',name='Ler seção completa').click();page.go_back();expect(page.locator('#guided-object')).to_have_value('software');expect(page.locator('#guided-action')).to_have_value(selected);expect(page.locator('#guided-result')).to_contain_text('Leitura educacional experimental');page.reload();expect(page.locator('#guided-object')).to_have_value('software');assert 'q=' not in page.url
        verify('guided selection, result, back and refresh',guided)
        def preferences():
            page.goto(base+'index.html');page.locator('#mobile-menu').click();page.locator('#theme').click();theme=page.locator('html').get_attribute('data-theme');page.locator('#contrast').click();expect(page.locator('html')).to_have_attribute('data-contrast','true');page.goto(base+'temas/index.html');expect(page.locator('html')).to_have_attribute('data-theme',theme);expect(page.locator('html')).to_have_attribute('data-contrast','true')
        verify('preferences persistent',preferences)
        def short():
            page.set_viewport_size({'width':568,'height':320});page.goto(base+'temas/software/index.html');assert page.evaluate('getComputedStyle(document.querySelector(".site-header")).position')!='sticky';page.locator('#mobile-menu').click();expect(page.locator('#navigation-panel')).to_be_visible();page.keyboard.press('Escape');expect(page.locator('#navigation-panel')).to_be_hidden();page.set_viewport_size({'width':390,'height':844})
        verify('short viewport and resize',short)
        context.close()
        def fallback():
            c=browser.new_context(java_script_enabled=False,viewport={'width':320,'height':800});pg=c.new_page();pg.goto(base+'index.html');expect(pg.locator('#main-nav')).to_be_visible();expect(pg.locator('#search-fallback')).to_be_visible();pg.locator('#main-nav a[href$="temas/index.html"]').click();expect(pg.locator('#all-chapters')).to_be_visible();c.close()
        verify('no JS static navigation',fallback)
        browser.close()
except Exception as e:
    failure=str(e);print(failure,flush=True)
finally:
    for s in servers:s.terminate();s.wait(timeout=10)
    (a.out/'results.json').write_text(json.dumps({'platform':platform.platform(),'browser':a.browser,'version':locals().get('version'),'build':(ROOT/'sw-version.txt').read_text().splitlines()[0],'scope':'CSS viewport; not native browser zoom, not physical devices or user research','records':records,'checks':checks,'errors':errors,'execution_blocker':failure},ensure_ascii=False,indent=2),encoding='utf-8')
if failure or errors or any(x['status']=='fail' for x in checks):sys.exit(1)
