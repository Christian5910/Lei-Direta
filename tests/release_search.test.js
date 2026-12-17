const assert=require('node:assert/strict');
global.window=global;require('../data/search.js');require('../assets/search.js');
// Written after editorial structure, before scoring adjustments. Single evaluator, not independent validation.
const set=[
  ['Meu filho comprou um curso pelo site e quero desistir', ['procedimentos/consumo-online']],
  ['Quanto tempo a empresa mantém os logs de acesso do aplicativo?', ['internet/registros']],
  ['Meu sistema precisa de encarregado ou só um canal?', ['lgpd/encarregado']],
  ['Que dados da atividade devo registrar na planilha?', ['lgpd/registro-operacoes','ferramentas/mapa-dados']],
  ['Qual é a diferença entre autorizar imprimir e transferir meus direitos?', ['direitos-autorais/contratos']],
  ['Eu tenho pedido de patente. Quando faço o exame e começo pagar a anuidade?', ['patentes/exame-anuidades','patentes/procedimento']],
  ['Meu nome é parecido com o de uma escola, em qual classe procurar?', ['marcas/busca-classificacao']],
  ['Como responder à oposição contra meu registro de marca?', ['marcas/registro','procedimentos/defesa']],
  ['O pedido de informação pública não foi respondido em 20 dias', ['internet/prazo-lai','internet/acesso']],
  ['Cópia do executável com contrato de licença de uso', ['software/licenca-contrato']],
  ['Averbar autorização de uso de marca licenciada', ['procedimentos/contratos-tecnologia']],
  ['Como separar os danos sofridos da multa da agência?', ['responsabilidade/dano-civil','responsabilidade/lgpd','lgpd/sancoes']],
  ['Quando a publicação é a data inicial para calcular direito de autor?', ['direitos-autorais/vigencia']],
  ['Art 15 do Marco Civil como funciona?', ['internet/registros']],
  ['artigo 12 software faixa de pena', ['software/violacao','ferramentas/multas']],
  ['lincença de código no repositório', ['software/licencas']],
  ['quero reutilizar uma tradução recente de livro de domínio público', ['direitos-autorais/vigencia','direitos-autorais/uso']],
  ['Quem decide a finalidade e quem executa o tratamento?', ['lgpd/agentes']]
];
const negatives=['receita de rocambole','chutes do campeonato de futebol','previsão meteorológica amanhã','conversão de temperatura para fahrenheit','constructor toString','🎒','','1234567890987654321'];
let first=0,top5=0,mrr=0;
for (const [q,targets] of set){
  const hits=LocalSearch.search(q);
  const i=hits.findIndex(x=>targets.includes(x.id));
  first+=i===0;top5+=i>=0&&i<5;mrr+=i<0?0:1/(i+1);
  console.log(JSON.stringify({q,rank:i<0?null:i+1,first:hits[0]?.id??null}));
}
let empty=0;
for(const q of negatives){const hits=LocalSearch.search(q);empty+=!hits.length;console.log(JSON.stringify({negative:q,found:hits[0]?.id??null}));}
console.log(JSON.stringify({first,top5,mrr:Number((mrr/set.length).toFixed(3)),total:set.length,empty,negatives:negatives.length}));
assert.ok(top5>=15);assert.equal(empty,negatives.length);
