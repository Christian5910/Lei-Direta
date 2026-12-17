const assert = require('node:assert/strict');
const path = require('node:path');

global.window = global;
require('../data/search.js');
const baseline = process.env.SEARCH_BASELINE;
require(baseline ? path.resolve(baseline) : '../assets/search.js');

const tests = [
  ['Onde o INPI divulga o andamento de um pedido?', 'procedimentos/acompanhar', 'glossario/26'],
  ['Por quantos anos a invenção fica protegida?', 'patentes/vigencia'],
  ['Quero que parem de usar e apaguem os meus dados pessoais', 'lgpd/direitos'],
  ['A loja vazou meu cadastro, o que ela deve comunicar?', 'lgpd/seguranca'],
  ['Quem recebe os pedidos de privacidade da empresa?', 'lgpd/encarregado', 'glossario/30'],
  ['A base dos meus assinantes vai para um serviço de fora do país', 'lgpd/transferencia'],
  ['O nome fantasia de uma empresa já foi aceito e quero derrubar o registro', 'marcas/nulidade'],
  ['Um sistema de pontuação decidiu a recusa sozinho; consigo pedir uma nova avaliação?', 'lgpd/decisoes-automatizadas', 'glossario/42'],
  ['Comprei de uma loja virtual e mudei de ideia', 'procedimentos/consumo-online', 'glossario/33'],
  ['Há algum custo anual para deixar o pedido de patente de pé?', 'patentes/exame-anuidades', 'patentes/vigencia', 'glossario/16'],
  ['Posso colocar uma música que peguei de outro canal no meu vídeo?', 'direitos-autorais/uso'],
  ['Posso ler parte da obra na aula e citar o autor no meu trabalho?', 'direitos-autorais/citacao', 'direitos-autorais/uso', 'glossario/45'],
  ['Em que momento um romance antigo fica livre para republicação?', 'direitos-autorais/vigencia', 'glossario/10'],
  ['Qual a maior cobrança por descumprimento da lei de dados?', 'responsabilidade/lgpd', 'lgpd/sancoes', 'ferramentas/multas'],
  ['Um visitante clicou no vídeo incorporado e o player coletou dados', 'lgpd/cookies', 'internet/integracoes'],
  ['Quem tem direito sobre o código que escrevi para meu patrão?', 'software/titularidade'],
  ['Como saber se distribuo meu programa junto com a biblioteca de terceiros?', 'software/licencas'],
  ['Quero pedir que me mandem cópia do que a empresa sabe a meu respeito', 'lgpd/direitos'],
  ['O servidor registra IP e horário quando alguém entra. Quanto tempo pode guardar?', 'internet/registros'],
  ['Não responderam ao meu pedido de acesso a dados do governo', 'internet/prazo-lai', 'internet/acesso'],
];
const negatives = [
  'receita de bolo de chocolate', 'partida de vôlei', 'previsão meteorológica amanhã', 'onde assistir série coreana',
  'nome dos planetas de Star Wars', 'melhor remédio para dor de cabeça', '💡', '1234567890987654321',
  'o cachorro comeu o contrato de aluguel', 'quais leis trabalhistas sobre férias e FGTS estão em vigor'
];
const ranks = tests.map(([q, ...ids]) => {
  const hits = LocalSearch.search(q);
  const rank = hits.findIndex(r => ids.includes(r.id)) + 1;
  console.log(JSON.stringify({q, rank: rank || null, first: hits[0]?.id || null}));
  return rank;
});
console.log(JSON.stringify({ first: ranks.filter(r => r === 1).length,
  top5: ranks.filter(r => r && r <= 5).length,
  mrr: +(ranks.reduce((n, r) => n + (r ? 1 / r : 0), 0) / tests.length).toFixed(3),
  total: tests.length,
  negativesEmpty: negatives.filter(q => !LocalSearch.search(q).length).length,
  negativesTotal: negatives.length,
}));
if (!baseline) {
  assert.ok(ranks.filter(r => r && r <= 5).length >= 16);
  assert.ok(ranks.filter(r => r === 1).length >= 12);
  assert.ok(negatives.filter(q => !LocalSearch.search(q).length).length >= 9);
  for (const q of ['', 'a', 'pa', '  pa ', '...', '!!!', 'art.']) assert.deepEqual(LocalSearch.suggest(q), [], q);
  const prefix = LocalSearch.suggest('pat');
  assert.equal(prefix[0]?.id, 'patentes/definicao');
  assert.ok(prefix.length <= 10 && prefix.length > 0);
  assert.ok(LocalSearch.suggest('  PATEMTE? ').some(r => r.id === 'patentes/definicao'));
  assert.ok(LocalSearch.suggest('Expiração de propriedade intelectual').some(r => r.id === 'patentes/vigencia'));
  assert.equal(LocalSearch.article('artigo 52 da LGPD').law,'lgpd');
  assert.ok(LocalSearch.suggest('artigo 52 da LGPD').some(r => r.sourceArticles.includes('lgpd/52')));
  assert.deepEqual(LocalSearch.suggest('xzyplkjr'), []);
  assert.equal(new Set(prefix.map(r => r.id)).size, prefix.length);
  const samples = ['pat', 'lgpd', 'artigo 18 da LGPD', ...tests.map(t=>t[0])];
  const durations = Array.from({length:230},(_,i) => {
    const start=performance.now(); LocalSearch.suggest(samples[i%samples.length]);
    return performance.now()-start;
  }).sort((a,b)=>a-b);
  console.log(JSON.stringify({scenario:'only local ranking; no UI or index load', p50Ms:+durations[115].toFixed(3), p95Ms:+durations[218].toFixed(3)}));
  console.log('OK: busca ao digitar, desde 3 caracteres; até 10 resultados, prefixos, erros, artigo e negativas.');
}
