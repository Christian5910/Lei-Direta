'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const createModule=f=>new Function(fs.readFileSync(path.join(base,f),'utf8')+'\nreturn intent25;')();
const goal=createModule('tools/search_intent_v25.inc.js');
const development=fs.readFileSync(path.join(__dirname,'quality/intent25-dev.tsv'),'utf8').trim().split('\n').slice(1);
for(const line of development){
  const [set,want,id,q]=line.split('\t');
  if(set==='cal')assert.equal(goal(q).kind,want,id);
}
const regressions=[
  ['unavailable','Pode achar o CPF completo do autor no cadastro?','private-data'],
  ['unavailable','Quero o telefone residencial não divulgado e o endereço da autora.','private-data'],
  ['unavailable','Qual foi o despacho publicado hoje no meu pedido de desenho industrial?','case-record','inpi'],
  ['procedure','Onde posso acompanhar o despacho do meu pedido de desenho industrial?','case-record','inpi'],
  ['procedure','O que acontece depois da publicação do pedido de marca?','case-record'],
  ['procedure','Quero procurar marcas parecidas','official-register'],
  ['procedure','Quero atualizar a lista de valores que reservei para o processo','case-record'],
  ['individual','Decida já se devo pagar multa hoje sem acessar meu processo.','case-record'],
  ['normative','Se pedem meu CPF no cadastro, sou obrigado a informar?','private-data'],
  ['normative','Não consulte meu processo, só explique a regra geral.','case-record'],
  ['exact','Art. 52, § 2º-A da LGPD.','law-text'],
  ['historical','Quero ler o texto vetado do § 2º-A do art. 52 da LGPD.','law-text'],
];
for(const [kind,q,object,channel] of regressions){
  const actual=goal(q);
  assert.equal(actual.kind,kind,q);
  assert.equal(actual.object,object,q);
  if(channel)assert.equal(actual.channel,channel,q);
  assert.deepEqual(Object.keys(actual).sort(),['action','channel','kind','object','reasons']);
  assert.ok(actual.reasons.every(v=>/^[a-z-]+$/.test(v)));
}
assert.equal(goal('Mostre o artigo referido',{exact:true,historical:true}).kind,'historical');
assert.equal(goal('   ???  ').kind,'unknown');
assert.ok(goal('Quero o endereço residencial da autora. USUARIO-SINTETICO.example.invalid').reasons.every(r=>!r.includes('example.invalid')));
console.log('Intenção local v2.5: 28 de calibração e 15 regressões/checks dirigidos; reserva não carregada.');
