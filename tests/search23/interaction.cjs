'use strict';
/* Browser latency and keyboard journeys on comparable builds. Lab only. */
const fs=require('node:fs'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const app=path.resolve(process.argv[2]||'.');
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:app});
const url=new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(d.toString().trim()));server.once('error',fail);server.once('exit',code=>fail(Error('Servidor: '+code)));});
const pairs=[
 ['patente','direitos do titular'],
 ['domínio público','taxa de registro de marca'],
 ['desenho industrial','programa de computador'],
 ['indicação geográfica','lançamento de dados pessoais']
];
const agg=(x,p)=>+([...x].sort((a,b)=>a-b)[Math.ceil(p*x.length)-1]).toFixed(3);
let browser;
async function run(){
 const base=await url;
 const scope=new URL(base);
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const cfg={serviceWorkers:'block',viewport:{width:390,height:844},reducedMotion:'reduce'};
 const suggestions=[],fulllist=[],filtering=[];
 const tries=12;
 for(let i=0;i<tries;i++){
  const context=await browser.newContext(cfg);
  const page=await context.newPage();
  const outside=[], sentQuery=[];
  page.on('request',r=>{
   const u=new URL(r.url());
   if(u.origin!==scope.origin&&!u.protocol.startsWith('data'))outside.push(u.origin);
   if(u.searchParams.has('q'))sentQuery.push(u.pathname);
  });
  const p0=await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});assert.equal(p0.status(),200);
  const q=page.locator('#query'),row=page.locator('#suggest-list .suggest-row').first();
  await q.focus();
  await q.fill('pa');await page.waitForTimeout(155);
  assert(await page.locator('#suggest-pop').isHidden(),'Busca com menos de três letras');
  for(const [n,query] of pairs[i%pairs.length].entries()){
   const start=performance.now();await q.fill(query);await row.waitFor({state:'visible',timeout:5000});
   const wall=performance.now()-start;
   assert(await page.locator('#suggest-list .suggest-row').count()<=10);
   await q.press('ArrowDown');
   assert(await q.getAttribute('aria-activedescendant'));
   suggestions.push({run:i+1,temperature:n?'warm':'cold',query,wall_ms:+wall.toFixed(3)});
   await q.press('Escape');assert(await page.locator('#suggest-pop').isHidden());
  }
  const submit=performance.now();await q.press('Enter');
  await page.locator('.result-card').first().waitFor({state:'visible',timeout:5000});
  fulllist.push({run:i+1,wall_ms:+(performance.now()-submit).toFixed(3)});
  assert(new URL(page.url()).hash.includes('q='));
  const categories=await page.locator('#search-category option').allTextContents();
  assert(categories.length>1);
  const startFilter=performance.now();
  await page.locator('#search-category').selectOption({label:categories[1]});
  await page.locator('.result-card').first().waitFor({state:'visible',timeout:5000});
  filtering.push({run:i+1,wall_ms:+(performance.now()-startFilter).toFixed(3)});
  assert.deepEqual(outside,[],'Sem chamadas externas durante as buscas de laboratório');
  assert.deepEqual(sentQuery,[],'Pergunta não está na query string HTTP');
  await context.close();
 }
 const ms=(x)=>({n:x.length,p50_ms:agg(x,.5),p95_ms:agg(x,.95)});
 console.log(JSON.stringify({version:(fs.readFileSync(path.join(app,'dist/sw-version.txt'),'utf8').split('\n')[0]),browser:browser.version(),platform:process.platform+'/'+process.arch,viewport:cfg.viewport,scope:'Chrome headless, rede loopback, máquina única, software renderer; 12 contextos novos por build, sem Service Worker; latência observada através do Playwright (não INP).',
   summary:{suggestion_cold:ms(suggestions.filter(x=>x.temperature==='cold').map(x=>x.wall_ms)),suggestion_warm:ms(suggestions.filter(x=>x.temperature==='warm').map(x=>x.wall_ms)),submit_first_result:ms(fulllist.map(x=>x.wall_ms)),category_filter:ms(filtering.map(x=>x.wall_ms))},
   suggestions,fulllist,filtering},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();});
