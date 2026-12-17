'use strict';
/* Frozen internal editorial benchmark. Expected corpus IDs come from the 2.2 routes.
   No browser timings or claims of end-user evaluation. Falls back to public engine
   from the exact package path supplied, never reaches a network service. */
const fs = require('node:fs');
const {join, basename} = require('node:path');
const {createHash} = require('node:crypto');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');
const assert = require('node:assert/strict');
const FILTERED = 'd0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23';
const sha = b => createHash('sha256').update(b).digest('hex');
const norm = q => q.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const [dir='.', label='candidate', corpusDir=dir, method='hybrid'] = process.argv.slice(2);
assert(['hybrid','bm25'].includes(method), 'Método reconhecido: hybrid ou bm25');
const fixture=fs.readFileSync(join(__dirname,'avaliacao.tsv'));
assert.equal(sha(fixture),FILTERED,'O conjunto recebido não corresponde ao congelado');
const engine = fs.readFileSync(join(dir,'assets/search.js'));
const corpus = fs.readFileSync(join(corpusDir,'data/search.js'));
const context = vm.createContext({});
context.window=context;
const startLoad=performance.now();
vm.runInContext(corpus.toString(),context,{filename:'data/search.js'});
vm.runInContext(engine.toString(),context,{filename:'assets/search.js'});
const loadMs=performance.now()-startLoad;
const idx=context.SEARCH_INDEX, api=context.LocalSearch;
assert(api && typeof api.search==='function' && Array.isArray(idx.records),'Exposição compatível com 2.2');
assert(method!=='bm25'||typeof api.variant==='function','Ablação BM25 indisponível no motor');
const groups=new Set(idx.records.map(o=>o.parent||o.id));
const indexedIds=new Set(idx.records.map(o=>o.id));
const negativeJudgments=Object.fromEntries([...groups].sort().map(d=>[d,0]));
const idsOf=x=>x.split(',').filter(Boolean);
const tests=fixture.toString('utf8').trim().split('\n').filter(l=>l&&!l.startsWith('#')).map((l,i)=>{
 const [theme,cls,query,g3='',g2='',g1='',requirements='',exact='']=l.split('|');
 const id='Q'+(++i).toString().padStart(3,'0');
 const parsed=[...idsOf(g3).map(x=>[x,3]),...idsOf(g2).map(x=>[x,2]),...idsOf(g1).map(x=>[x,1])];
 assert.equal(new Set(parsed.map(x=>x[0])).size,parsed.length,id+' duplicação de julgamento');
 const judgments=cls==='negativo' ? negativeJudgments : Object.fromEntries(parsed);
 const aspects=requirements?Object.fromEntries(requirements.split(';').map(x=>{
   const [a,b]=x.split('>'); return [a,idsOf(b)];
 })):null;
 assert(parsed.every(([x])=>groups.has(x)),id+' grupo estável ausente no corpus: '+parsed.filter(([x])=>!groups.has(x)).map(x=>x[0]).join(', '));
 assert(!exact||indexedIds.has(exact),id+' dispositivo indexado ausente');
 assert.equal(Boolean(aspects),cls==='composto');
 assert.equal(Boolean(exact),cls==='exato');
 assert.equal(!parsed.length,cls==='negativo');
 assert(!aspects||Object.values(aspects).every(xs=>xs.every(d=>judgments[d]>=2)),id);
 return {id,theme,cls,query,judgments,judgments_complete:cls==='negativo',aspects,exact:exact||null};
});
assert.equal(tests.length,225);
assert.equal(new Set(tests.map(x=>norm(x.query))).size,tests.length);
function run(q) {
 const records=Array.from(method==='bm25'?api.variant(q,'bm25',18):api.search(q));
 return records;
}
const queryCold = performance.now();
run(tests[0].query);
const coldMs=performance.now()-queryCold;
for(let i=0;i<3;i++)for(const x of tests)run(x.query);
const samples=tests.map(()=>[]);
const loops=12;
for(let r=0;r<loops;r++)for(let i=0;i<tests.length;i++){
 const j=(i+r*43)%tests.length,t=performance.now();
 run(tests[j].query);samples[j].push(performance.now()-t);
}
const pct=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1];
const queries=tests.map((q,i)=>{
 const records=run(q.query), ranking=Array.from(new Set(records.map(x=>x.parent||x.id))).slice(0,10);
 const retrieved=records.map(x=>x.id).slice(0,10);
 const classified=typeof api.article==='function' ? api.article(q.query) : null;
 const explanation=typeof api.explain==='function' ? api.explain(q.query,records) : null;
 const explanations=explanation?.records ?? explanation?.blocks ?? [];
 return {...q,ranking,retrieved,classified:classified?JSON.parse(JSON.stringify(classified)):null,
  explain:explanation?{mode:explanation.mode,ids:Array.from(explanations,r=>r?.parent||r?.record?.parent||r?.id||r?.record?.id||null)}:null,
  latency_ms:+pct(samples[i],.5).toFixed(6)};
});
const times=samples.flat();
console.log(JSON.stringify({label,method,dataset:'225 perguntas internas v2.3',fixture_sha256:FILTERED,harness_sha256:sha(fs.readFileSync(__filename)),engine_sha256:sha(engine),corpus_version:sha(corpus),index_bytes:corpus.length,records:idx.records.length,unique_groups:groups.size,runtime:process.version+' '+process.platform+'/'+process.arch,
  timing:{index_parse_and_engine_load_ms:+loadMs.toFixed(6),first_query_ms:+coldMs.toFixed(6),p50_ms:+pct(times,.5).toFixed(6),p95_ms:+pct(times,.95).toFixed(6),samples:times.length,scope:'Node/V8 local sem rede, DOM ou debounce. Carga e primeira consulta: apenas 1 amostra por execução.'},queries},null,2));
