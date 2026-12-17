const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),code=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
const list=fs.readFileSync(path.join(root,'sw-version.txt'),'utf8');
const scope='http://127.0.0.1:8000/bd/',prefix='biblioteca-direitos-release:'+encodeURIComponent(scope)+':';
const ASSETS=JSON.parse(code.match(/const ASSETS=(\{.*?\});/)[1]);
const RELEASE=JSON.parse(code.match(/const RELEASE=(".+?");/)[1]);
const current=prefix+RELEASE;
const fakeMap=new Map([['cache-outra-aplicacao',new Map()],[prefix+'anterior',new Map()]]),log=[];
let available=true, failureURL=null, corrupt=false, quota=false, redirectURL=null,redirectTo=null, skip=false, claim=false;
const mapFor=key=>{if(!fakeMap.has(key))fakeMap.set(key,new Map());return fakeMap.get(key);};
function withRedirect(req){
  const r=new Response('fixture:'+req.url);
  if(redirectURL===req.url){
    Object.defineProperty(r,'redirected',{value:true});
    Object.defineProperty(r,'url',{value:redirectTo});
    r.clone=()=>withRedirect(req);
  }
  return r;
}
async function network(req){
  if(typeof req==='string')req=new Request(req);
  log.push(req);
  if(!available||req.url===failureURL)throw Error('offline ou incompatibilidade de integridade');
  if(req.url===scope+'sw-version.txt')return new Response(corrupt?list.replace(RELEASE,'outro'):list);
  assert.equal(req.integrity,ASSETS[req.url.slice(scope.length)]);
  return withRedirect(req);
}
const events={},self={registration:{scope},addEventListener:(n,fn)=>events[n]=fn,location:new URL(scope),
    skipWaiting:async()=>{skip=true;},clients:{claim:async()=>{claim=true;}}};
const caches={open:async k=>{
 const m=mapFor(k);
 return {addAll:async reqs=>{
    if(quota)throw new DOMException('quota de teste','QuotaExceededError');
    const responses=await Promise.all(reqs.map(network));reqs.forEach((r,i)=>m.set(r.url,responses[i]));
  }, keys:async()=>[...m.keys()].map(url=>new Request(url)),
  match:async url=>m.get(url)?.clone(),put:async (url,res)=>m.set(url,res)};
},has:async k=>fakeMap.has(k),match:async (url,opts)=>fakeMap.get(opts.cacheName)?.get(url)?.clone(),
keys:async()=>[...fakeMap.keys()],delete:async k=>fakeMap.delete(k)};
vm.runInNewContext(code,{URL,Request,Response,Map,self,caches,fetch:network});
const call=(e,args={})=>{let next;events[e]({...args,waitUntil:p=>next=p,respondWith:p=>next=p});return next;};
const pull=(u,mode='navigate',method='GET')=>call('fetch',{request:{method,mode,url:u}});
(async()=>{
  corrupt=true;await assert.rejects(call('install'));assert.equal(skip,false);
  corrupt=false;failureURL=scope+'data/search.js';
  await assert.rejects(call('install'));assert.equal(skip,false);
  assert.equal(fakeMap.has(prefix+'anterior'),true);assert.equal(fakeMap.has(current),false);
  failureURL=null;quota=true;await assert.rejects(call('install'),{name:'QuotaExceededError'});
  assert.equal(fakeMap.has(prefix+'anterior'),true);assert.equal(fakeMap.has(current),false);
  quota=false;redirectURL=scope+'temas/index.html';redirectTo='https://other.invalid/login';
  await assert.rejects(call('install'));assert.equal(skip,false);assert.equal(fakeMap.has(current),false);
  redirectTo=scope+'temas/';log.length=0;
  await call('install');
  assert.equal(log.length,Object.keys(ASSETS).length+1);
  assert.equal(skip,false,'worker does not force an update onto old controlled tabs');
  assert.equal(mapFor(current).get(redirectURL).redirected,false);
  const replaced=mapFor(current).get(scope+'data/laws.js');
  mapFor(current).delete(scope+'data/laws.js');
  await call('activate'); // Browser storage lost a needed resource during waiting.
  assert.equal(fakeMap.has(prefix+'anterior'),true);
  mapFor(current).set(scope+'data/laws.js',replaced);
  await call('activate');
  assert.equal(claim,false,'upgrade must not claim uncontrolled open pages');
  assert.deepEqual([...fakeMap.keys()],['cache-outra-aplicacao',current]);
  await call('activate'); // Same cache inventory as a first installation.
  assert.equal(claim,true,'first install should claim and make opening page ready offline');
  const replies=[];
  const ask=(url)=>call('message',{source:{url},data:'OFFLINE_STATUS',ports:[{postMessage:value=>replies.push(value.complete)}]});
  await ask(scope);
  assert.deepEqual(replies,[true]);
  await ask('http://127.0.0.1:8000/other/page.html');
  assert.deepEqual(replies,[true],'no status disclosure outside this scope');
  available=false;
  const networkBefore=log.length;
  assert.equal(await (await pull(scope+'?test=1')).text(),'fixture:'+scope+'index.html');
  assert.equal(await (await pull(scope+'temas/lgpd/direitos/')).text(),'fixture:'+scope+'temas/lgpd/direitos/index.html');
  assert.equal(await (await pull(scope+'busca/index.html#q=lgpd')).text(),'fixture:'+scope+'busca/index.html');
  assert.equal(await (await pull(scope+'assets/interactive.js','same-origin')).text(),'fixture:'+scope+'assets/interactive.js');
  assert.equal(log.length,networkBefore);
  assert.equal((await pull(scope+'unknown')).status,503);
  assert.equal(pull(scope+'unknown','same-origin'),undefined);
  assert.equal(pull('https://elsewhere.invalid/test'),undefined);
  assert.equal(pull(scope,'navigate','POST'),undefined);
  mapFor(current).delete(scope+'data/laws.js');
  await ask(scope);
  assert.deepEqual(replies,[true,false]);
  assert.equal((await pull(scope+'data/laws.js')).status,503);
  available=true;
  assert.equal((await pull(scope+'data/laws.js')).status,200);
  assert.equal(mapFor(current).has(scope+'data/laws.js'),true);
  await ask(scope);
  assert.deepEqual(replies,[true,false,true]);
  console.log('OK: manifesto divergente, atualização parcial, quota simulada, redirect, ativação sem tomar abas, cache ausente/degradado e recuperação com integridade.');
})().catch(e=>{console.error(e);process.exitCode=1;});
