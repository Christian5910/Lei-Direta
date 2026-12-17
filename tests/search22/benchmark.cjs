'use strict';
/* Offline WQF F12: graded judgments are frozen before comparing any results. */
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');
const assert = require('node:assert/strict');
const method = process.env.SEARCH_VARIANT || 'hybrid';
const [partition='dev', engine='assets/search.js', index='data/search.js'] = process.argv.slice(2);
const checksums = {dev:'4ac280bb5481279718a0321ac2e7685f901412aaeb4e978558941e07889e0123',
                  heldout:'feb0d5876f44edcd548c7af2a3b46071daf712bf7358146f2f2ec1aceed4c2ef'};
const sha = buf => createHash('sha256').update(buf).digest('hex');
assert.ok(Object.hasOwn(checksums,partition), 'partition: dev|heldout');
const source = readFileSync(join(__dirname,partition+'.tsv'));
assert.equal(sha(source),checksums[partition],'O conjunto congelado foi alterado.');
const script = readFileSync(engine), corpus = readFileSync(index);
const w = vm.createContext({});
w.window = w;
vm.runInContext(corpus.toString('utf8'),w,{filename:index});
vm.runInContext(script.toString('utf8'),w,{filename:engine});
const rows = w.SEARCH_INDEX.records, engineApi = w.LocalSearch;
const byId = Object.fromEntries(rows.map(r=>[r.id,r]));
const allTopics = new Set(rows.map(r=>r.parent||r.id));
function lsaOnly(query,limit) {
  // Corpus identical to hybrid. No article rules, fuzzy matching or editorial priors.
  const index=w.SEARCH_INDEX, d=index.vectors[0].length, input=new Array(d).fill(0), counts=new Map();
  for(const term of engineApi.tok(query))counts.set(term,(counts.get(term)||0)+1);
  for(const [term,n] of counts){
    if(!Object.hasOwn(index.vocabulary,term))continue;
    const k=index.vocabulary[term], weight=(1+Math.log(n))*index.idf[k];
    for(let i=0;i<d;i++)input[i]+=weight*index.components[k][i];
  }
  const norm=Math.hypot(...input);if(!norm)return [];
  const scored=rows.map((r,k)=>({r,score:index.vectors[k].reduce((s,v,i)=>s+v*input[i],0)/norm}))
    .filter(x=>x.score>=.22).sort((a,b)=>b.score-a.score);
  const groups=new Set(),out=[];
  for(const x of scored){const id=x.r.parent||x.r.id;if(!groups.has(id)){groups.add(id);out.push(x.r);}}
  return out.slice(0,limit);
}

const testRows = source.toString('utf8').trim().split('\n').filter(s=>!s.startsWith('#')).map(row=>{
  const [id,kind,query,judged,rationale] = row.split('|');
  assert.ok(id&&kind&&query&&judged&&rationale,id);
  const known=judged !== '−';
  const refs=known?Object.fromEntries(judged.split(';').map(j=>{
    const [doc,grade]=j.split('=');
    assert.match(grade,/^[0-3]$/);
    return [doc, Number(grade)];
  })):Object.fromEntries([...allTopics].map(d=>[d,0]));
  // New editorial records absent in an older index do not change the judged universe for its run.
  const judgments=Object.fromEntries(Object.entries(refs).filter(([d])=>allTopics.has(d)));
  assert.ok(!known||Object.values(judgments).some(g=>g>0),'Nenhum ID relevante presente: '+id);
  function run() {
    const opts=kind==='prefixo';
    const raw=method==='lsa'?lsaOnly(query,opts?10:18):engineApi.variant ? engineApi.variant(query,method,opts?10:18) :
      opts ? engineApi.suggest(query) : engineApi.search(query);
    // Compare stable topical groups, not a gain from extra article copies. Retain actual IDs.
    return [Array.from(new Set(Array.from(raw, r=>r.parent||r.id))).slice(0,10),Array.from(raw,r=>r.id).slice(0,10)];
  }
  return {id,kind,query,rationale,judgments,judgments_complete:!known,run};
});
assert.equal(new Set(testRows.map(x=>x.id)).size,testRows.length,'IDs repetidos');
for(let i=0;i<4;i++) for (const t of testRows) t.run();
const latency = testRows.map(()=>[]);
for(let repeat=0;repeat<15;repeat++){
  for(let i=0;i<testRows.length;i++){
    const j=(i+repeat)%testRows.length, start=performance.now();
    testRows[j].run(); latency[j].push(performance.now()-start);
  }
}
const p = (xs,v)=>xs.sort((a,b)=>a-b)[Math.ceil(xs.length*v)-1];
const output = testRows.map(({run,...t},i)=>{
  const [ranking,retrieved]=run();
  assert.ok(retrieved.every(d=>byId[d]),t.id);
  return {...t,ranking,retrieved,latency_ms:+p(latency[i],.5).toFixed(6)};
});
const flat=latency.flat();
console.log(JSON.stringify({dataset:partition,method,corpus_version:sha(corpus),engine_version:sha(script),
  evaluation_version:checksums[partition],harness_version:sha(readFileSync(__filename)),runtime:process.version+' '+process.platform+'/'+process.arch,
  indexBytes:corpus.length,records:rows.length,groups:allTopics.size,latency:{calls:flat.length,p50_ms:+p(flat,.5).toFixed(6),
  p95_ms:+p(flat,.95).toFixed(6),scope:'motor Node local aquecido, inclui projeção de IDs, sem baixar, montar interface ou esperar debounce'},
  queries:output},null,2));
