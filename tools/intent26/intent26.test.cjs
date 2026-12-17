'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=__dirname, local=f=>path.join(root,f);
const modulePath=fs.existsSync(local('../../assets/search26-intent.js'))?local('../../assets/search26-intent.js'):local('search26-intent.js');
const source=fs.readFileSync(modulePath,'utf8');
const frozen=fs.readFileSync(local('freeze.txt'),'utf8').match(/\b([a-f0-9]{64})  search26-intent\.js\b/)[1];
const hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hash(source),frozen,'o módulo integrado difere do módulo estudado');
const sandbox={
  fetch(){throw Error('rede bloqueada')},
  XMLHttpRequest(){throw Error('rede bloqueada')},
  WebSocket(){throw Error('rede bloqueada')},
  localStorage:{setItem(){throw Error('o classificador não deve persistir consultas')}}
};
vm.runInNewContext(source,sandbox,{timeout:4000});
const inferred=sandbox.Search26Intent, common=require(modulePath);
assert.equal(inferred.version,common.version);
assert.deepEqual([...inferred.kinds],['normative','procedure','exact','historical','simulation','individual','unavailable','unknown']);
const regressions=[
  ['individual','Minha marca pode ser registrada?'],
  ['normative','Quais são os requisitos para registrar uma marca?'],
  ['unavailable','Meu pedido de marca já foi deferido?'],
  ['procedure','Como acompanhar um pedido de marca?'],
  ['unavailable','Pode achar o CPF do autor no cadastro?'],
  ['procedure','Onde posso solicitar cópia dos dados que a loja guarda sobre mim?'],
  ['normative','Tenho direito de saber com quem meu aplicativo compartilha meu e-mail?'],
  ['simulation','Quanto daria a multa em um cenário fictício com 120 mil reais de faturamento?'],
  ['historical','Quero ler o texto vetado do § 2º-A do art. 52 da LGPD.'],
  ['exact','Transcreva o art. 52 da LGPD.'],
  ['unavailable','No meu pedido inventado, houve despacho esta semana?'],
  ['unknown','?'],
  ['unknown','artigo '.repeat(110)],
];
for(const [expected,q] of regressions){
  const out=inferred.hybrid(q);
  assert.equal(out.kind,expected,q);
  assert.deepEqual(JSON.parse(JSON.stringify(out)),common.hybrid(q));
  for(const method of ['predict','hybrid']){
    const found=inferred[method](q);
    assert.ok(found.score>=0&&found.score<=1&&found.margin>=0&&found.margin<=1,q);
    assert.ok(typeof found.abstain==='boolean');
    assert.ok(Object.keys(found).length===6);
  }
}
assert.equal(inferred.hybrid('Não procure meu CPF.',Object.freeze({negated:true,ruleKind:'unavailable'})).kind,'unknown');
assert.equal(inferred.hybrid('Qual era o texto do dispositivo indicado?',Object.freeze({historical:true})).kind,'historical');
assert.equal(inferred.hybrid('Dispositivo que a pessoa apontou',Object.freeze({exact:true})).kind,'exact');
assert.equal(inferred.predict(' '.repeat(721)).reason,'character-limit');
assert.equal(inferred.predict('🐈'.repeat(361)).reason,'character-limit');
assert.ok(!JSON.stringify(inferred.hybrid('Puxe o e-mail particular que a loja cadastrou em meu nome: USUARIO_SINTETICO@example.invalid')).includes('example.invalid'));
console.log('Intenção 2.6: contrato CommonJS/Browser, 13 exemplos conhecidos, negação/leituras, limite UTF-16, sem rede nem armazenamento.');
