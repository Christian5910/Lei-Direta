/* Test tooling is not loaded by the site. Run with playwright + axe-core in NODE_PATH. */
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const assert=require('node:assert/strict');
const target=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'docs/quality/evidence');
const driver=process.env.QUALITY_BROWSER||'chromium';
const executablePath=process.env.PORTAL_CHROMIUM;
const PAGES={home:'index.html',chapter:'temas/lgpd/index.html',reading:'temas/lgpd/direitos/index.html',gloss:'glossario/index.html',laws:'legislacao/lgpd/index.html',results:'busca/index.html#q=Como+pedir+acesso+aos+meus+dados',tools:'ferramentas/index.html',fine:'ferramentas/multas/index.html',compare:'ferramentas/comparar/index.html',case:'ferramentas/casos/index.html',space:'espaco/index.html',about:'sobre/index.html'};
const widths=[320,375,390,540,768,1024,1280,1440,1920],captures={home:[390,1440],chapter:[768],reading:[390,1440],results:[390,1440],fine:[390,1440]};
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:target,stdio:['ignore','pipe','ignore']});
const base=new Promise((res,rej)=>{server.stdout.once('data',d=>res(d.toString().trim()));server.once('exit',code=>rej(new Error('Abrir servidor: '+code)));});
const types=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
const report={date:new Date().toISOString(),pages:{},axe:[],snapshots:[],errors:[],network:{},performance:[]};
let browser;
async function main(){
  const url=await base;
  fs.mkdirSync(out,{recursive:true});
  browser=await {chromium,firefox,webkit}[driver].launch(driver==='chromium'?{executablePath,args:['--no-sandbox','--disable-dev-shm-usage']}:undefined);
  report.browser=driver+' '+browser.version();report.dateRelease=fs.readFileSync(path.join(target,'sw-version.txt'),'utf8').split('\n')[0];
  const ctx=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage();
  page.on('pageerror',e=>report.errors.push({url:page.url().replace(url,''),message:e.message}));
  page.on('request',r=>{if(!r.url().startsWith(url))report.errors.push({external:r.url()});});
  for(const [label,route] of Object.entries(PAGES)){
    report.pages[label]=[];
    for(const width of (driver==='chromium'?widths:[320,768,1440])){
      await page.setViewportSize({width,height:width<600?844:900});
      await page.goto("about:blank");const resp=await page.goto(url+route);
      assert([200,304].includes(resp.status()),route+': '+resp.status());
      if(label==='results')await page.locator('.result-card').first().waitFor();
      const d=await page.evaluate(()=>{
        const x=document.querySelector('#query'),b=document.querySelector('.search-submit');
        const dims=el=>el?.getBoundingClientRect()?.toJSON();
        return {vw:innerWidth,sw:document.documentElement.scrollWidth,
          firstSection:Math.round(document.querySelector('.hero + section')?.getBoundingClientRect().top||0),
          header:dims(document.querySelector('.site-header'))?.height,
          input:Math.round(dims(x).width),searchButton:Math.round(dims(b).width),
          panel:dims(document.querySelector('.reading-grid'))?.width||0,k:!!document.querySelector('.local-nav'),
          headline:document.querySelector('h1')?.innerText, h1:document.querySelectorAll('h1').length};
      });
      report.pages[label].push({...d,width});
      if(driver==='chromium'&&captures[label]?.includes(width)){
        const file=label+'-'+width+'.png';await page.screenshot({path:path.join(out,file),animations:'disabled'});
        report.snapshots.push(file);
      }
    }
  }
  for(const {label,mode,width,popup} of [
    ...Object.keys(PAGES).map(label=>({label,mode:'light',width:1440})),
    {label:'home',mode:'dark',width:390},{label:'reading',mode:'dark',width:390},
    {label:'fine',mode:'dark',width:390},{label:'home',mode:'contrast',width:320},
    {label:'home',mode:'light',width:390,popup:'zqwertyuiop'},{label:'home',mode:'light',width:390,popup:'patente'}
  ]){
    await page.setViewportSize({width,height:844});await page.goto('about:blank');await page.goto(url+PAGES[label]);
    if(label==='results')await page.locator('.result-card').first().waitFor();
    if(mode==='dark')await page.locator('#theme').click();
    if(mode==='contrast')await page.locator('#contrast').click();
    if(popup){await page.locator('#query').fill(popup);await page.locator('#suggest-pop').waitFor();}
    // CSP-safe: evaluate axe text in the browser test realm, never in production.
    if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'));
    const axe=await page.evaluate(tags=>window.axe.run({runOnly:{type:'tag',values:tags}}),types);
    const brief=n=>({id:n.id,impact:n.impact,nodes:n.nodes.map(x=>({target:x.target,summary:x.failureSummary}))});
    report.axe.push({label,width,mode,popup,pass:axe.passes.length,violations:axe.violations.map(brief),incomplete:axe.incomplete.map(n=>({id:n.id,count:n.nodes.length}))});
    if(mode!=='light'&&captures[label]?.includes(width)){
      const file=`${label}-${width}-${mode}.png`;await page.screenshot({path:path.join(out,file),animations:'disabled'});report.snapshots.push(file);
    }
    if(mode==='dark')await page.locator('#theme').click();
    if(mode==='contrast')await page.locator('#contrast').click();
  }
  // New review surface: real keyboard focus and accessibility checks in
  // disposable rendered states, separate from the original viewport matrix.
  report.review=[];
  for(const [width,mode] of [[320,'contrast'],[390,'dark'],[1920,'light']]){
    await page.setViewportSize({width,height:844});
    const probe='Como proteger o código e as imagens de um site fictício?';
    await page.goto(url+'busca/index.html#'+new URLSearchParams({q:probe}).toString());
    await page.locator('#research-controls').waitFor();
    const reopen=page.locator('#query-review-toggle');
    if(!await reopen.isVisible())continue;
    if(mode==='dark')await page.locator('#theme').click();
    if(mode==='contrast')await page.locator('#contrast').click();
    await reopen.focus();await page.keyboard.press('Enter');
    const panel=page.locator('#query-review');
    await panel.waitFor();
    const initial=await page.evaluate(()=>document.activeElement.id);
    const inputs=await panel.locator('.review-objective textarea').count();
    const dims=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'));
    const axe=await page.evaluate(tags=>window.axe.run({runOnly:{type:'tag',values:tags}}),types);
    report.review.push({width,mode,focusOnHeading:initial==='query-review-heading',inputs,overflow:dims[1]>dims[0]+1,
      violations:axe.violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>n.target)}))});
    if(mode==='dark')await page.locator('#theme').click();
    if(mode==='contrast')await page.locator('#contrast').click();
  }
  // Real keyboard events, no screen reader. Do not use real visitor data.
  await page.setViewportSize({width:390,height:750});await page.goto(url+PAGES.home);
  await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').innerText(),'Ir ao conteúdo');
  await page.keyboard.press('Enter');
  const [skipFocus,skipTop,headerBottom]=await page.evaluate(()=>[document.activeElement.id,document.activeElement.getBoundingClientRect().top,document.querySelector('.site-header').getBoundingClientRect().bottom]);
  await page.locator('#query').focus();await page.keyboard.type('pa');await page.waitForTimeout(210);assert(await page.locator('#suggest-pop').isHidden());
  await page.keyboard.type('tente');await page.locator('[role=option]').first().waitFor();
  await page.keyboard.press('ArrowDown');
  assert(await page.locator('#query').getAttribute('aria-activedescendant'));
  await page.keyboard.press('Escape');assert(await page.locator('#suggest-pop').isHidden());
  assert.equal(await page.locator('#query').inputValue(),'patente');
  await page.keyboard.press('Enter');await page.locator('.result-card').first().waitFor();
  assert(new URL(page.url()).pathname.endsWith('/busca/index.html'));
  const editor=page.locator('#query-edit');
  if(await editor.count())assert.equal(await editor.inputValue(),'patente');
  report.resultNavigation={path:new URL(page.url()).pathname,queryInFragment:page.url().includes('#q=patente')};
  await page.goBack();assert(new URL(page.url()).pathname==='/index.html');
  report.keyboard={skipFocus,skipTop,headerBottom,combobox:true,back:true};
  for(const route of ['docs/STATUS.md','research/manifesto.json','data/knowledge.json','no-such-page/index.html']){
    const r=await ctx.request.get(url+route);report.network[route]=r.status();assert.equal(r.status(),404);
  }
  const headers=await ctx.request.get(url);
  report.headers=headers.headers();
  await ctx.close();
  if(driver==='chromium'){
    for(const [profile,throttle] of [['desktop',1],['mobile-controlled',4]])for(let i=0;i<5;i++){
      const c=await browser.newContext({serviceWorkers:'block',viewport:{width:throttle===1?1440:390,height:844}}),p=await c.newPage();
      const cdp=await c.newCDPSession(p);
      await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttle});
      if(throttle>1)await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:200000,uploadThroughput:93750});
      await c.addInitScript(()=>{
        window.__vitals={lcp:0,cls:0};
        new PerformanceObserver(l=>{window.__vitals.lcp=l.getEntries().at(-1)?.startTime||0;}).observe({type:'largest-contentful-paint',buffered:true});
        new PerformanceObserver(l=>{for(const entry of l.getEntries())if(!entry.hadRecentInput)window.__vitals.cls+=entry.value;}).observe({type:'layout-shift',buffered:true});
      });
      await p.goto(url+PAGES.home);await p.waitForFunction(()=>window.__vitals.lcp>0);await p.waitForTimeout(200);
      report.performance.push(await p.evaluate(profile=>{
        const resources=[performance.getEntriesByType('navigation')[0],...performance.getEntriesByType('resource')];
        return {profile,...window.__vitals,requests:resources.length,bodyBytes:resources.reduce((s,r)=>s+r.encodedBodySize,0)};
      },profile));await c.close();
    }
  }
  fs.writeFileSync(path.join(out,`audit-${driver}.json`),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({browser:report.browser,viewports:Object.values(report.pages).flat().length,overflow:Object.entries(report.pages).flatMap(([k,a])=>a.filter(x=>x.sw>x.vw+1).map(x=>[k,x.width,x.sw])),axe:report.axe.filter(x=>x.violations.length).map(x=>[x.label,x.mode,x.popup,x.violations.map(v=>v.id)]),errors:report.errors,keyboard:report.keyboard,review:report.review}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();});
