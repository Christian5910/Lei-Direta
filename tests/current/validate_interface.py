"""Local EDITORIAL visual evidence. No downloads, profile reuse, publication or policy bypass."""
import argparse,csv,hashlib,shutil,importlib.metadata,json,os,platform,queue,subprocess,sys,tempfile,threading,time,zipfile
from datetime import datetime,timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ROUTES={'inicio':'index.html','leitura':'temas/software/protecao/index.html','pesquisa':'busca/index.html','multas':'ferramentas/multas/index.html','biblioteca':'temas/index.html','legislacao':'legislacao/index.html','lei-software':'legislacao/soft/index.html','lei-lgpd':'legislacao/lgpd/index.html','assistente':'assistente/index.html','ferramentas':'ferramentas/index.html','inventario':'ferramentas/acervo/index.html','projetos':'ferramentas/casos/index.html','mapa-dados':'ferramentas/mapa-dados/index.html','custos':'ferramentas/custos/index.html','prazos':'ferramentas/prazos/index.html','comparar':'ferramentas/comparar/index.html','violacao':'ferramentas/violacao/index.html','espaco':'espaco/index.html'}
SIZES=[(320,800),(390,844),(639,900),(640,900),(767,900),(768,900),(1023,768),(1024,768),(1259,900),(1260,900),(1440,900),(568,320),(844,390)]
THEMES=['light','dark','contrast']
P=argparse.ArgumentParser(description=__doc__);P.add_argument('--channel',choices=['msedge','chrome','chromium','firefox','webkit']);P.add_argument('--executable',type=Path);P.add_argument('--out',type=Path);P.add_argument('--current-only',action='store_true',help='Padrao: somente build atual');P.add_argument('--compare',action='store_true',help='Inclui snapshots opcionais');P.add_argument('--quick',action='store_true');P.add_argument('--full',action='store_true');P.add_argument('--headed',action='store_true');A=P.parse_args()
stamp=datetime.now().strftime('%Y%m%d-%H%M%S-%f');OUT=(A.out or ROOT/'validacao-local'/stamp).resolve();OUT.mkdir(parents=True,exist_ok=False)
report={'started_utc':datetime.now(timezone.utc).isoformat(),'platform':platform.platform(),'python':sys.version,'conditions':'CSS viewport em contextos temporários, DPR 1, movimento reduzido, SW bloqueado; não é zoom nativo, dispositivo físico, teste humano, auditoria WCAG ou PWA runtime.','records':[],'performance':[],'checks':[],'errors':[],'blocked':None,'builds':{},'browser':None}
servers=[]; temp=tempfile.TemporaryDirectory(prefix='ld-cp06-'); tmp=Path(temp.name)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def serve(root):
    p=subprocess.Popen([sys.executable,'-u',str(root/'server.py'),'--port','0'],cwd=root,env={**os.environ,"LEI_CHAT_PREVIEW":"1","LEI_CHAT_ENABLED":"0","GROQ_API_KEY":""},stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True);servers.append(p)
    q=queue.Queue();threading.Thread(target=lambda:q.put(p.stdout.readline().strip()),daemon=True).start()
    url=q.get(timeout=20)
    if not url.startswith('http://127.0.0.1:'):raise RuntimeError('Servidor local não iniciou: '+url)
    return url
def roots():
    if A.compare:raise RuntimeError('Esta edição limpa não inclui snapshots anteriores. Execute sem --compare.')
    return {'EDITORIAL':ROOT}
def pick(p):
    if A.executable:
        if not A.executable.is_file():raise RuntimeError('Executável indicado não existe')
        return p.chromium,{'executable_path':str(A.executable.resolve())},str(A.executable)
    if A.channel:
        if A.channel in ('msedge','chrome'):return p.chromium,{'channel':A.channel},A.channel
        b=getattr(p,A.channel);return b,{},A.channel
    if os.name=='nt':
        bases=[Path(os.environ[k]) for k in ('ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA') if os.environ.get(k)]
        for channel,suffix in [('msedge','Microsoft/Edge/Application/msedge.exe'),('chrome','Google/Chrome/Application/chrome.exe')]:
            if any((base/suffix).is_file() for base in bases):return p.chromium,{'channel':channel},channel
    for name in ('chromium','chromium-browser','google-chrome','msedge'):
        found=shutil.which(name)
        if found:return p.chromium,{'executable_path':found},found
    if Path(p.chromium.executable_path).is_file():return p.chromium,{},'chromium instalado'
    raise RuntimeError('Nenhum Chrome/Edge/Chromium detectado. Indique --channel ou --executable de navegador autorizado. Nenhuma instalação automática.')
def review(name,detail):
    report['checks'].append({'name':name,'status':'review','detail':str(detail)})
def check(name,fn):
    try:fn();report['checks'].append({'name':name,'status':'pass'})
    except Exception as e:report['checks'].append({'name':name,'status':'fail','detail':str(e)});print('FALHA',name,str(e)[:180],flush=True)
JS=r'''() => {const W=document.documentElement.clientWidth, H=innerHeight, hdr=document.querySelector('.site-header');const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};const shown=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible';const desc=e=>e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+(typeof e.className==='string'?e.className.split(' ').slice(0,3).join('.'):'');const horizontal=[],covered=[],hidden=[];for(const e of document.querySelectorAll('main *, .site-header *, .site-footer *')){if(!shown(e)||e.closest('.sr-only,[hidden],.table-wrap,.table-scroll,.ld-chat-table')||e.matches('svg,svg *'))continue;const r=rect(e);if(r.w>0&&r.h>0&&(r.right>W+1||r.x< -1))horizontal.push(desc(e));}for(const e of document.querySelectorAll('a[href],button,input,select,textarea,summary')){if(e.closest('[hidden],[inert],.sr-only')||e.closest('details:not([open])')&&!e.matches('summary')||e.disabled)continue;if(!shown(e))continue;const r=rect(e);if(r.w<1||r.h<1){hidden.push(desc(e));continue;}const x=r.x+r.w/2,y=r.y+r.h/2;if(x>=0&&x<W&&y>=0&&y<H){const hit=document.elementFromPoint(x,y);if(hit&&!e.contains(hit)&&!hit.contains(e))covered.push({element:desc(e),by:desc(hit)});}} const q=document.querySelector('#query');const essential=Object.fromEntries(['#query','#mobile-menu','.identity','#guided-object','#guided-action','#fine-type','#amount','#fine-out'].filter(x=>document.querySelector(x)).map(x=>{const e=document.querySelector(x);const r=rect(e);return [x,{shown:shown(e),width:Math.round(r.w),height:Math.round(r.h)}]}));return {width:W,height:H,scrollWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,contrast:document.documentElement.dataset.contrast,headerHeight:Math.round(rect(hdr).h),sticky:getComputedStyle(hdr).position==='sticky',queryVisible:shown(q),queryWidth:Math.round(rect(q).w),rawlineLoaded:document.fonts.check('400 16px Rawline')&&[...document.fonts].some(f=>f.family==='Rawline'&&f.status==='loaded'),direct:shown(document.querySelector('.direct-nav')),essential,horizontal:horizontal.slice(0,50),covered:covered.slice(0,50),zeroSize:hidden.slice(0,50)};}'''
def install_context(browser,w,h,theme,base,phase,js=True):
    c=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,color_scheme='dark' if theme=='dark' else 'light',reduced_motion='reduce',service_workers='block',java_script_enabled=js)
    if js:c.add_init_script('localStorage.setItem("bd:theme",'+json.dumps(json.dumps('dark' if theme=='dark' else 'light'))+');localStorage.setItem("bd:contrast",'+json.dumps('true' if theme=='contrast' else 'false')+');')
    # Tests do not browse external sources or send user data. Normal site uses local assets only.
    c.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
    page=c.new_page();page.set_default_timeout(6000)
    page.on('pageerror',lambda e:report['errors'].append({'phase':phase,'kind':'pageerror','message':str(e),'url':page.url}))
    page.on('console',lambda m:report['errors'].append({'phase':phase,'kind':'console.error','message':m.text,'url':page.url}) if m.type=='error' else None)
    return c,page
def goto(page,url):
    res=page.goto(url,wait_until='load',timeout=18000)
    if not res or not res.ok:raise RuntimeError(f'HTTP {url}: {res.status if res else None}')
    page.locator('h1').wait_for(state='visible');page.evaluate('document.fonts.ready');page.wait_for_timeout(120)
def visual(browser,base,phase,sizes):
    for w,h in sizes:
        for theme in THEMES:
            c,page=install_context(browser,w,h,theme,base,phase)
            try:
                for name,path in ROUTES.items():
                    goto(page,base+path)
                    perf=page.evaluate('''() => {const n=performance.getEntriesByType('navigation')[0];const r=performance.getEntriesByType('resource');const p=performance.getEntriesByType('paint');return {domContentLoaded_ms:n?.domContentLoadedEventEnd??null,load_ms:n?.loadEventEnd??null,firstContentfulPaint_ms:p.find(x=>x.name==='first-contentful-paint')?.startTime??null,resourceCount:r.length,transferBytes:(n?.transferSize||0)+r.reduce((sum,x)=>sum+x.transferSize,0),decodedBytes:(n?.decodedBodySize||0)+r.reduce((sum,x)=>sum+x.decodedBodySize,0),lawDataLoaded:r.some(x=>x.name.endsWith('/data/laws.js'))}}''')
                    report['performance'].append({'route':path,'viewport':[w,h],'theme':theme,**perf})
                    if name=='multas':page.locator('#fine-type').wait_for(state='visible')
                    if name=='pesquisa':
                        initial=page.evaluate(JS);initial_img=f'{phase}-{name}-initial-{w}x{h}-{theme}.png';page.screenshot(path=str(OUT/initial_img),animations='disabled')
                        report['records'].append({'phase':phase,'route':path,'state':'initial','viewport':[w,h],'requested_theme':theme,'screenshot':initial_img,**initial})
                        if initial['scrollWidth']>initial['width']+1:check(f'initial overflow {phase} {w}x{h} {theme}',lambda: (_ for _ in ()).throw(AssertionError(initial)))
                        if initial['covered'] or initial['horizontal'] or initial['zeroSize']:review(f'initial candidates {phase} {w}x{h} {theme}',initial['covered']+initial['horizontal']+initial['zeroSize'])
                        page.locator('#guided-study summary').click()
                        page.locator('#guided-object').select_option('software')
                        page.locator('#guided-study button[type=submit]').click()
                    metrics=page.evaluate(JS);img=f'{phase}-{name}-{w}x{h}-{theme}.png';page.screenshot(path=str(OUT/img),animations='disabled')
                    rec={'phase':phase,'route':path,'state':'after-guided' if name=='pesquisa' else 'initial','viewport':[w,h],'requested_theme':theme,'screenshot':img,**metrics};report['records'].append(rec)
                    def layout():
                        assert metrics['scrollWidth']<=metrics['width']+1,metrics
                        assert metrics['queryVisible'] and metrics['queryWidth']>=100,metrics
                        assert metrics['theme']==('dark' if theme=='dark' else 'light') and metrics['contrast']==str(theme=='contrast').lower(),metrics
                        assert metrics['direct']==(w>=1024),metrics
                        needed=['#query','#mobile-menu','.identity']+(['#guided-object','#guided-action'] if name=='pesquisa' else ['#fine-type','#amount','#fine-out'] if name=='multas' else [])
                        for key in needed:assert metrics['essential'].get(key,{}).get('shown') and metrics['essential'][key]['width']>0, (key,metrics)
                        assert not any(x['element'] in ('#query','#mobile-menu','#fine-type','#amount','#guided-object','#guided-action') for x in metrics['covered']),metrics
                    if phase=='EDITORIAL':
                        check(f'layout {name} {w}x{h} {theme}',layout)
                        if metrics['covered'] or metrics['horizontal'] or metrics['zeroSize']:review(f'candidates {name} {w}x{h} {theme}',metrics['covered']+metrics['horizontal']+metrics['zeroSize'])
                    print(phase,name,w,h,theme,flush=True)
            finally:c.close()
def journeys(browser,base):
    from playwright.sync_api import expect
    c,p=install_context(browser,1440,900,'light',base,'EDITORIAL-journey')
    def menu():
        goto(p,base+'temas/software/protecao/index.html');expect(p.locator('.direct-nav a')).to_have_count(5);expect(p.locator('.direct-nav')).to_be_visible();p.locator('#mobile-menu').click();expect(p.locator('#navigation-panel')).to_be_visible();p.keyboard.press('Escape');expect(p.locator('#mobile-menu')).to_be_focused();p.set_viewport_size({'width':390,'height':844});expect(p.locator('.direct-nav')).to_be_hidden();p.evaluate('scrollTo(0,500)');expect(p.locator('#query')).to_be_in_viewport();p.locator('#mobile-menu').click();expect(p.locator('.nav-task-primary').first).to_be_visible();p.keyboard.press('Escape');expect(p.locator('#mobile-menu')).to_be_focused();p.set_viewport_size({'width':568,'height':320});assert p.evaluate('getComputedStyle(document.querySelector(".site-header")).position')!='sticky'
    check('menu desktop/mobile, Escape, foco, paisagem',menu)
    def anchor():
        p.set_viewport_size({'width':390,'height':844});goto(p,base+'temas/software/protecao/index.html');p.locator('.section-index summary').click();p.locator('.section-index a[href="#fontes"]').click();expect(p.locator('#fontes')).to_be_focused();assert p.url.endswith('#fontes');assert p.evaluate('document.querySelector("#fontes").getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom-2');p.reload();expect(p.locator('#fontes')).to_be_in_viewport()
    check('índice, âncora, foco e refresh',anchor)
    def guide():
        goto(p,base+'busca/index.html#guided-study');expect(p.locator('#guided-study form')).to_be_visible();p.locator('#guided-object').select_option('software');v=p.locator('#guided-action').input_value();p.locator('#guided-study button[type=submit]').click();expect(p.locator('#guided-result')).to_contain_text('Leitura educacional experimental');p.get_by_role('link',name='Ler seção completa').click();p.go_back();expect(p.locator('#guided-object')).to_have_value('software');expect(p.locator('#guided-action')).to_have_value(v);expect(p.locator('#guided-result')).to_contain_text('Leitura educacional experimental')
    check('consulta guiada e retorno',guide)
    def fine():
        goto(p,base+'ferramentas/multas/index.html');p.locator('#fine-type').select_option('lgpd');p.locator('#amount').fill('1000000');expect(p.locator('#fine-out')).to_contain_text('20.000,00');p.locator('#amount').fill('abc');expect(p.locator('#amount-error')).not_to_be_empty();expect(p.locator('#amount')).to_have_attribute('aria-invalid','true');p.locator('#amount').fill('1000000');expect(p.locator('#fine-out')).to_contain_text('20.000,00')
    check('simulador, entrada inválida, recuperação',fine)
    def keyboard():
        goto(p,base+'index.html');p.keyboard.press('Tab');expect(p.locator('.skip')).to_be_focused();p.keyboard.press('Enter');expect(p.locator('#main')).to_be_focused();p.keyboard.press('Tab');assert p.evaluate('document.activeElement!==document.body')
    check('teclado, skip link, foco',keyboard)
    def chat_preview():
        goto(p,base+'assistente/index.html');p.locator('[data-chat-consent]').check();p.locator('#chat-question').fill('Qual o prazo de proteção do software?');p.locator('#chat-question').press('Control+Enter');expect(p.locator('.ld-chat-message[data-role=assistant]')).to_be_visible(timeout=15000);expect(p.locator('.ld-chat-status')).to_contain_text('Nenhuma resposta generativa');p.screenshot(path=str(OUT/'EDITORIAL-chat-preview.png'));p.locator('[data-chat-clear]').click();expect(p.locator('.ld-chat-message')).to_have_count(0)
    check('chat: recuperação local sem chamada externa, nova conversa',chat_preview)
    def consent_and_scroll():
        goto(p,base+'index.html');p.locator('[data-chat-consent]').check();p.locator('#chat-question').fill('Qual o prazo de proteção do software?');p.locator('.ld-chat-form button[type=submit]').scroll_into_view_if_needed();before=p.evaluate('scrollY');assert before>300
        p.locator('.ld-chat-form button[type=submit]').click();expect(p.locator('.ld-chat-message[data-role=assistant]')).to_be_visible(timeout=15000);assert p.evaluate('scrollY')>250,'Envio retornou ao topo'
        goto(p,base+'assistente/index.html');expect(p.locator('[data-chat-consent]')).to_be_checked();p.locator('[data-chat-clear]').click();expect(p.locator('[data-chat-consent]')).to_be_checked();p.locator('[data-chat-consent]').uncheck();expect(p.locator('.ld-chat-form button[type=submit]')).to_be_disabled();p.reload();expect(p.locator('[data-chat-consent]')).not_to_be_checked()
    check('consentimento entre páginas, revogação e rolagem após envio',consent_and_scroll)
    def sliding_history_browser():
        p.set_viewport_size({'width':390,'height':844});goto(p,base+'assistente/index.html');p.locator('[data-chat-consent]').check();calls=[]
        def simulate(route):
            data=route.request.post_data_json;calls.append(data)
            route.fulfill(status=200,content_type='application/json',body=json.dumps({'mode':'groq','basis':'general','answer':'## Resposta\n'+('Texto integral. '*150)+'\n---\n- A\n  - B','readings':[]}))
        p.route('**/api/chat',simulate)
        try:
            for n in range(1,8):
                p.locator('#chat-question').fill('Pergunta '+str(n));p.locator('#chat-question').press('Control+Enter');expect(p.locator('#chat-question')).to_have_value('');expect(p.locator('.ld-chat-message[data-role=assistant]')).to_have_count(min(n,5))
            assert [x['question'] for x in calls[-1]['history']]==['Pergunta '+str(n) for n in range(2,7)]
            assert all(len(x['answer'])>1600 for x in calls[-1]['history']);expect(p.locator('.ld-chat-message[data-role=user]').first).to_contain_text('Pergunta 3');expect(p.locator('.ld-chat-content hr').first).to_be_visible();expect(p.locator('.ld-composer-head [data-chat-clear]')).to_be_visible();assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1')
            p.screenshot(path=str(OUT/'EDITORIAL-chat-5-pares-mobile.png'),full_page=True)
        finally:p.unroute('**/api/chat',simulate)
    check('janela de 5 pares completos e Markdown mobile (respostas simuladas)',sliding_history_browser)
    def compare_mobile():
        p.set_viewport_size({'width':320,'height':800});goto(p,base+'ferramentas/comparar/index.html');expect(p.locator('[data-compare-row]:visible')).to_have_count(6)
        for i in (0,1,3,5):p.locator(f'[data-compare-pick="{i}"]').uncheck()
        expect(p.locator('[data-compare-row]:visible')).to_have_count(2);expect(p.locator('#compare-count')).to_contain_text('2 de 6');assert p.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1')
        for i in (2,4):p.locator(f'[data-compare-pick="{i}"]').uncheck()
        expect(p.locator('#compare-empty')).to_be_visible();expect(p.locator('#compare-table')).to_be_hidden();p.locator('#compare-all').click();expect(p.locator('[data-compare-row]:visible')).to_have_count(6)
    check('comparação de modalidades: seleção, vazio, restauração e reflow mobile',compare_mobile)


    def search_options():
        for width,height in [(390,844),(1440,900)]:
            p.set_viewport_size({'width':width,'height':height});goto(p,base+'temas/index.html');p.evaluate('scrollTo(0,500)');p.wait_for_timeout(350);before=p.evaluate('scrollY');assert before>100
            p.locator('#search-options-toggle').click();expect(p.locator('#search-options')).to_be_visible();assert abs(p.evaluate('scrollY')-before)<=24,'Abrir opções deslocou a página'
            p.locator('#header-guided-study summary').click();p.locator('#header-guided-object').select_option('software');p.locator('#header-guided-form button').click();expect(p.locator('#header-guided-result a')).to_be_visible();p.locator('#header-guided-result a').click();expect(p.locator('#guided-object')).to_have_value('software');expect(p.locator('#guided-result')).to_contain_text('Leitura educacional experimental')
            goto(p,base+'temas/index.html');p.locator('#search-options-toggle').click();p.locator('#header-long-study summary').click();p.locator('#header-long-query').fill('Qual o prazo de proteção do software?');p.locator('#header-long-form button').click();expect(p.locator('#query-edit')).to_have_value('Qual o prazo de proteção do software?');assert 'Qual' not in p.url
    check('pesquisa global: opções, consulta guiada e editor longo',search_options)
    def dialog_scroll():
        p.set_viewport_size({'width':390,'height':844});goto(p,base+'temas/software/protecao/index.html');a=p.locator('a[data-term]').first
        if a.count():
            a.scroll_into_view_if_needed();before=p.evaluate('scrollY');a.click();expect(p.locator('.ld-term-dialog')).to_be_visible();p.locator('.ld-term-dialog button').click();expect(p.locator('.ld-term-dialog')).to_be_hidden();assert abs(p.evaluate('scrollY')-before)<=32,'Fechar glossário mudou a posição'
        goto(p,base+'espaco/index.html');dialog=p.locator('.ld-term-dialog');
        if dialog.count() and dialog.is_visible():dialog.get_by_role('button',name='Entendi').click();assert p.evaluate('scrollY')<40
        p.locator('#clear-all').scroll_into_view_if_needed();before=p.evaluate('scrollY');p.locator('#clear-all').click();p.locator('#clear-dialog button[value=cancel]').click();assert abs(p.evaluate('scrollY')-before)<=32,'Cancelar diálogo mudou a posição'
    check('diálogos: fechar, cancelar e manter a posição',dialog_scroll)
    def catalogue():
        for w,h in [(390,844),(1440,900)]:
            p.set_viewport_size({'width':w,'height':h});goto(p,base+'legislacao/index.html')
            expect(p.locator('#filter-total')).to_contain_text('97 publicações')
            p.locator('#local-filter').fill('9609');p.locator('#source-kind').select_option('lei');p.locator('#source-topic').select_option('software')
            expect(p.locator('#fonte-soft')).to_be_visible();expect(p.locator('#fonte-lgpd')).to_be_hidden()
            p.locator('#local-filter').fill('Câmara');expect(p.locator('#fonte-soft_camara')).to_be_visible();expect(p.locator('#fonte-soft')).to_be_visible()
            p.locator('#local-filter').fill('zzzz-inexistente');expect(p.locator('#filter-total')).to_contain_text('Nenhuma correspondência')
            p.locator('#filter-reset').click();expect(p.locator('#filter-total')).to_contain_text('97 publicações');expect(p.locator('#local-filter')).to_be_focused()
            p.locator('#local-filter').fill('zzzz-inexistente');p.locator('.ld-catalog-quick a[href="#fonte-soft"]').click();expect(p.locator('#fonte-soft')).to_be_in_viewport();assert p.url.endswith('#fonte-soft')
            p.locator('#fonte-soft .ld-law-cta').click();expect(p.locator('#pontos-lei')).to_be_visible();expect(p.locator('#exemplo-lei')).to_be_visible();expect(p.locator('#fonte-oficial')).to_be_visible()
            p.go_back();expect(p.locator('#fonte-soft')).to_be_visible()
        goto(p,base+'legislacao/soft/index.html?art=2');expect(p.locator('#law-2')).to_be_in_viewport();expect(p.locator('#law-filter')).to_have_value('2')
        assert p.evaluate('document.querySelector("#law-2").getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom-2')
    check('catálogo: número, assunto, versões, vazio, reset, links profundos e leitor',catalogue)
    def editorial_search():
        goto(p,base+'index.html');p.locator('#home-query').fill('Quais são meus direitos na LGPD?');p.locator('#home-search button').click();expect(p.locator('#query-edit')).to_have_value('Quais são meus direitos na LGPD?');assert 'Quais' not in p.url
        goto(p,base+'legislacao/lgpd/index.html');assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/data/laws.js'))");expect(p.locator('#resumo-lei')).to_be_visible();p.locator('#load-law-reader').click();expect(p.locator('#law-filter')).to_be_visible();expect(p.locator('#law-reader-status')).to_contain_text('carregada');p.locator('[data-chat-prompt]').first.click();expect(p.locator('#chat-question')).to_have_value('Explique esta norma em palavras simples.')
        goto(p,base+'glossario/index.html#termo-6');expect(p.locator('.ld-term-dialog')).to_be_visible();p.locator('.ld-term-dialog button').click();expect(p.locator('.ld-term-dialog')).to_be_hidden()
    check('busca inicial, leitura sob demanda, pergunta contextual e glossário',editorial_search)
    c.close()
    def nojs():
        c,p=install_context(browser,320,800,'light',base,'EDITORIAL-nojs',False)
        try:
            goto(p,base+'index.html');expect(p.locator('#main-nav')).to_be_visible();expect(p.locator('#search-fallback')).to_be_visible();p.locator('#main-nav a[href$="temas/index.html"]').click();expect(p.locator('#all-chapters')).to_be_visible();goto(p,base+'legislacao/index.html');expect(p.locator('#fonte-soft')).to_be_visible();p.locator('#fonte-soft .ld-law-cta').click();expect(p.locator('#pontos-lei')).to_be_visible();expect(p.locator('#fonte-oficial a').first).to_be_visible()
        finally:c.close()
    check('navegação sem JavaScript',nojs)
    def header_footer():
        c=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference',service_workers='block')
        c.add_init_script('localStorage.setItem("bd:theme",'+json.dumps(json.dumps('light'))+');localStorage.setItem("bd:contrast","false");')
        c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
        page=c.new_page();page.on('pageerror',lambda e:report['errors'].append({'phase':'EDITORIAL-header','kind':'pageerror','message':str(e)}))
        try:
            for w,h in [(320,800),(768,900),(1024,768),(1440,900),(568,320)]:
                page.set_viewport_size({'width':w,'height':h});goto(page,base+'temas/software/protecao/index.html')
                expect(page.locator('#theme')).to_be_visible();expect(page.locator('.identity')).to_be_visible()
                assert page.locator('#mobile-menu').inner_text().strip()=='Explorar'
                assert page.evaluate('document.querySelector(".site-header").contains(document.querySelector("#back-top"))') is False
                assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1')
                assert page.evaluate('getComputedStyle(document.querySelector(".site-footer")).borderTopWidth === "2px" && getComputedStyle(document.querySelector(".site-footer")).borderLeftWidth === "0px"')
                page.locator('#mobile-menu').click();expect(page.locator('#navigation-panel')).to_be_visible();page.wait_for_timeout(250)
                assert not page.locator('#navigation-panel').evaluate('(e)=>e.inert')
                page.screenshot(path=str(OUT/f'EDITORIAL-header-open-{w}x{h}.png'),animations='disabled')
                page.keyboard.press('Escape');expect(page.locator('#navigation-panel')).to_be_hidden();expect(page.locator('#mobile-menu')).to_be_focused()
                page.evaluate('scrollTo(0,800)');page.wait_for_timeout(350)
                assert page.evaluate('document.querySelector("#back-top").hidden === false')
                page.screenshot(path=str(OUT/f'EDITORIAL-header-scroll-{w}x{h}.png'),animations='disabled')
                page.evaluate('scrollTo(0,document.body.scrollHeight)');page.wait_for_timeout(250)
                assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1')
                assert page.evaluate('(() => {const t=document.querySelector("#back-top"),f=document.querySelector(".site-footer");return getComputedStyle(t).visibility==="hidden" || t.hidden || t.getBoundingClientRect().bottom <= f.getBoundingClientRect().top-10})()');page.screenshot(path=str(OUT/f'EDITORIAL-footer-{w}x{h}.png'),animations='disabled')
        finally:c.close()
    check('EDITORIAL marca, rodape, menu animado, topo e layout em cinco tamanhos',header_footer)
try:
    from playwright.sync_api import sync_playwright
    report['playwright']=importlib.metadata.version('playwright')
    rr=roots();bases={}
    for phase,root in rr.items():
        public=root/'dist' if (root/'dist').is_dir() else root
        report['builds'][phase]={'build':(public/'sw-version.txt').read_text().splitlines()[0],'css_sha256':sha(public/'assets/tailwind.css'),'css_header':(public/'assets/tailwind.css').read_text()[:180]};bases[phase]=serve(root)
    with sync_playwright() as pw:
        btype,kw,label=pick(pw);report['browser']={'selected':label};print('Navegador:',label,'(perfil temporário, sem instalação)',flush=True);b=btype.launch(headless=not A.headed,**kw);report['browser']['version']=b.version
        try:
            sizes=[(390,844),(1440,900)] if A.quick else SIZES+([(w,900) for w in (360,375,414,480,540,820,850,1280,1920)] if A.full else [])
            # Probe current build before spending time on baselines. Stop on administrative policy.
            c,p=install_context(b,390,844,'light',bases['EDITORIAL'],'EDITORIAL-probe');goto(p,bases['EDITORIAL']+'index.html');c.close()
            for phase,base in bases.items():visual(b,base,phase,sizes)
            journeys(b,bases['EDITORIAL'])
        finally:b.close()
except Exception as e:
    report['blocked']=f'{type(e).__name__}: {e}';print(report['blocked'],flush=True)
finally:
    for s in servers:
        s.terminate()
        try:s.wait(timeout=8)
        except subprocess.TimeoutExpired:s.kill();s.wait()
    temp.cleanup();report['finished_utc']=datetime.now(timezone.utc).isoformat()
    report['summary']={'screenshots':len(report['records']),'passed':sum(x['status']=='pass' for x in report['checks']),'failed':sum(x['status']=='fail' for x in report['checks']),'errors':len(report['errors']),'review_candidates':sum(x['status']=='review' for x in report['checks']),'review_required':True}
    (OUT/'performance.json').write_text(json.dumps({'conditions':'Service Worker bloqueado, contextos temporários; cache HTTP pode ser reutilizado dentro da matriz. Não são dados de campo.', 'records':report['performance']},ensure_ascii=False,indent=2),encoding='utf8')
    (OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    keys=['phase','route','state','viewport','requested_theme','screenshot','width','height','scrollWidth','theme','contrast','headerHeight','sticky','queryVisible','queryWidth','rawlineLoaded','direct','essential','horizontal','covered','zeroSize']
    with (OUT/'layouts.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=keys,extrasaction='ignore');w.writeheader();w.writerows(report['records'])
    with (OUT/'checks.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=['name','status','detail']);w.writeheader();w.writerows(report['checks'])
    (OUT/'LEIA-ME.txt').write_text('Resultados automatizados não aprovam WQF. covered/horizontal/zeroSize são candidatos à inspeção manual; não garantem ausência de sobreposição. Ver roteiro manual.\n',encoding='utf-8')
    manual=ROOT/'docs/manual/VALIDACAO.md'
    if manual.is_file():(OUT/'VALIDACAO-EDITORIAL.md').write_bytes(manual.read_bytes())
    archive=OUT.with_suffix('.zip')
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
        for file in OUT.rglob('*'):
            if file.is_file():z.write(file,file.relative_to(OUT))
    print('Evidências:',archive,report['summary'],flush=True)
if report['blocked'] or report['errors'] or report['summary']['failed']:sys.exit(1)
