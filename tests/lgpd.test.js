const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
require('../assets/case-rules.js');
require('../data/search.js');
require('../assets/search.js');

const scenario = features => ({
  name: 'Kana no Michi', desc: 'Site editorial aberto, com patente para ensinar línguas',
  kind: 'Site editorial e educacional', economic: 'Gratuito', access: 'Público',
  stage: 'Planejamento', features, completed: [],
});
const plain = ['code', 'works', 'method', 'links', 'local'];
const cases = [
  [plain, {patentReview: false, methodWarning: true, copyReview: false, embedReview: false, plainLinks: true, dataFlowReview: true}],
  [[...plain, 'media'], {copyReview: true, embedReview: false, patentReview: false}],
  [[...plain, 'embeds'], {copyReview: false, embedReview: true, patentReview: false}],
  [['tech'], {patentReview: true, methodWarning: false}],
  [['accounts'], {dataFlowReview: true, patentReview: false}],
  [['links'], {plainLinks: true, dataFlowReview: false, copyReview: false}],
];
for (const [features, expected] of cases) {
  const value = CaseRules.evaluate(scenario(features));
  for (const [k, v] of Object.entries(expected)) assert.equal(value[k],v,features.join(','));
}

// Check content we ship as separate HTML documents. Browser tests exercise the interactive renderer.
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const home=read('temas/lgpd/index.html');
for (const id of ['conceitos','principios','direitos','agentes','criancas','seguranca','sancoes','peticao','cookies','transferencia','retencao','alcance']){
  assert.ok(home.includes('href="../../temas/lgpd/'+id+'/index.html"'), id);
  const page=read('temas/lgpd/'+id+'/index.html');
  assert.ok(page.includes('<h1>') && page.includes('Entenda a regra em detalhe') && page.includes('Fontes oficiais'), id);
}
assert.match(read('temas/lgpd/direitos/index.html'),/declaração clara e completa em até 15 dias/);
assert.match(read('temas/lgpd/seguranca/index.html'),/três dias úteis/);
assert.match(read('temas/lgpd/peticao/index.html'),/denuncia-peticao-de-titular-referente-lgpd/);
console.log('OK: seis perfis e 12 documentos da LGPD.');
const queries = [
  ['A empresa recusou corrigir meu cadastro, onde protocolo a petição?', 'lgpd/peticao'],
  ['Quero a declaração completa da origem dos meus dados', 'lgpd/direitos'],
  ['Recursos incorporados e cookies antes do clique', 'lgpd/cookies'],
  ['Empresa brasileira transfere dados para servidor no exterior', 'lgpd/transferencia'],
  ['Quanto tempo para avisar a ANPD sobre um vazamento?', 'lgpd/seguranca'],
  ['Posso conservar dados depois que a finalidade acabou?', 'lgpd/retencao'],
  ['Um aplicativo infantil precisa considerar o melhor interesse?', 'lgpd/criancas'],
  ['Quem define o tratamento, controlador ou operador?', 'lgpd/agentes'],
];
let first=0, top5=0;
for (const [q, want] of queries) {
  const results=LocalSearch.search(q);
  const rank=results.findIndex(r=>r.id===want)+1;
  console.log(JSON.stringify({q,rank:rank || null,first:results[0]?.id ?? null}));
  first+=rank===1;
  top5+=rank>=1&&rank<=5;
}
assert.ok(top5>=6,`LGPD: apenas ${top5}/8 no top 5`);
console.log(`Busca LGPD: ${first}/8 no primeiro resultado; ${top5}/8 nos cinco primeiros. Verificação pequena e dirigida, não avaliação independente.`);
