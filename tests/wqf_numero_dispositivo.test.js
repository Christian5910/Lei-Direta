const assert = require('node:assert/strict');
global.window = global;
require('../data/search.js');
require('../assets/search.js');

const sample = LocalSearch.search('Artigo 52 da LGPD');
assert.ok(sample.length);
assert.ok(sample[0].sourceArticles.includes('lgpd/52'));
assert.equal(LocalSearch.article('Artigo 999 da LGPD').a, '999');
assert.deepEqual(LocalSearch.search('Artigo 999 da LGPD'), []);
assert.deepEqual(LocalSearch.suggest('Artigo 999 da LGPD'), []);
assert.ok(LocalSearch.search('O que é uma patente?').some(x => x.id === 'patentes/definicao'));
console.log('OK: consulta numerada não confunde dispositivo ausente do índice com resultado temático.');
