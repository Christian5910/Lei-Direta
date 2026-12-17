/* WQF F12. No traffic, personal data, external packages or generated answer. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const [mode, enginePath = 'assets/search.js', indexPath = 'data/search.js', evaluation = 'original'] = process.argv.slice(2);
const frozen = {
  dev: 'de77341b247ed037456b2d40acf170afa212d9b08757011932ae03a80d66dfb0',
  holdout: '3551a7202c53ae1010ce036e903499f74089cfd0e9d64521a3e351e875743255',
};
assert.ok(Object.hasOwn(frozen,mode), 'Use: node tests/wqf_search_benchmark.cjs dev|holdout [motor.js] [índice.js] [original|expanded]');
assert.ok(evaluation==='original'|| mode==='holdout' && evaluation==='expanded', 'O complemento é para holdout expanded.');
const supplements=new Map();
let supplementVersion;
if(evaluation==='expanded'){
  const extra=fs.readFileSync(path.join(__dirname,'wqf_search_expansion.tsv'));
  supplementVersion=digest(extra);
  assert.equal(supplementVersion,'cbdc2b2fc33b8ee1a495ad50ccbea8ce4766a59d814999e5f7d6e0d728f3e54a');
  for(const line of extra.toString('utf8').trim().split('\n').filter(s=>!s.startsWith('#'))){
    const [id,annotations,note]=line.split('|');
    assert.ok(id && annotations && note && !supplements.has(id),id);
    supplements.set(id,{annotations,note});
  }
}
const data = fs.readFileSync(path.join(__dirname, 'wqf_search_'+mode+'.tsv'));
assert.equal(digest(data), frozen[mode], 'As consultas congeladas mudaram; versione o protocolo antes de reavaliar.');
const engine = fs.readFileSync(enginePath);
const index = fs.readFileSync(indexPath);
const context = vm.createContext({});
context.window = context;
vm.runInContext(index.toString('utf8'),context);
vm.runInContext(engine.toString('utf8'),context);
const docIds = new Set(context.SEARCH_INDEX.records.map(x => x.id));
assert.equal(docIds.size,context.SEARCH_INDEX.records.length);
const rows = data.toString('utf8').trim().split('\n').filter(line=>!line.startsWith('#')).map(line=>{
  const [id, category, text, raw, rationale] = line.split('|');
  assert.ok(id && category && text && raw && rationale, id);
  const supplement=supplements.get(id);
  const annotations=supplement?raw+';'+supplement.annotations:raw;
  const judgments = raw === '-' ? Object.fromEntries([...docIds].map(d=>[d,0])) :
    Object.fromEntries(annotations.split(';').map(pair => {
      const [d, v] = pair.split('=');
      assert.ok(docIds.has(d), 'ID anotado não existe no corpus selecionado: '+d);
      assert.match(v, /^[0-3]$/);
      return [d, Number(v)];
    }));
  const search = () => (category === 'prefixo' ? context.LocalSearch.suggest(text) : context.LocalSearch.search(text)).slice(0,10);
  return {id,category,text,rationale,...(supplement?{judgment_supplement:supplement.note}:{}),judgments,judgments_complete:raw==='-',search};
});
assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
for(let i=0;i<5;i++) for(const row of rows)row.search();
const durations = rows.map(()=>[]);
for(let sample=0;sample<25;sample++) for(let i=0;i<rows.length;i++){
  const offset=(i+sample)%rows.length;
  const t=performance.now();
  rows[offset].search();
  durations[offset].push(performance.now()-t);
}
const quantile = (vals,p) => vals[Math.ceil(vals.length*p)-1];
for(let i=0;i<rows.length;i++){
  const row = rows[i];
  row.ranking = Array.from(row.search(),x=>x.id);
  delete row.search;
  assert.equal(new Set(row.ranking).size,row.ranking.length);
  assert.ok(row.ranking.every(x=>docIds.has(x)),row.id);
  row.latency_ms = +quantile(durations[i].sort((a,b)=>a-b),.5).toFixed(6);
}
const flat=durations.flat().sort((a,b)=>a-b);
console.log(JSON.stringify({
  corpus_version:digest(index),engine_version:digest(engine),evaluation_version:frozen[mode],
  ...(supplementVersion?{supplement_version:supplementVersion}:{}),
  dataset:mode,evaluation,records:docIds.size,index_bytes:index.length,runtime:process.version+' '+process.platform+'/'+process.arch,
  latency:{samples:flat.length,repeats_by_query:25,median_ms:+quantile(flat,.5).toFixed(6),
    p95_ms:+quantile(flat,.95).toFixed(6),scope:'Node VM, busca aquecida sem carregar índice ou usar interface.'},
  queries:rows,
},null,2));
