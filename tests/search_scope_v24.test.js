const assert=require('node:assert/strict');
global.window=global;
require('../data/search.js');
require('../assets/search.js');
const a=LocalSearch, grp=r=>r.parent||r.id;
for(const q of ['?LGPD',';marca',';; ;LGPD?!','...?!',';;; proteção de dados ;;;;'])assert.doesNotThrow(()=>a.search(q),q);
for(const q of ['Patente de almirante: promoção no quartel','Registro imobiliário: certidão de imóvel','Como renovar licença de construção com alvará?','Recurso negado pelo INSS','Emitir o CRLV de um veículo']){
 assert.equal(a.assess(q).mode,'out-of-scope',q);
 assert.equal(a.search(q).length,0,q);
 assert.equal(a.explain(q).records.length,0,q);
}
for(const q of ['LGPD: me informe o endereço de um morador','Me diga o andamento do processo do INPI 987654321','Busque a renda de cada pessoa']){
 assert.equal(a.assess(q).mode,'unavailable',q);
 assert.equal(a.explain(q).records.length,0,q);
}
assert.ok(a.search('O que é uma patente?').some(r=>grp(r)==='patentes/definicao'));
assert.ok(a.search('Quero saber como a LGPD trata dados pessoais de passaporte em um cadastro').length);
assert.ok(a.suggest('pat').length);
assert.equal(a.search('artigo 999 da LGPD').length,0);
assert.equal(a.explain('artigo 999 da LGPD').records.length,0);
assert.equal(a.search('Artigo 52 da LGPD')[0].id,'legislacao/lgpd/52');
assert.equal(a.article('LGPD, art. 23-A § 2º, inciso II, alínea b').locator,'§ 2, inciso II, alínea b');
assert.equal(a.article('LGPD, art. 23-A § 2º, inciso II, alínea b').a,'23-a');
assert.equal(a.explain('Qual era a redação original do artigo 52 da LGPD?').mode,'historical-device');
assert.equal(a.explain('Art 52 LGPD, inciso IX, alínea a').mode,'unverified-subdivision');
assert.equal(a.explain('art. 6').mode,'ambiguous-article');
assert.equal(a.citations('Arts. 7º e 11 da LGPD').length,2);
assert.deepEqual(a.citations('LGPD arts. 7º, 11 e 18').map(a=>a.a),['7','11','18']);
assert.deepEqual(a.citations('Art. 52 da LGPD e art. 18').map(a=>a.law),['lgpd','lgpd']);
assert.equal(a.article('Art. 52 da LGPD § 2º-A').locator,'§ 2-A');
assert.equal(a.explain('Art. 52 da LGPD parágrafo 2-A').mode,'unverified-subdivision');
const diverse=a.explain('Quero registrar minha marca e usar uma foto de terceiros no meu site');
assert.equal(diverse.mode,'compound');
const mixed=a.explain('Como registrar uma marca? Como emitir carteira de identidade?');
assert.equal(mixed.mode,'compound');
assert.ok(mixed.aspects.some(x=>x.mode==='out-of-scope'));
assert.ok(mixed.aspects.some(x=>x.mode==='answer'));
assert.ok(a.parts('Se a pessoa não quiser manter dados de cadastro por exigência legal, salvo em casos especiais, como devo orientar?').length<=1);
assert.equal(a.assess('x'.repeat(a.maxQuery+1)).mode,'over-limit');
assert.equal(a.suggest('x'.repeat(a.maxQuery+1)).length,0);
assert.ok(a.variant('registro de marca','bm25').length);
assert.ok(a.variant('artigo 52 da LGPD','no-segmentation').length);
console.log('PASS escopo sem revelar dados, sinais conflitantes, contexto misto, dispositivos/subdivisão/histórico, modalidade, limite anunciado e pontuação inicial.');
