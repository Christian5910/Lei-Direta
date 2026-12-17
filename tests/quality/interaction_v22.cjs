/* Laboratory interactions and text spacing: no analytics or visitor data. */
const fs=require('node:fs'),{spawn}=require('node:child_process'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const root=require('node:path').resolve(process.argv[2]||'.');
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:root});
const url=new Promise(ok=>server.stdout.once('data',d=>ok(d.toString().trim())));
let browser;
async function run(){
 const base=await url;
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const cfg={serviceWorkers:'block',viewport:{width:390,height:800}};
 const sample=[];
 for(let run=0;run<5;run++){
  const context=await browser.newContext(cfg);
  const page=await context.newPage();
  await page.goto(base+'index.html');
  const q=page.locator('#query');await q.focus();
  for(const [temperature,query] of [['cold','patente'],['warm','licença de software']]){
   const start=Date.now();await q.fill(query);
   await page.locator('#suggest-list .suggest-row').first().waitFor();
   sample.push({temperature,elapsed_ms:Date.now()-start});
   await q.press('Escape');await page.locator('#suggest-pop').waitFor({state:'hidden'});
  }
  await context.close();
 }
 const context=await browser.newContext(cfg);
 const page=await context.newPage();
 const reflow=[];
 for(const route of ['index.html','temas/lgpd/direitos/index.html','ferramentas/casos/index.html','ferramentas/multas/index.html','espaco/index.html']){
  await page.setViewportSize({width:320,height:900});await page.goto(base+route);
  await page.evaluate(()=>{
   const s=document.documentElement.style;
   s.setProperty('--qa','1');
   for(const el of document.querySelectorAll('main p,main label,main li,main h1,main h2')){
    el.style.lineHeight='1.5';el.style.letterSpacing='.12em';el.style.wordSpacing='.16em';
    if(el.tagName==='P')el.style.marginBlockEnd='2em';
   }
  });
  const sw=await page.evaluate(()=>document.documentElement.scrollWidth); reflow.push({route,width:320,scrollWidth:sw});
 }
 const print=await browser.newContext({serviceWorkers:'block'});
 const p=await print.newPage();await p.goto(base+'temas/lgpd/direitos/index.html');await p.emulateMedia({media:'print'});
 assert(await p.locator('.site-header').isHidden()&&await p.locator('.source-panel').isVisible());
 console.log(JSON.stringify({browser:browser.version(),sample,reflow,print:'artigo e fontes visíveis; cabeçalho de navegação oculto'},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill()});
