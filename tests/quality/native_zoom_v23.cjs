/* Chrome native tab zoom via testing-only extension, not pinch or CSS zoom. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'.'),out=process.argv[3];
const user=fs.mkdtempSync(path.join(os.tmpdir(),'ld-zoom-'));
const extension=path.join(user,'extension');
fs.mkdirSync(extension);if(out)fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'QA zoom local',version:'1.0',permissions:['tabs'],background:{service_worker:'background.js'}}));
fs.writeFileSync(path.join(extension,'background.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:root,stdio:['ignore','pipe','ignore']});
const base=new Promise((res,rej)=>{server.stdout.once('data',d=>res(d.toString().trim()));server.once('exit',c=>rej(new Error('server '+c)));});
let ctx;
(async()=>{
 assert(process.env.PORTAL_CHROME_FULL,'Aponte PORTAL_CHROME_FULL para Chrome for Testing completo (não headless_shell).');
 const url=await base;
 ctx=await chromium.launchPersistentContext(path.join(user,'profile'),{
   executablePath:process.env.PORTAL_CHROME_FULL,headless:true,viewport:null,
   ignoreDefaultArgs:['--disable-extensions'],
   args:['--no-sandbox','--headless=new','--window-size=1400,980','--disable-extensions-except='+extension,'--load-extension='+extension]
 });
 const worker=ctx.serviceWorkers().find(w=>w.url().startsWith('chrome-extension:'))||await ctx.waitForEvent('serviceworker',w=>w.url().startsWith('chrome-extension:'));
 const page=ctx.pages()[0]||await ctx.newPage();
 const results=[];
 const pages=['index.html','temas/lgpd/index.html','temas/lgpd/direitos/index.html','busca/index.html#q=patente','ferramentas/casos/index.html','ferramentas/custos/index.html','espaco/index.html'];
 for(const factor of [1,2,4])for(const route of pages){
   await page.goto(url+route);
   const observed=await worker.evaluate(async factor=>{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    await chrome.tabs.setZoom(tab.id,factor);return chrome.tabs.getZoom(tab.id);
   },factor);
   assert.equal(observed,factor);
   await page.waitForFunction(f=>Math.abs(devicePixelRatio-f)<.22,factor);
   await page.keyboard.press('Tab');
   const snap=await page.evaluate(()=>{
    const first=document.activeElement;
    return {width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,dpr:devicePixelRatio,
      firstFocus:(first?.textContent||'').trim(),scrollTop:scrollY,h1:document.querySelector('h1')?.textContent?.trim()};
   });
   if(snap.firstFocus==='Ir ao conteúdo') await page.keyboard.press('Enter');
   const hiddenByHeader=[]; let linksTested=0;
   for(let i=0;i<10;i++){
    await page.keyboard.press('Tab');
    const x=await page.evaluate(()=>{
     const t=document.activeElement;
     if(!t||t.closest('.site-header')||!t.closest('main'))return null;
     const r=t.getBoundingClientRect(),h=document.querySelector('.site-header').getBoundingClientRect();
     return {text:(t.textContent||t.getAttribute('aria-label')||t.id).trim().slice(0,60),covered:r.height>0&&r.bottom<=h.bottom&&r.bottom>0};
    });
    if(x){linksTested++;if(x.covered)hiddenByHeader.push(x.text);}
   }
   results.push({route,factor,observed,...snap,linksTested,hiddenByHeader});
   if(out&&[2,4].includes(factor)&&['index.html','temas/lgpd/index.html','ferramentas/casos/index.html'].includes(route)){
     await page.screenshot({path:path.join(out,route.replaceAll('/','-').replace('.html','')+'-'+factor+'x.png')});
   }
 }
 console.log(JSON.stringify({browser:ctx.browser()?.version()||'Chrome for Testing',method:'chrome.tabs.setZoom',results},null,2));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await ctx?.close();server.kill();fs.rmSync(user,{recursive:true,force:true});});
