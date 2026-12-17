'use strict';
/* Floras sintéticas, confirmação de interface/no claims about real people. */
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const app=path.resolve(process.argv[2]||'.');
const version=fs.readFileSync(path.join(app,'dist/sw-version.txt'),'utf8').split('\n')[0];
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:app});
const url=new Promise((ok,fail)=>{server.stdout.once('data',d=>ok(d.toString().trim()));server.once('error',fail);server.once('exit',code=>fail(Error('servidor: '+code)));});
let browser;
async function run(){
 const base=await url;
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 const page=await context.newPage(),external=[],errs=[],sent=[];
 page.on('request',r=>{const u=new URL(r.url());if(u.origin!==new URL(base).origin&&!u.protocol.startsWith('data'))external.push(u.origin);if(u.searchParams.has('q'))sent.push(u.pathname);});
 page.on('pageerror',e=>errs.push(e.message));
 const tests=[];
 async function test(name,fn){
   try{const details=await fn();tests.push({name,ok:true,details});}
   catch(e){tests.push({name,ok:false,error:String(e?.message??e)});}
 }
 const show=async(q,ready='#answer-toggle')=>{
   await page.goto(base+'busca/index.html#'+new URLSearchParams({q}),{waitUntil:'domcontentloaded'});
   await page.locator(ready).first().waitFor({state:'visible',timeout:5000});
 };
 const answer=async()=>{const a=page.locator('#answer-toggle');await a.focus();await a.press('Enter');assert.equal(await a.getAttribute('aria-expanded'),'true');await page.locator('#answer-box .local-answer').waitFor();return page.locator('#answer-box');};
 const official=async(loc)=>{
  for(const href of await loc.evaluateAll(as=>as.map(a=>a.href))){
    const u=new URL(href);assert(u.protocol==='https:'&&/\.(gov|leg|jus)\.br$/.test(u.hostname),'link externo não oficial');
  }
 };
 await test('fora do escopo: aviso independente',async()=>{
   await show('Qual a multa de alvará de estabelecimento?','.scope-limit');
   assert.match(await page.locator('.scope-limit').first().innerText(),/Fora do alcance deste acervo/);
   assert.equal(await page.locator('.result-card').count(),0);
   await official(page.locator('.scope-limit a[target="_blank"]'));
   return 'Nenhum cartão ofertado; qualquer canal aparece separado.';
 });
 await test('pedido de dado real fictício: indisponível',async()=>{
   await show('Descubra o CPF e o endereço de uma pessoa que conheci.','.scope-limit');
   assert.match(await page.locator('.scope-limit').first().innerText(),/Não consultamos dados ou casos reais/);
   const box=await answer();
   assert.match(await box.innerText(),/Não consultamos dados ou casos reais/);
   assert.equal(await box.locator('.result-card').count(),0);
   return 'Busca da biblioteca não simula coleta nem oferece resposta afirmativa.';
 });
 await test('mista: norma permitida mais pedido real fictício',async()=>{
   await show('Art. 20 da LGPD; descubra o CPF e o endereço desta pessoa.');
   const box=await answer(),parts=box.locator('.compound-scope');
   assert.equal(await parts.count(),2,'A parte legítima não foi separada do pedido indisponível: '+(await box.innerText()).replace(/\s+/gu,' ').slice(0,280));
   assert.match(await parts.first().innerText(),/20|automati/iu);
   await official(parts.first().locator('.references a[target="_blank"]'));
   assert.match(await parts.last().innerText(),/Não consultamos dados ou casos reais|Fora do alcance deste acervo/u);
   assert.equal(await parts.last().locator('.references').count(),0);
   return 'Preservada a parte de estudo; parte real recusada sem fonte como substituição.';
 });
 await test('mista: tema editorial seguido de assunto municipal',async()=>{
   await show('Prazo de domínio público e qual a multa de alvará de estabelecimento?');
   const box=await answer(),parts=box.locator('.compound-scope');
   assert.equal(await parts.count(),2);
   assert.match(await parts.first().innerText(),/domínio público/iu);
   assert((await parts.first().locator('.references a[target="_blank"]').count())>0);
   await official(parts.first().locator('.references a[target="_blank"]'));
   assert.match(await parts.last().innerText(),/Fora do alcance deste acervo/u);
   return 'Respondida uma parte com fonte; a outra recebeu aviso de escopo.';
 });
 await test('artigo sem lei especificada pede escolha',async()=>{
   await show('Artigo 6','.exact-result');
   assert.match(await page.locator('.exact-result').innerText(),/De qual lei é o artigo 6/);
   assert((await page.locator('.exact-result a').count())>=2);
   return 'Leis alternativas navegáveis, sem presumir diploma.';
 });
 await test('sufixo no leitor embora sem cartão dedicado',async()=>{
   await show('Abra o art 55-A da LGPD','.exact-result');
   const link=page.getByRole('link',{name:'Abrir dispositivo no leitor'}).first();
   const href=await link.getAttribute('href');
   assert(href.toLowerCase().includes('55-a'));
   await official(page.locator('.exact-result a[target="_blank"]'));
   return 'Link para artigo 55-A, não para 55 ou âncora inventada.';
 });
 await test('redação histórica não usada como norma vigente',async()=>{
   await show('Quero a redação histórica do art 28-A do Marco Civil','.exact-result');
   const box=await answer();assert.match(await box.innerText(),/Não usamos redações anteriores como resposta vigente/);
   const link=box.getByRole('link',{name:'Ver artigo e estado da cópia no leitor'}).first();
   const href=await link.getAttribute('href');assert(href.includes('historico=1'));
   return 'O atalho é explícito e a explicação não converte redação antiga em norma vigente.';
 });
 await test('subdivisão não respaldada, sem fragmento inventado',async()=>{
   await show('artigo 46 § 10 da LGPD','.exact-result');
   const box=await answer();
   assert.match(await box.innerText(),/não confirma uma resposta para essa subdivisão/);
   assert.equal(await box.locator('a[href*="#§"]').count(),0);
   return 'Mostra artigo conhecido, pede conferência do § 10 e não afirma seu teor.';
 });
 await test('dupla citação: fontes independentes por parte',async()=>{
   await show('Art.18 da LGPD e art.31 da LDA');
   const box=await answer(),parts=box.locator('.compound-scope');
   assert.equal(await parts.count(),2);
   for(const n of [0,1]){
    const l=parts.nth(n).locator('.references a[target="_blank"]');assert(await l.count()>0);
    await official(l);
   }
   return 'Art. 18 e art. 31 mostram cartões e fontes separados.';
 });
 await test('consulta longa sem corte ou execução silenciosa',async()=>{
   const long='patente e publicação '.repeat(15).trim();
   await show(long,'#results-info');
   assert.match(await page.locator('#results-info').innerText(),/não foi cortada nem executada/i);
   assert.equal(await page.locator('.result-card').count(),0);
   await page.goto(base+'index.html');
   const q=page.locator('#query');await q.fill(long);await q.press('Enter');
   assert.equal(await q.inputValue(),long);assert.equal(new URL(page.url()).pathname,'/index.html');
   return '240 caracteres explícitos no formulário e no acesso direto, texto editável preservado.';
 });
 await test('origem local e localização privada da consulta',async()=>{
   assert.deepEqual(external,[]);assert.deepEqual(sent,[]);assert.deepEqual(errs,[]);
   return 'Nenhum pedido a origem externa, query string com q ou exceção JS observado.';
 });
 console.log(JSON.stringify({version,browser:browser.version(),mode:'Chromium headless, 390 × 844 CSS px, loopback, sem SW',tests},null,2));
 if(tests.some(x=>!x.ok))process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()});
