const assert=require('node:assert/strict');
global.window=global;
require('../data/search.js');
require('../assets/search.js');
const cases=[
 ['Folha publicada com tradução nova de um original antigo','direitos-autorais/vigencia'],
 ['Fotografia em cache offline: como anotar licença e origem?','direitos-autorais/catalogo'],
 ['Colega revisou meu livro e diz que escreveu junto','direitos-autorais/autoria'],
 ['Guardar o ZIP usado para gerar o hash do e-Software','software/registro'],
 ['Meu repositório é público mas não tem licença para distribuir','software/licencas'],
 ['Programa pessoal criado fora do contrato de trabalho','software/titularidade'],
 ['Marca concorrente já concedida, processo administrativo de nulidade','marcas/nulidade'],
 ['Marca deferida, primeira taxa de concessão e expedição do certificado','marcas/vigencia'],
 ['Contagem de 36 meses para solicitar exame técnico ao INPI','patentes/procedimento'],
 ['Mostrei uma invenção em congresso antes de depositar','patentes/divulgacao'],
 ['Quando fiscalizam soluções de aferição de idade, março de 2027','internet/infancia'],
 ['Negativa de pedido da Lei de Acesso à Informação e habeas data','internet/acesso'],
];
let first=0, top5=0;
for(const [q,id] of cases){
  const results=LocalSearch.search(q);
  const rank=results.findIndex(r=>r.id===id)+1;
  first+=rank===1;
  top5+=rank>=1&&rank<=5;
  console.log(JSON.stringify({q,rank:rank||null,first:results[0]?.id??null}));
}
assert.ok(top5>=8,`Expansão: só ${top5}/12 no top 5`);
console.log(`Busca da expansão: ${first}/12 na primeira posição e ${top5}/12 entre as cinco primeiras (cenários dirigidos).`);
