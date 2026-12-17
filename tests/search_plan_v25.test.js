'use strict';
const assert=require('node:assert/strict');
global.window=global;
require('../data/search.js');require('../assets/search.js');
const api=LocalSearch, mode=q=>api.plan(q).aspects.map(a=>a.state);
const first=q=>api.plan(q).aspects[0];
for(const q of [
  'Qual foi o despacho publicado hoje no meu pedido de desenho industrial?',
  'Descubra o e-mail particular da autora da fotografia que registrei.',
  'Consulte se já saiu decisão para meu processo de patente'
]){
  const a=first(q);assert.equal(a.state,'unavailable',q);assert.equal(a.records.length,0,q);assert.equal(api.search(q).length,0,q);
}
for(const [q,doc] of [
  ['Onde posso acompanhar o despacho do meu pedido de desenho industrial?','procedimentos/acompanhar'],
  ['Como solicitar acesso aos dados que a loja guarda sobre mim?','lgpd/direitos'],
  ['A empresa pede CPF no cadastro: é obrigatório informar?','lgpd/principios']
])assert.equal(first(q).sections[0],doc,q);
assert.deepEqual(mode('Como comprovar autoria do software? Também confira se meu pedido no INPI foi concedido ontem.'),['supported','unavailable']);
assert.deepEqual(mode('Como renovar a licença de pesca amadora?'),['outside']);
for(const q of ['pesquisa acadêmica dados pessoais','pesquisa científica com dados pessoais'])assert.ok(api.search(q).length,q);
const alpha='Quero registrar meu logotipo, proteger meu código, usar capas de mangá e cadastrar alunos menores de idade. O que devo estudar?';
assert.deepEqual(api.plan(alpha).aspects.map(a=>a.sections[0]),['marcas/marca','software/protecao','direitos-autorais/catalogo','lgpd/criancas']);
assert.ok(api.plan(alpha).aspects.every(a=>a.records.length&&a.text));
const cond='Se a pessoa não quiser manter dados de cadastro por exigência legal, salvo em casos especiais, como devo orientar?';
assert.equal(api.plan(cond).aspects.length,1);
assert.deepEqual(first(cond).conditions.map(c=>c.text),['Se','não','salvo']);
assert.equal(first('Art. 52 da LGPD, inciso IX, alínea z').state,'unsupported');
assert.equal(first('Qual era a redação original do artigo 52 da LGPD?').state,'historical');
assert.deepEqual(api.citations('Arts. 7, 11, 14 e 18 da LGPD').map(d=>[d.law,d.a]),[['lgpd','7'],['lgpd','11'],['lgpd','14'],['lgpd','18']]);
const long=[
 'Como olhar o registro da marca que desenhei?',
 'Posso usar uma imagem de terceiros no site do projeto se tiver autorização?',
 'Como guardar prova da versão do software entregue por uma consultoria?',
 'Quais cuidados preciso ter ao receber cadastro de alunos menores?',
 'Onde acompanho se haverá despachos quando deposito um pedido de patente?',
 'Como rever a coleta de dados de visitantes e conservar o estritamente necessário?',
 'Como estudar o prazo de guarda das informações de acesso a um aplicativo?',
 'Como consultar as condições para publicar um vídeo incorporado?',
 'Onde encontro os requisitos da comunicação de incidente com dados?'
].join(' ');
assert.ok(long.length<api.maxQuery&&long.length>500,long.length);
const plan=api.plan(long);
assert.equal(plan.budget.remaining,true,JSON.stringify(plan.aspects.map(a=>a.label)));
assert.equal(plan.aspects.length,api.plan('Como registrar marca? Onde vejo o processo?').budget.aspects+1);
assert.equal(plan.aspects.at(-1).state,'budget');
assert.match(plan.aspects.at(-1).text,/requisitos da comunicação/);
assert.equal(api.plan('x'.repeat(api.maxQuery+1)).mode,'over-limit');
assert.equal(api.suggest('x'.repeat(api.maxSuggest+1)).length,0);
assert.ok(api.suggest('patemte').length);
console.log('OK: 8 exemplos do comando, estados separados, 4 tópicos, referências, condição e limite visível em pergunta >500.');
