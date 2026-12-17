'use strict';
/* Browser checks for new result states, not a human relevance judgment. */
const {spawn}=require('node:child_process'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const app=path.resolve(process.argv[2]||'.');
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:app});
const url=new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(d.toString().trim()));server.once('error',fail);server.once('exit',code=>fail(Error('Servidor: '+code)));});
let browser;
async function run(){
 const base=await url;
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 const p=await context.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const report=[];
 async function question(q) {
  await p.goto(base+'busca/index.html#'+new URLSearchParams({q}).toString());
  await p.locator('#answer-toggle').waitFor({state:'visible'});
 }
 async function expand(){
  const button=p.locator('#answer-toggle');await button.focus();await button.press('Enter');
  assert.equal(await button.getAttribute('aria-expanded'),'true');
  await p.locator('#answer-box .local-answer').waitFor({state:'visible'});
 }
 await question('Artigo 6');
 const panel=p.locator('.exact-result');
 assert.match(await panel.innerText(),/De qual lei é o artigo 6/);
 const choices=panel.locator('a');
 assert(await choices.count()>1,'Artigo genérico oferece mais de uma lei');
 assert((await choices.evaluateAll(as=>as.map(a=>a.href))).every(href=>href.startsWith(base)));
 await expand();
 assert.match(await p.locator('#answer-box').innerText(),/Indique a lei do artigo 6/);
 report.push('Artigo sem lei: escolha por teclado, sem presumir diploma.');
 await question('Artigo 880 da Lei do Software 9609');
 assert.match(await p.locator('.exact-result').innerText(),/Dispositivo não localizado/);
 assert(!(await p.locator('.exact-result a').evaluateAll(as=>as.some(a=>a.getAttribute('href').match(/art880/)))));
 await expand();
 assert.match(await p.locator('#answer-box').innerText(),/Não encontrei uma resposta com base suficiente/);
 report.push('Dispositivo ausente: abstenção e sem link inventado.');
 await question('Vazou cadastro e a pessoa pediu reparação. O que verificar para avisar e o que separa a indenização do teto de multa?');
 await expand();
 const compounds=p.locator('#answer-box .compound-scope');
 assert(await compounds.count()>=2,'Pelo menos duas partes discriminadas');
 assert(await compounds.first().locator('h4').isVisible(),'Primeira parte com cartão');
 assert(await compounds.nth(1).locator('h4').isVisible(),'Segunda parte com cartão');
 for(const n of [0,1]){
  const official=compounds.nth(n).locator('.references a[target="_blank"]');
  assert(await official.count()>0,'Cada bloco tem referência externa');
  for(const href of await official.evaluateAll(as=>as.map(a=>a.href))){
   const u=new URL(href);
   assert(u.protocol==='https:'&&/\.(gov|leg|jus)\.br$/.test(u.hostname),'URL oficial no bloco');
  }
 }
 report.push('Consulta composta: dois blocos distintos, ambos com referências oficiais sem seguir links.');
 await question('Qual a receita de rocambole; qual a previsão de chuva no Paraná?');
 await expand();
 const noSupport=p.locator('#answer-box .compound-scope');
 assert.equal(await noSupport.count(),2,'Estrutura composta preservada sem apoio');
 for(const n of [0,1])assert.match(await noSupport.nth(n).innerText(),/Não encontrei uma resposta com base suficiente/);
 report.push('Composta sem apoio: duas abstenções independentes, sem cartão afirmativo.');
 assert.deepEqual(errors,[]);
 const fresh=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 const page=await fresh.newPage();
 let failures=0;
 await fresh.route('**/data/search.js',route=>{if(failures++===0)return route.abort('failed');return route.continue();});
 await page.goto(base+'index.html');
 const q=page.locator('#query');
 await q.focus();await q.fill('patente');
 await page.locator('#suggest-message').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#suggest-message')?.textContent.includes('não carregou'));
 await q.fill('desenho industrial');
 await page.locator('#suggest-list .suggest-row').first().waitFor({state:'visible',timeout:5000});
 assert(failures>=2,'Recuperação não reaproveita falha anterior');
 report.push('Índice faltante simulado: mensagem de falha e recuperação ao pesquisar outra vez.');
 await browser.close();browser=null;
 console.log(JSON.stringify({ok:true,version:fs.readFileSync(path.join(app,'dist/sw-version.txt'),'utf8').split('\n')[0],browser:'Chromium headless (Linux); viewport de 390 × 844 CSS px',observations:report},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()});
