'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const home=path.resolve(__dirname,'../..'), context=vm.createContext({});
context.window=context;
for(const f of ['data/search.js','assets/search.js'])vm.runInContext(fs.readFileSync(path.join(home,f),'utf8'),context,{filename:f});
const api=context.LocalSearch;
const list=p=>Array.from(p.aspects), group=r=>r.parent||r.id;
const verify=(q,p)=>{
  for(const s of [...p.segments,...p.unresolved,...p.aspects.flatMap(o=>[...(o.spans||[]),...(o.conditions||[]),...(o.contextSpans||[])])]){
    if(s.start==null)continue;
    assert.equal(q.slice(s.start,s.end),s.text,s.text);
  }
  for(const s of p.segments)assert.ok(s.role!=='unresolved'||p.unresolved.some(u=>u.start===s.start),s.text);
};
function test(text,check){
  const p=api.plan(text);verify(text,p);check(p,list(p));console.log('OK',text);
}
test('  Como proteger o código e as imagens de um site?  ',(p,parts)=>{
  assert.equal(parts.length,2);
  assert.equal(parts[0].action,'protect');assert.equal(parts[1].action,'protect');
  assert.match(parts[1].label,/imagens/);assert.ok(parts[1].inherited.length);
});
test('Tenho uma escola de idiomas online. Quero registrar a marca, proteger o material didático e coletar dados de alunos. Posso patentear meu método?',(p,parts)=>{
  assert.equal(parts.length,4);
  assert.deepEqual(parts.map(x=>x.action),['register','protect','collect','register']);assert.ok(parts.every(x=>x.spans.length));
});
test('Como comprovar autoria do software? Também confira se meu pedido no INPI foi concedido ontem.',(p,parts)=>{
  assert.deepEqual(parts.map(x=>x.state),['supported','unavailable']);
  assert.equal(parts[1].records.length,0);assert.match(parts[1].reference?.[1]||'',/^https:\/\/www\.gov\.br\/inpi\//);
});
test('Minha marca pode ser registrada?',(p,parts)=>{assert.equal(parts[0].state,'individual');assert.equal(parts[0].records.length,0);});
test('Quais são os requisitos para registrar uma marca?',(p,parts)=>{assert.notEqual(parts[0].state,'individual');assert.ok(p.records.length);});
test('Meu pedido de marca já foi deferido?',(p,parts)=>{assert.equal(parts[0].state,'unavailable');assert.equal(p.records.length,0);});
test('Qual é a validade da patente de cabo na Polícia Militar?',(p,parts)=>{assert.equal(parts[0].state,'outside');assert.equal(p.records.length,0);});
test('Quanto custa registrar software?',(p,parts)=>{assert.notEqual(parts[0].state,'outside');assert.ok(p.records.length);});
test('Tenho um catálogo 🐈. Quero usar fotos de terceiros apenas por link, sem armazenar cópias, e documentar as versões do meu código.',(p,parts)=>{
  assert.ok(parts.length>=2);assert.match(parts[0].text,/por link/);
  assert.match(parts[0].conditions.map(s=>s.text).join(' '),/sem armazenar cópias/);
  assert.ok(parts.some(x=>/versões do meu código/.test(x.text)));
});
test('Se não guardo dados de crianças no servidor, mas o vídeo incorporado envia informações ao fornecedor, quais cuidados devo considerar?',(p,parts)=>{
  const all=parts.flatMap(o=>o.conditions).map(s=>s.text).join(' ');
  assert.match(all,/não guardo dados/);assert.match(all,/vídeo incorporado/);
  assert.ok(parts.some(x=>x.spans.length));
});
test('Arts. 7, 11, 14 e 18 da LGPD',(p,parts)=>{
  assert.deepEqual(Array.from(api.citations(p.query),x=>x.a),['7','11','14','18']);
  assert.ok(parts.every(x=>x.spans[0].text));
});
const ten=[
 'Onde acompanho uma marca?', 'Como vejo os requisitos da patente?', 'Devo coletar dados dos alunos?', 'Como comprovar versão do software?',
 'Quanto custa registrar um desenho industrial?', 'Onde leio a condição de uso de uma imagem?', 'Como revisar uma decisão automatizada?',
 'O que guardar se houver incidente?', 'Qual é o prazo da LAI?', 'Como funciona o dia-multa?'
].join(' ');
test(ten,(p,parts)=>{
  assert.equal(p.budget.remaining,true);assert.equal(parts.length,9);assert.match(p.continuation.text,/prazo da LAI/);assert.match(p.continuation.text,/dia-multa/);
});
const first='Minha marca pode ser registrada?', long=first+' x'.repeat(380);
assert.equal(api.plan(long).mode,'over-limit');
const rerun=api.plan(long,{review:[{text:'Quais são os requisitos para registrar uma marca?',context:'Marca fictícia de uma escola'}]});
assert.equal(rerun.aspects[0].start,null);assert.equal(rerun.aspects[0].provenance,'review');
const simple=api.plan('Como proteger o código?');
assert.ok(api.plan(simple.query,'v25').aspects.length);
assert.ok(typeof api.study.interpret(ten,'legacy-planner').objectives.length==='number');
const legal=context.SEARCH_INDEX.records;
const passage=legal.find(r=>r.id==='trechos/marcas/registro/publicacao-oposicao');
const wrong=legal.find(r=>r.id==='trechos/marcas/vigencia/renovacao-e-janela')||legal.find(r=>r.id==='marcas/vigencia');
const objective={text:'Qual o prazo de oposição ao pedido de marca após publicação?',topic:'marcas',action:'time',kind:'procedure'};
assert.equal(api.study.verify(objective,passage).state,'supported');
assert.notEqual(api.study.verify(objective,wrong).state,'supported');
assert.notEqual(api.study.verify({...objective,kind:'unavailable'},passage).state,'supported');
assert.ok(context.SEARCH_INDEX.restrictedAffirmative.length>=42);
console.log('OK: contratos de plano, UTF-16, continuidade, classificação, seleção de evidência e revisão local.');
