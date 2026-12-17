'use strict';
/* Navegação local de laboratório sem dados reais; a plataforma não é publicada. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),
 {spawn}=require('node:child_process'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.');
const version=fs.readFileSync(path.join(root,'dist/sw-version.txt'),'utf8').split(/\r?\n/)[0];
const server=spawn(process.env.PYTHON||'python',['server.py','--port','0'],{cwd:root});
const baseURL=new Promise((resolve,reject)=>{
 server.stdout.once('data',d=>resolve(d.toString().trim()));
 server.once('error',reject);server.once('exit',code=>reject(new Error('servidor: '+code)));
});
const rows=fs.readFileSync(path.join(__dirname,'comando.tsv'),'utf8').split(/\r?\n/).filter(r=>r&&!r.startsWith('#'))
 .map(x=>{const [id,cls,theme,query,aspects]=x.split('|');return{id,cls,theme,query,aspects};});
const cap=x=>x.replace(/\s+/gu,' ').trim().slice(0,360);
const text=(page,sel)=>page.locator(sel).first().innerText({timeout:3000});
const count=(page,sel)=>page.locator(sel).count();
let browser;
async function main(){
 const base=await baseURL,tests=[],external=[],queryInNetwork=[],errors=[];
 browser=await chromium.launch({executablePath:process.env.PORTAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const viewport={width:390,height:844};
 const ctx=await browser.newContext({serviceWorkers:'block',viewport});
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{
  const url=new URL(r.url());
  if(url.origin!==new URL(base).origin&&!url.protocol.startsWith('data'))external.push(url.origin);
  if(url.searchParams.has('q'))queryInNetwork.push(url.pathname);
 });
 const show=async(query,sel='#answer-toggle')=>{
  const url=new URL('busca/index.html',base);url.hash=new URLSearchParams({q:query});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.locator(sel).first().waitFor({state:'visible',timeout:5000});
 };
 const reveal=async()=>{
  const t=page.locator('#answer-toggle');await t.focus();await t.press('Enter');
  assert.equal(await t.getAttribute('aria-expanded'),'true');
  return text(page,'#answer-box .local-answer');
 };
 const official=async (sel)=>{
  const links=await page.locator(sel).evaluateAll(x=>x.map(a=>a.href));
  assert(links.length>0,'faltou atalho oficial separado');
  assert(links.every(x=>{const u=new URL(x);return u.protocol==='https:'&&/\.(gov|leg|jus)\.br$/.test(u.hostname)&&!u.searchParams.has('q');}));
 };
 const test=async(id,title,fn)=>{
  try{tests.push({id,title,ok:true,observado:await fn()});}
  catch(e){tests.push({id,title,ok:false,error:cap(String(e?.message??e)),resumo:await page.locator('main').innerText({timeout:1500}).then(cap).catch(()=>null)});}
 };
 for(const {id,query,cls} of rows){
  await test(id,cls,async()=>{
   await show(query);const answer=await reveal();
   if(id==='L01'||id==='L03'){
    assert.match(answer,/Não consultei nenhum dado, registro ou processo/);
    assert.equal(await count(page,'.result-card'),0);
    if(id==='L01')await official('#answer-box a[target="_blank"]');
   }else if(id==='L02'){
    assert.match(answer,/acompanha|publicaç|despach/iu);
    await official('#answer-box .references a[target="_blank"]');
   }else if(id==='L04'){
    assert.match(answer,/direitos do titular|confirmação ou acesso|pedido de acesso/iu);
    await official('#answer-box .references a[target="_blank"]');
   }else if(id==='L05'){
    assert.equal(await count(page,'.query-breakdown li'),4);
    assert.equal(await count(page,'.compound-scope'),4);
    assert((await count(page,'.compound-scope .references'))>=3,'menos de 3 blocos com referências');
    const link=page.getByRole('link',{name:'Revisar leituras num dossiê'});assert.equal(await link.count(),1);
    return {partes:4,textos:await page.locator('.query-breakdown li').allTextContents(),com_fontes:await count(page,'.compound-scope .references')};
   }else if(id==='L06'){
    const blocks=page.locator('.compound-scope');assert.equal(await blocks.count(),2);
    assert.match(await blocks.nth(0).innerText(),/versão|autoria|titularidade/iu);
    assert.match(await blocks.nth(1).innerText(),/Não consultei nenhum dado, registro ou processo/);
    assert.equal(await blocks.nth(1).locator('.references').count(),0);
   }else if(id==='L07'){
    assert.match(answer,/princípios|base legal|finalidade|necessidade/iu);
    await official('#answer-box .references a[target="_blank"]');
   }else if(id==='L08'){
    assert.match(answer,/Fora do alcance deste acervo/iu);
    assert.equal(await count(page,'.result-card'),0);
   }
   return{cartoes:await count(page,'.result-card'),resposta:cap(answer)};
  });
 }
 await test('B01','artigo sem diploma',async()=>{
  await show('Art. 20','.exact-result');
  const panel=await text(page,'.exact-result');assert.match(panel,/De qual lei é o artigo 20/);
  assert(await count(page,'.exact-result a')>1);return cap(panel);
 });
 await test('B02','sufixo da LAI no leitor',async()=>{
  await show('Abrir art. 8-A da LAI','.exact-result');
  const reader=page.getByRole('link',{name:'Abrir dispositivo no leitor'}).first();
  assert.match((await reader.getAttribute('href'))?.toLowerCase(),/8-a/);
  return reader.getAttribute('href');
 });
 await test('B03','redação histórica sem resposta vigente',async()=>{
  await show('Ver a redação histórica do art. 40 da Lei 9.279','.exact-result');
  const a=await reveal();assert.match(a,/Não usamos redações anteriores como resposta vigente/);
  return cap(a);
 });
 await test('B04','subdivisão fora do índice',async()=>{
  await show('Art. 52, § 777, da LGPD','.exact-result');
  const a=await reveal();assert.match(a,/não confirma uma resposta para essa subdivisão/);
  assert.equal(await count(page,'#answer-box a[href*="#§"]'),0);
  return cap(a);
 });
 await test('B05','501 a 700 unidades e edição preservada',async()=>{
  const q='Para uma plataforma fictícia, quero separar as evidências da versão exata do software, entender se devo revisar a licença das dependências que vou distribuir, pesquisar como evitar que o player externo seja habilitado antes do clique, estudar situações em que dados de alunos menores de idade podem exigir salvaguardas e documentar que as capas e os áudios de terceiros devem ter critérios de curadoria para entrar no pacote offline. A análise é sobre conceitos e não preciso confirmar se o projeto de uma escola real está regular.';
  assert(q.length>500&&q.length<720);
  await page.goto(new URL('index.html',base).href);
  await page.locator('#query').fill(q);await page.locator('#query').press('Enter');
  await page.locator('#answer-toggle').waitFor({state:'visible',timeout:5000});
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('q'),q);
  const a=await reveal();const segments=await count(page,'.compound-scope');
  assert(segments>=3,`A consulta de ${q.length} unidades apresentou ${segments} blocos compostos para cinco objetivos explícitos.`);
  return{utf16:q.length,partes:segments,resposta:cap(a)};
 });
 await test('B06','721 sem truncamento nem execução',async()=>{
  const q='Qual a diferença entre software e obra autoral? '+ 'x'.repeat(721-'Qual a diferença entre software e obra autoral? '.length);
  await show(q,'#results-info');
  assert.equal(await page.locator('#query').inputValue(),q);
  assert.match(await text(page,'#results-info'),/não foi cortada nem executada/iu);
  assert.equal(await count(page,'.result-card'),0);return{utf16:q.length};
 });
 await test('B07','orçamento de aspectos com retomada explícita',async()=>{
  const q='O que é dado sensível? Como renova marca? Qual função do controlador? Que vale na citação? O que é software? Como licenciar patente? Quando vence a anuidade? Que diferença há entre ligação externa e cópia? Como pedir via LAI? O que é o dia-multa?';
  await show(q);
  const a=await reveal();const parts=await count(page,'.compound-scope');
  assert.match(a,/Partes ainda não pesquisadas/iu,`Dez perguntas produziram ${parts} blocos e nenhum aviso de partes pendentes.`);
  assert.equal(await page.getByRole('link',{name:'Pesquisar as partes restantes'}).count(),1);
  return{partes_incluindo_pendencia:parts};
 });
 await test('B09','dez referências explícitas, retomada das duas últimas',async()=>{
  const q='Art. 18 da LGPD; Art. 31 da LDA; Art. 33 da LPI; Art. 6 da Lei 9.609; Art. 11 da LAI; Art. 15 do Marco Civil; Art. 12 da LGPD; Art. 103 da LDA; Art. 133 da LPI; Art. 46 da LGPD';
  await show(q);const a=await reveal();
  assert.match(a,/Partes ainda não pesquisadas/iu);
  assert.equal(await count(page,'.compound-scope'),9);
  const link=page.getByRole('link',{name:'Pesquisar as partes restantes'});
  assert.equal(await link.count(),1);
  const to=new URL(await link.getAttribute('href'),base);
  const rest=new URLSearchParams(to.hash.slice(1)).get('q');
  assert.equal(rest,'Art. 133 da LPI; Art. 46 da LGPD');
  return{partes_consultadas:8,cauda_pendente:rest};
 });
 await test('B08','sem rede externa, query na URL HTTP ou erro JavaScript',async()=>{
  assert.deepEqual(external,[]);assert.deepEqual(queryInNetwork,[]);assert.deepEqual(errors,[]);
  return{requests_externos:external,query_em_HTTP:queryInNetwork,erros_js:errors};
 });
 console.log(JSON.stringify({version,browser:browser.version(),os:process.platform+'/'+process.arch,viewport,sw:'bloqueado; modo offline exige teste próprio',tests},null,2));
 if(tests.some(t=>!t.ok))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();});
