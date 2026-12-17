/* Optional Chromium/Firefox/WebKit UI smoke test after benchmark.py created an index. */
'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { resolve } = require('node:path');
const { once } = require('node:events');
const pw = require('playwright');
const [, , runtimePath, browser='chromium', exe] = process.argv;
if (!runtimePath || !['chromium','firefox','webkit'].includes(browser)) throw Error('Uso: smoke_browsers.cjs RUNTIME [NAVEGADOR] [EXECUTÁVEL OPCIONAL]');
const server = spawn(process.env.PYTHON||'python',['-u',resolve(__dirname,'serve.py'),'--runtime',resolve(runtimePath),'--port','0'],{stdio:['ignore','pipe','inherit']});
let b;
async function main() {
  const base = String((await once(server.stdout,'data'))[0]).trim();
  const args = {headless:true};
  if (exe) args.executablePath=resolve(exe);
  b=await pw[browser].launch(args);
  const context=await b.newContext({serviceWorkers:'block'});
  const requested=[];
  await context.route('**/*',route=>{
    const u=route.request().url();
    requested.push(u);
    return u.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.getByRole('button',{name:'Ativar experimento neste navegador'}).click({trial:true});
  assert(!requested.some(u=>u.includes('/vendor/') || u.includes('/model/')));
  await page.locator('#on').click();
  await page.getByText('Modelo disponível apenas nesta sessão.').waitFor({timeout:90000});
  await page.locator('#query').fill('Meu CPF foi usado sem eu saber');
  await page.locator('#search').click();
  await page.locator('#results li').first().waitFor({timeout:20000});
  const labels=await page.locator('#results li h2').allTextContents();
  assert.equal(labels.length,5);
  await page.locator('#off').click();
  assert.equal(await page.locator('#results li').count(),0);
  assert(await page.locator('#query').isDisabled());
  assert.deepEqual(await page.evaluate('caches.keys()'),[]);
  assert.deepEqual(errors,[]);
  assert(requested.every(u=>u.startsWith(base)),'Todas as requisições devem ser locais');
  console.log(JSON.stringify({browser,version:b.version(),vectorsShown:labels.length,
    noModelUntilActivation:true,removedFromSession:true,networkExternal:0,errors},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();server.kill();});
