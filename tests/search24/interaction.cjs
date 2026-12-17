'use strict';
/* Laboratório reprodutível, servidor de loopback, sem SW ou dados de público. */
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const app=path.resolve(process.argv[2]||'.'), runs=Number(process.argv[3]||18);
assert(runs>=6&&runs<=40);
const version=fs.readFileSync(path.join(app,'dist/sw-version.txt'),'utf8').split('\n')[0];
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:app});
const url=new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(d.toString().trim()));server.once('error',fail);server.once('exit',code=>fail(Error('servidor: '+code)));});
const pairs=[
 ['patente','direitos do titular'],
 ['domínio público','registro de marca'],
 ['desenho industrial','programa de computador'],
 ['indicação geográfica','dados pessoais'],
 ['multa LGPD','licenças de software'],
 ['direitos autorais','agentes de tratamento'],
];
let browser;
const perc=(data,p)=>+([...data].sort((a,b)=>a-b)[Math.ceil(data.length*p)-1]).toFixed(3);
const stats=data=>({n:data.length,p50:perc(data,.5),p95:perc(data,.95),min:Math.min(...data),max:Math.max(...data)});
async function run(){
 const base=await url;
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const cfg={serviceWorkers:'block',viewport:{width:390,height:844},reducedMotion:'reduce'};
 const logs=[];
 for(let i=0;i<runs;i++){
  const context=await browser.newContext(cfg);
  const page=await context.newPage();
  const t=await context.newCDPSession(page);
  await t.send('Performance.enable');
  const mem=async()=> (await t.send('Performance.getMetrics')).metrics.find(x=>x.name==='JSHeapUsedSize')?.value;
  const local=new URL(base).origin, outside=[], sentQuery=[], errors=[];
  page.on('request',r=>{
   const u=new URL(r.url());
   if(u.origin!==local&&!u.protocol.startsWith('data'))outside.push(u.origin);
   if(u.searchParams.has('q'))sentQuery.push(u.pathname);
  });
  page.on('pageerror',e=>errors.push(e.message));
  const res=await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});
  assert.equal(res.status(),200);
  const q=page.locator('#query'), row=page.locator('#suggest-list .suggest-row').first();
  await q.focus();await q.fill('pa');await page.waitForTimeout(155);
  assert(await page.locator('#suggest-pop').isHidden(),'sugestão com menos de três letras');
  const heapBefore=await mem();
  const entries=[];
  for(const [j,query] of pairs[i%pairs.length].entries()){
   const begin=performance.now();await q.fill(query);await row.waitFor({state:'visible',timeout:6000});
   const ms=performance.now()-begin;
   assert(await page.locator('#suggest-list .suggest-row').count()<=10);
   await q.press('ArrowDown');assert(await q.getAttribute('aria-activedescendant'),'combobox sem opção ativa');
   entries.push({query,temperature:j?'quente':'fria',ms:+ms.toFixed(3)});
   await q.press('Escape');assert(await page.locator('#suggest-pop').isHidden());
  }
  const heapAfter=await mem();
  const bytes=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/\/(?:data\/search(?:[-\w]*\.js|[-\w]*\.json)|assets\/search\.js)(?:\?.*)?$/.test(r.name))
    .map(r=>({name:new URL(r.name).pathname,wire:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize})));
  const beforeSubmit=performance.now();await q.press('Enter');
  await page.locator('.result-card').first().waitFor({state:'visible',timeout:6000});
  const submitMS=+(performance.now()-beforeSubmit).toFixed(3);
  assert(new URL(page.url()).hash.includes('q='));
  const filter=page.locator('#search-category'), opts=await filter.locator('option').allTextContents();
  assert(opts.length>1,'categorias ausentes');
  const startFilter=performance.now();
  await filter.selectOption({label:opts[1]});
  await page.locator('.result-card').first().waitFor({state:'visible',timeout:6000});
  const filterMS=+(performance.now()-startFilter).toFixed(3);
  assert.deepEqual(outside,[]);assert.deepEqual(sentQuery,[]);assert.deepEqual(errors,[]);
  logs.push({trial:i+1,entries,submitMS,filterMS,hasHeap:heapAfter!==undefined&&heapBefore!==undefined,heapDelta:heapAfter!==undefined&&heapBefore!==undefined?heapAfter-heapBefore:null,bytes});
  await context.close();
 }
 const summary={suggestion_cold_ms:stats(logs.map(r=>r.entries[0].ms)),suggestion_warm_ms:stats(logs.map(r=>r.entries[1].ms)),submit_first_ms:stats(logs.map(r=>r.submitMS)),filter_first_ms:stats(logs.map(r=>r.filterMS))};
 const mem=logs.filter(r=>r.hasHeap).map(r=>r.heapDelta);
 if(mem.length)summary.approx_renderer_JS_heap_delta_bytes=stats(mem);
 for(const key of ['wire','encoded','decoded']){
   const s=logs.map(r=>r.bytes.reduce((a,b)=>a+b[key],0));
   if(s.some(x=>x>0))summary['observed_search_'+key+'_bytes']=stats(s);
 }
 console.log(JSON.stringify({version,browser:browser.version(),environment:process.platform+'/'+process.arch,config:cfg,summary,trials:logs,limitations:'Transferência local do índice/JS observada pelo Resource Timing; worker e outros scripts fora do filtro não entram. Delta de heap JS do renderer inclui DOM/GC/outros processos da página; não é RSS nem pico WASM. Latência Playwright inclui debounce/seletores; não INP.'},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill()});
