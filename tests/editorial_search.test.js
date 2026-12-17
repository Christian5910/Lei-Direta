const assert=require('node:assert/strict');
global.window=global;
require('../data/search.js');require('../assets/search.js');
const checks=[
  ['O robô da empresa decidiu sozinho que eu não podia abrir conta','lgpd/decisoes-automatizadas'],
  ['Quero contestar uma decisão tomada só por um algoritmo','lgpd/decisoes-automatizadas'],
  ['O que preciso rever antes de colocar meu site no ar com formulário?','lgpd/publicar-projeto','procedimentos/antes-de-publicar'],
  ['Quantas páginas de um livro posso reproduzir para comentar na aula?','direitos-autorais/citacao','direitos-autorais/uso'],
  ['O INPI negou a invenção e quero questionar a decisão','patentes/indeferimento-nulidade','procedimentos/defesa'],
  ['Arquivos escondidos no pacote offline precisam de licença?','procedimentos/antes-de-publicar','direitos-autorais/catalogo'],
  ['A multa de crime é o resultado dos dias vezes o valor de cada dia?','responsabilidade/pena-multa','ferramentas/multas'],
  ['Desliguei a conta, eles podem manter meu cadastro?','lgpd/retencao','lgpd/direitos'],
  ['Um jogo pode mostrar o logotipo de outro projeto?','marcas/marca','direitos-autorais/uso','marcas/nulidade'],
  ['Preciso pagar anuidade para manter o pedido antes de receber a patente?','patentes/exame-anuidades','patentes/procedimento'],
  ['Qual documento do INPI comprova que o pedido recebeu oposição?','marcas/registro','procedimentos/acompanhar'],
  ['Posso colocar um trecho de norma num site de estudos?','direitos-autorais/citacao']
];
let first=0,top5=0,sum=0;
for(const [q,...targets] of checks){
  const hits=LocalSearch.search(q),rank=hits.findIndex(x=>targets.includes(x.id))+1;
  first+=rank===1;top5+=rank>0&&rank<=5;sum+=rank?1/rank:0;
  console.log(JSON.stringify({q,rank:rank||null,first:hits[0]?.id||null}));
}
assert.ok(top5>=9,`Somente ${top5}/${checks.length} entre os cinco primeiros.`);
console.log(JSON.stringify({first,top5,total:checks.length,mrr:Number((sum/checks.length).toFixed(3))}));
