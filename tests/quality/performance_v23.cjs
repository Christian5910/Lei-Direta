/* Compare same-browser real workflows. Lab only; not Lighthouse, field INP or timing guarantee. */
const fs=require('node:fs'), path=require('node:path');
const {spawn}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const target=path.resolve(process.argv[2]||'.'), out=process.argv[3];
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:target,stdio:['ignore','pipe','ignore']});
let browser;
(async()=>{
 const base=await new Promise((res,rej)=>{server.stdout.once('data',d=>res(d.toString().trim()));server.once('exit',c=>rej(Error('server '+c)));});
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const entries=[];
 for(const profile of ['desktop','mobile-4x'])for(let k=0;k<5;k++){
  const mobile=profile==='mobile-4x', c=await browser.newContext({viewport:{width:mobile?390:1440,height:844},serviceWorkers:'block'});
  const p=await c.newPage(),cdp=await c.newCDPSession(p),traffic=[];
  p.on('request',r=>{if(!r.url().startsWith(base))traffic.push(r.url());});
  await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(mobile){await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:200000,uploadThroughput:93750});}
  await c.addInitScript(()=>{
   const q=window.__ld={lcp:0,cls:0,tasks:[]};
   for(const [type,f] of [
      ['largest-contentful-paint',es=>q.lcp=es.at(-1)?.startTime||q.lcp],
      ['layout-shift',es=>{for(const x of es)if(!x.hadRecentInput)q.cls+=x.value;}],
      ['longtask',es=>q.tasks.push(...es.map(x=>[x.startTime,x.duration]))]])
    new PerformanceObserver(o=>f(o.getEntries())).observe({type,buffered:true});
  });
  await p.goto(base+'index.html');await p.waitForFunction(()=>window.__ld.lcp>0);await p.waitForTimeout(450);
  const nav=await p.evaluate(()=>{
   const {lcp,cls,tasks}=window.__ld,fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0;
   return {lcp,cls,fcp,msBlockingAbove50SinceFCP:tasks.filter(x=>x[0]>=fcp).reduce((a,x)=>a+Math.max(0,x[1]-50),0),
     sampleEndedAt:performance.now(),bytes:[performance.getEntriesByType('navigation')[0],...performance.getEntriesByType('resource')].reduce((s,x)=>s+x.encodedBodySize,0)};
  });
  const q=p.locator('#query');
  let st=performance.now();await q.fill('patente');await p.locator('#suggest-list .suggest-row').first().waitFor();const cold=performance.now()-st;
  await q.press('Escape');st=performance.now();await q.fill('cadastro lgpd');await p.locator('#suggest-list .suggest-row').first().waitFor();const warm=performance.now()-st;
  await q.press('Escape');await q.press('Enter');await p.locator('.result-card').first().waitFor();
  const selector=p.locator('#search-category');
  const option=await selector.locator('option').nth(1).getAttribute('value');
  st=performance.now();await selector.selectOption(option);await p.locator('.result-card').first().waitFor();const filter=performance.now()-st;
  await p.goto(base+'ferramentas/multas/index.html');
  st=performance.now();await p.locator('#amount').fill('2000,50');
  await p.waitForFunction(()=>document.querySelector('#fine-out').textContent.includes('40,01'));const form=performance.now()-st;
  assert.equal(traffic.length,0,traffic.join(','));
  entries.push({profile,nav,ms:{cold,warm,filter,form}});
  await c.close();
 }
 const data={build:fs.readFileSync(path.join(target,'sw-version.txt'),'utf8').split('\n')[0],browser:browser.version(),sample:'5 cold contexts/profile. No service worker. Lab blocking measured from first contentful paint to end of capture, not Lighthouse TBT or INP.',entries};
 if(out)fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n');else console.log(JSON.stringify(data,null,2));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill();});
