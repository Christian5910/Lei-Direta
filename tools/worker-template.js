/* Generated release: sw-version.txt lists the pages and files of this build. */
const SCOPE=new URL('./',self.registration.scope);
const PREFIX='biblioteca-direitos-release:'+encodeURIComponent(SCOPE.href)+':';
const CACHE=PREFIX+RELEASE;
const MANIFEST=new URL('sw-version.txt',SCOPE).href;
const pins=new Map(Object.entries(ASSETS).map(([path,hash])=>[new URL(path,SCOPE).href,hash]));
const OFFLINE=new URL('offline.html',SCOPE).href;
function cleanResponse(r,expected){
 if(!r||!r.ok)throw new Error('Pinned resource missing');
 if(!r.redirected)return r;
 const url=new URL(expected),target=new URL(r.url);
 const directory=url.pathname.endsWith('/index.html')?url.pathname.slice(0,-'index.html'.length):'';
 if(target.origin!==url.origin||!directory||target.search||target.hash||
    (target.pathname!==directory&&target.pathname!==directory.replace(/\/$/,'')))throw new Error('Unexpected redirect');
 // Serve canonical bytes, already checked with SRI, without forwarding a redirect.
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers});
}
async function releaseList(){
 const r=await fetch(MANIFEST,{cache:'no-store',credentials:'same-origin'});
 if(!r.ok||r.redirected)throw new Error('Version list unavailable');
 const str=await r.text();
 const [version,...urls]=str.trim().replace(/\r/g,'').split('\n');
 if(version!==RELEASE||urls.length!==pins.size||urls.some((path,i)=>path!==Object.keys(ASSETS)[i]))throw new Error('Version list does not match release');
 return str;
}
async function isComplete(cache){
 if(!cache)return false;
 const keys=new Set((await cache.keys()).map(request=>request.url));
 return keys.has(MANIFEST)&&[...pins.keys()].every(url=>keys.has(url));
}
self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
   const manifest=await releaseList();
   const cache=await caches.open(CACHE);
   const existing=await cache.match(MANIFEST);
   if(!existing||await existing.text()!==manifest||!(await isComplete(cache))){
     try{
       const requests=Array.from(pins,([url,integrity])=>new Request(url,{cache:'reload',credentials:'same-origin',integrity}));
       // Bound competition with foreground requests. The manifest is committed only after ALL batches pass.
       for(let i=0;i<requests.length;i+=8)await cache.addAll(requests.slice(i,i+8));
       for(const url of pins.keys()){
         const r=await cache.match(url);
         const clean=cleanResponse(r,url);
         if(clean!==r)await cache.put(url,clean);
       }
       await cache.put(MANIFEST,new Response(manifest,{headers:{'Content-Type':'text/plain; charset=utf-8'}}));
     }catch(err){await caches.delete(CACHE);throw err;}
   }
   // No skipWaiting: the current build continues serving its tabs while
   // the replacement waits. Old pages can still lazily load old scripts.
 })());
});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
   const keys=await caches.keys();
   const obsolete=keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
   // Cache Storage can evict a waiting release. Do not discard a usable
   // older snapshot if this release was degraded after installation.
   const complete=keys.includes(CACHE)&&await isComplete(await caches.open(CACHE));
   if(!complete)return;
   await Promise.all(obsolete.map(k=>caches.delete(k)));
   // On a first install, give the opening page offline access. On an update,
   // don't attach to documents which intentionally bypassed the old worker.
   if(!obsolete.length)await self.clients.claim();
 })());
});
self.addEventListener('message',e=>{
 const client=e.source,port=e.ports[0];
 if(!port||e.data!=='OFFLINE_STATUS'||!client?.url)return;
 const url=new URL(client.url);
 if(url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
 e.waitUntil((async()=>{
   let complete=false;
   try{complete=(await caches.has(CACHE))&&await isComplete(await caches.open(CACHE));}catch{}
   port.postMessage({type:'OFFLINE_STATUS',complete});
 })());
});
function unavailable(){
 return new Response('Esta página não está disponível na cópia offline. Volte ao endereço anterior ou reconecte-se.',{status:503,headers:{'Content-Type':'text/plain; charset=UTF-8'}});
}
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
 // Never cache or intercept serverless API requests, including accidental GET navigations.
 if(url.pathname.startsWith(new URL('api/',SCOPE).pathname)||url.pathname.startsWith(new URL('.netlify/',SCOPE).pathname))return;
 url.hash='';
 if(req.mode==='navigate'){
   url.search='';
   if(url.pathname.endsWith('/'))url.pathname+='index.html';
   else if(!pins.has(url.href)&&pins.has(url.href+'/index.html')){
     url.pathname+='/';url.search=new URL(req.url).search;
     e.respondWith(Promise.resolve(Response.redirect(url.href,302)));return;
   }
 }
 const canonical=url.href,hash=pins.get(canonical);
 if(!hash){
   if(req.mode!=='navigate')return;
   // Preserve real online HTTP statuses. If the network is unavailable,
   // explain that this non-catalogued address has no offline copy.
   e.respondWith(fetch(req,{cache:'no-store'}).catch(async()=>{
     let fallback;
     try{fallback=await caches.match(OFFLINE,{cacheName:CACHE});}catch{}
     return fallback?new Response(fallback.body,{status:503,headers:fallback.headers}):unavailable();
   }));return;
 }
 e.respondWith((async()=>{
   let c;
   try{
     c=await caches.open(CACHE);
     const cached=await c.match(canonical);
     if(cached)return cached;
   }catch{/* Cache may be unavailable when storage is full or blocked. */}
   try{
     const r=cleanResponse(await fetch(new Request(canonical,{cache:'reload',credentials:'same-origin',integrity:hash})),canonical);
     try{await c?.put(canonical,r.clone());}catch{}
     return r;
   }catch{
     let fallback;
     if(req.mode==='navigate')try{fallback=await c?.match(OFFLINE);}catch{}
     return fallback?new Response(fallback.body,{status:503,headers:fallback.headers}):unavailable();
   }
 })());
});
