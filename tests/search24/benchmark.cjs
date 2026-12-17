'use strict';
/* Reproduces frozen grouped partial-qrels evaluation; no external services. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const [engineDir='.',corpusDir=engineDir,label='candidate',method='hybrid',fixture='reserva']=process.argv.slice(2);
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const hashes={reserva:'f27c2a740ae77be83815cef3d4cd2b0fc5b3b846c92e6bc706e07d9840e9e382',known:'d0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23'};
assert(hashes[fixture], 'reserva ou known');
const doc=fs.readFileSync(path.join(__dirname,fixture==='reserva'?'reserva.tsv':'../search23/avaliacao.tsv'));
assert.equal(sha(doc),hashes[fixture], 'fixture congelada divergente');
const ef=path.join(engineDir,'assets/search.js'),cf=path.join(corpusDir,'data/search.js');
const engine=fs.readFileSync(ef),corpus=fs.readFileSync(cf);
const ctx=vm.createContext({});ctx.window=ctx;
const load=performance.now();
vm.runInContext(corpus.toString(),ctx,{filename:'data/search.js'});
vm.runInContext(engine.toString(),ctx,{filename:'assets/search.js'});
const init=performance.now()-load;
const api=ctx.LocalSearch,idx=ctx.SEARCH_INDEX;
assert(api && typeof api.search==='function' && Array.isArray(idx.records)&&idx.records[0]?.id,'motor/corpus incompatíveis com API de avaliação');
const rows=new Map(idx.records.map(d=>[d.id,d]));
const groups=new Set(idx.records.map(d=>d.parent||d.id));
const emptyJudgments=Object.fromEntries([...groups].sort().map(d=>[d,0]));
const arr=x=>Array.isArray(x)?Array.from(x):[];
const list=s=>s?s.split(',').filter(Boolean):[];
const normalize=s=>s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const identifyBuild=(dir,file,bytes)=>{
 const embedded=path.join(dir,'dist',file);
 if(!fs.existsSync(embedded)||sha(fs.readFileSync(embedded))!==sha(bytes))return null;
 return fs.readFileSync(path.join(dir,'dist/sw-version.txt'),'utf8').split('\n')[0].trim();
};
const evalLines=doc.toString('utf8').trim().split('\n').filter(l=>l&&!l.startsWith('#'));
const knownClass={'alvo':'alvo','negativo':'negativa','composto':'composta','exato':'exata','ambíguo':'ambigua'};
const T=evalLines.map((line,i)=>{
 const cols=line.split('|').map(s=>s.trim());
 const id=(fixture==='reserva'?'R':'Q')+String(i+1).padStart(3,'0');
 let cls,theme,query,source,facets,expectedScope,expectedRefs;
 if(fixture==='reserva'){
  [cls,theme,query,source='',facets='',expectedRefs='',expectedScope='']=cols;
 }else{
  const [group,kind,text,g3='',g2='',g1='',a='',ex='']=cols;
  cls=knownClass[kind];theme=group;query=text;
  source=[...list(g3).map(x=>x+'=3'),...list(g2).map(x=>x+'=2'),...list(g1).map(x=>x+'=1')].join(',');
  facets=a?a.split(';').map(x=>x.split('>')[1]).join(';'):'';
  expectedRefs=ex?ex.replace(/^legislacao\//,'')+'!indexado':'';
  expectedScope=cls==='ambigua'?/\bart(?:igo)?\.?\s*\d/i.test(query)?'pedir-lei':'pedir-tema':cls==='negativa'?'abster':'';
 }
 const judged=list(source).map(x=>{const [group,grade]=x.split('=');return [group,Number(grade)];});
 assert(judged.every(([g,d])=>groups.has(g)&&[1,2,3].includes(d)),id+' qrel inválida: '+JSON.stringify(judged.filter(([g,d])=>!groups.has(g)||![1,2,3].includes(d))));
 assert.equal(new Set(judged.map(x=>x[0])).size,judged.length,id);
 const negative=['negativa','indisponivel'].includes(cls);
 const expectations=expectedRefs?list(expectedRefs).map(x=>{const [target,state]=x.split('!');return {target,state}}):[];
 const aspects=facets?facets.split(';').map(s=>s==='-'?null:list(s.replace(/^\+/, ''))):[];
 return {id,cls,theme,query,judgments:negative?emptyJudgments:Object.fromEntries(judged),judgments_complete:negative,aspects,expectedScope,expectedRefs:expectations};
});
assert.equal(new Set(T.map(x=>normalize(x.query))).size,T.length);
function recordList(raw){
 return Array.isArray(raw)?arr(raw):arr(raw?.records??raw?.results);
}
function execute(q){
 if(method==='hybrid')return recordList(api.search(q));
 if(method==='bm25'){
  assert.equal(typeof api.variant,'function','variante BM25 não exposta');
  return recordList(api.variant(q,'bm25',18));
 }
 assert.equal(typeof api.variant,'function','variante não exposta');
 assert.equal(typeof api.assess,'function','motor não implementa opções de ablação');
 assert(['no-scope','no-segmentation'].includes(method),'nome de ablação inválido');
 return recordList(api.variant(q,method,18));
}
function refText(raw){
 if(!raw)return null;
 if(typeof raw==='string')return raw.replace(/^legislacao\//,'');
 const l=raw.law??raw.source??raw.norm;
 const a=raw.a??raw.article??raw.num;
 return l&&a?String(l)+'/'+String(a).toLowerCase():null;
}
function references(q){
 const x=(typeof api.citations==='function'&&method!=='no-segmentation'?api.citations(q):api.article?.(q));
 return (Array.isArray(x)?Array.from(x):Array.isArray(x?.references)?arr(x.references):x?[x]:[]).map(r=>{
  const normalized=refText(r);
  return {ref:normalized,recognized:!!normalized, status:r?.status??r?.state??null, part:r?.part??r?.locator??null};
 });
}
function groupOf(r){
 const id=(typeof r==='string'?r:r?.record?.id??r?.id);
 return (typeof r==='object'?(r.parent??r.record?.parent):null)||rows.get(id)?.parent||id;
}
function shapeExplanation(answer){
 if(!answer)return null;
 return {
  mode: answer.mode??answer.action??null,
  reason: typeof answer.reason==='string'?answer.reason:null,
  records: recordList(answer.records??answer.blocks??[]).map(groupOf).filter(Boolean),
  choices:arr(answer.choices).map(x=>typeof x==='string'?x:x?.id??x?.title).filter(Boolean),
  aspects:arr(answer.aspects??answer.parts).map(a=>({
    label:String(a.label??a.query??a.text??'').slice(0,400), mode:a.mode??a.action??null,
    records:recordList(a.records??a.blocks??[]).map(groupOf).filter(Boolean)
  }))
 };
}
const cold=performance.now();execute(T[0].query);const first=performance.now()-cold;
for(let i=0;i<3;i++)for(const t of T)execute(t.query);
const sample=T.map(()=>[]);
for(let r=0;r<12;r++)for(let i=0;i<T.length;i++){
 const j=(i+r*43)%T.length,t=performance.now();
 execute(T[j].query);sample[j].push(performance.now()-t);
}
const perc=(x,p)=>+([...x].sort((a,b)=>a-b)[Math.ceil(x.length*p)-1]).toFixed(6);
const queries=T.map((t,i)=>{
 const rec=execute(t.query);
 const answer=typeof api.explain==='function'?api.explain(t.query,rec,'',method!=='no-segmentation',method):null;
 const sug=typeof api.suggest==='function'?recordList(api.suggest(t.query)).slice(0,10).map(groupOf):null;
 const classify=api.assess??api.decide;
 const disposition=typeof classify==='function'?classify(t.query,method):null;
 return {...t,
  scope:disposition===null?null:typeof disposition==='string'?disposition:{mode:disposition.mode??disposition.action??disposition.scope??null,reason:disposition.reason??null,reasons:arr(disposition.reasons)},
  ranking:[...new Set(rec.map(groupOf).filter(Boolean))].slice(0,10),
  retrieved:rec.map(d=>typeof d==='string'?d:d.id).slice(0,10),
  explanation:shapeExplanation(answer),references:references(t.query),suggestions:sug,
  latency_ms:perc(sample[i],.5)
 };
});
const flat=sample.flat();
console.log(JSON.stringify({
 label,method,fixture,fixture_sha256:sha(doc),harness_sha256:sha(fs.readFileSync(__filename)),engine_version:identifyBuild(engineDir,'assets/search.js',engine),
 corpus_build:identifyBuild(corpusDir,'data/search.js',corpus),engine_sha256:sha(engine),corpus_version:sha(corpus),runtime:process.version+' '+process.platform+'/'+process.arch,
 records:idx.records.length,groups:groups.size,index_bytes:corpus.length,
 timing:{one_load_ms:+init.toFixed(6),first_query_ms:+first.toFixed(6),p50_ms:perc(flat,.5),p95_ms:perc(flat,.95),samples:flat.length,scope:'Node local, parse+load uma amostra, ranking aquecido sem digitação/DOM'},
 queries
},null,2));
