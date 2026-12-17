/* Real browser, synthetic input; not Lighthouse, field INP, or device validation.
   NODE_PATH points to Playwright. Arguments: baseline prototype output.json [repeats].
*/
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {spawn}=require('node:child_process'), {performance}=require('node:perf_hooks');
const {chromium}=require('playwright');
const {strict:assert}=require('node:assert');
const [baseline,candidate,out,samples='18']=process.argv.slice(2), n=Number(samples);
assert(baseline&&candidate&&out&&Number.isInteger(n)&&n>=4);
const engines={baseline:path.resolve(baseline),candidate:path.resolve(candidate)};
const pages=[
  'Tenho uma escola de idiomas online. Quero registrar a marca, proteger o material didático e coletar dados de alunos. Posso patentear meu método?',
  'Quero registrar a marca do site; proteger o código; conferir o uso de imagens de terceiros; limitar dados de alunos; estudar instalação de uma solução; ver se o método é patenteável; acompanhar o pedido de marca; documentar a autoria; calcular custos de registro; preparar licenças claras.',
  'Se não guardo dados de crianças no servidor, mas o vídeo incorporado envia informações ao fornecedor, quais cuidados devo considerar? Como registro o software e comprovo a autoria? Como comparo o custo de pedidos de marca e de software? Quero entender oposição de marca, renovação do registro e as provas que eu deveria guardar. Também gostaria de saber se um pedido meu foi deferido hoje e onde se consulta o resultado.'
];
const drivers=[];
function launch(root){
  const s=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:root,stdio:['ignore','pipe','ignore']});
  drivers.push(s);
  return new Promise((r,j)=>{s.stdout.once('data',a=>r(a.toString().trim()));s.once('exit',c=>j(new Error('Servidor: '+c)));});
}
const metrics=s=>{
  const sorted=s.filter(v=>Number.isFinite(v)).sort((a,b)=>a-b), n=sorted.length;
  const pick=x=>Math.round(x*10)/10;
  return n?{n,p50:pick((sorted[Math.floor((n-1)/2)]+sorted[Math.ceil((n-1)/2)])/2),p95:pick(sorted[Math.ceil(n*.95)-1]),min:pick(sorted[0]),max:pick(sorted[n-1])}:null;
};
const coreRx=/^\/(?:data\/search\.js|assets\/(?:(?:search|intent|evidence|planner|query-plan)(?:[-_]?v?26[^/]*)?)\.js)$/;
let b;
async function measure(base,k){
  const c=await b.newContext({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1440,height:900}});
  const p=await c.newPage(),cdp=await c.newCDPSession(p),errors=[],requests=[];
  p.on('request',r=>requests.push(r.url()));
  p.on('pageerror',e=>errors.push(e.message));
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  const readHeap=async()=>Number((await cdp.send('Runtime.getHeapUsage')).usedSize);
  await p.goto(base+'index.html');
  const q=p.locator('#query'), suggestion=p.locator('#suggest-list .suggest-row').first(), result=p.locator('.result-card').first();
  const before=await readHeap();
  let st=performance.now(); await q.fill('patente');await suggestion.waitFor();const cold=performance.now()-st;
  const after=await readHeap(), coldResources=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.encodedBodySize,e.decodedBodySize]));
  await q.press('Escape');st=performance.now();await q.fill('cadastro lgpd');await suggestion.waitFor();const warm=performance.now()-st;
  await q.press('Escape');st=performance.now();await q.press('Enter');await result.waitFor();const submit=performance.now()-st;
  const shortUrl=p.url();
  // Time from real form submission through first rendered research control,
  // not reading or editing time for a person.
  const phrase=pages[k%pages.length];
  await p.goto(base+'index.html');
  await q.fill(phrase);st=performance.now();await q.press('Enter');await p.locator('#research-controls').waitFor();
  const long=performance.now()-st;
  // Diagnostic latency of the synchronous planning output, after the index is
  // resident and the UI has already made at least one search.
  const plan=await p.evaluate(t=>{
    if(!globalThis.LocalSearch?.plan)return null;
    LocalSearch.plan('Quanto custa registrar software?'); // Warm engine, not this plan's memo.
    const start=performance.now(), model=LocalSearch.plan(t);
    return {ms:performance.now()-start,aspects:model.aspects?.length??null,unresolved:model.unresolved?.length??null,needsReview:model.needsReview??null};
  },phrase);
  const resultsResources=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.encodedBodySize,e.decodedBodySize]));
  const longUrl=p.url();
  const review=p.locator('#query-review-toggle');
  let reviewOpen=null;
  if(await review.isVisible()){
    st=performance.now();
    await review.click();await p.locator('.review-objective textarea').first().waitFor();
    reviewOpen=performance.now()-st;
  }
  const network=requests.filter(r=>!r.startsWith(base));
  const contentRequests=requests.filter(r=>new URL(r).search||new URL(r).hash);
  assert(!network.length,network.join('\n'));
  assert(!errors.length,errors.join('\n'));
  await c.close();
  return {cold,warm,submit,long,reviewOpen,characters:phrase.length,plan,heapBefore:before,heapAfter:after,heapDelta:after-before,
    shortUsesFragment:shortUrl.includes('#q='),longUsesFragment:longUrl.includes('#q='),network,contentRequests,coldResources,resultsResources};
}
(async()=>{
  const base={baseline:await launch(engines.baseline),candidate:await launch(engines.candidate)};
  b=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
  const data={browser:b.version(),repetitionsPerVersion:n,description:'Chromium headless Linux local, viewport 1440, cache HTTP desativado, sem PWA/estrangulamento; ordem alternada; 3 consultas longas fixas; p95 nearest-rank, mediana par interpolada. Heap pelo CDP, ruidoso, não mede memória de celular.',versions:{}};
  for(const id of Object.keys(engines))data.versions[id]={build:fs.readFileSync(path.join(engines[id],'sw-version.txt'),'utf8').split(/\r?\n/)[0],observations:[]};
  for(let k=0;k<n;k++){
    for(const id of k%2?['candidate','baseline']:['baseline','candidate']){
      data.versions[id].observations.push(await measure(base[id],k));
    }
  }
  for(const id of Object.keys(engines)){
    const v=data.versions[id], obs=v.observations;
    const all=[...new Set(obs.flatMap(x=>[...x.coldResources,...x.resultsResources].map(x=>x[0])))];
    const included=all.filter(x=>coreRx.test(x)).sort();
    assert(included.includes('/data/search.js')&&included.includes('/assets/search.js'),included.join(','));
    v.fetches=all.sort();v.bytes={details:included.map(url=>{
      const buf=fs.readFileSync(path.join(engines[id],url));
      const resource=[...obs[0].resultsResources,...obs[0].coldResources].find(x=>x[0]===url);
      return {url,raw:buf.length,gzip:zlib.gzipSync(buf,{level:5}).length,wire:resource[1]};
    })};
    for(const key of ['raw','gzip','wire'])v.bytes[key]=v.bytes.details.reduce((s,x)=>s+x[key],0);
    v.stats=Object.fromEntries(['cold','warm','submit','long','reviewOpen','heapDelta'].map(m=>[m,metrics(obs.map(x=>x[m]))]));
    v.stats.plan=metrics(obs.map(x=>x.plan?.ms));
  }
  fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(data.versions).map(([k,{build,stats,bytes}])=>[k,{build,stats,bytes}])),null,2));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await b?.close();for(const p of drivers)p.kill();});
