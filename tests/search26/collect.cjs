'use strict';
/* Local offline capture; do not run on the final reserve before an explicit freeze. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),
 {performance}=require('node:perf_hooks');
const [scenario,engineRoot,corpusRoot,label,variant='hybrid',...engineScripts]=process.argv.slice(2);
if(!scenario||!engineRoot||!corpusRoot||!label)throw Error('collect.cjs GOLD ENGINE_ROOT CORPUS_ROOT LABEL [VARIANT] [ENGINE_SCRIPT ...]');
const scripts=engineScripts.length?engineScripts:['assets/search.js'];
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const input=fs.readFileSync(scenario),gold=JSON.parse(input), scriptHashes={};
const sandbox=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder});sandbox.window=sandbox;
const start=performance.now();
const load=(root,part)=>{
 const data=fs.readFileSync(path.join(root,part));
 scriptHashes[part]=sha(data);
 vm.runInContext(data.toString('utf8'),sandbox,{filename:part});
};
load(corpusRoot,'data/search.js');
for(const s of scripts)load(engineRoot,s);
const loaded=performance.now()-start;
const api=sandbox.LocalSearch,idx=sandbox.SEARCH_INDEX;
if(typeof api?.search!=='function'||!Array.isArray(idx?.records))throw Error('Não carregou motor/índice');
const table=new Map(idx.records.map(r=>[r.id,r]));
const a=x=>Array.isArray(x)?Array.from(x):[];
const val=x=>typeof x==='string'?x:x?.id??x?.record?.id??x?.ref?.id??null;
const parent=x=>table.get(val(x))?.parent||x?.parent||val(x);
const uniq=x=>[...new Set(x.filter(Boolean))];
const recs=x=>Array.isArray(x)?a(x):a(x?.records??x?.results??x?.blocks);
const names=x=>uniq(recs(x).map(parent));
const clean=x=>{if(x===undefined)return null;return x};
const labels=Object.fromEntries(Object.entries({
 supported:['answer','supported','reference','normative','procedural','exact','exact-device','device','legislation'],
 historical:['historical','historical-device','reference-historical'],
 ambiguous:['ambiguous','choose','clarify','ambiguous-article','article-choice','choose-topic','choose-law','context','ambiguous-device','needs-context','needs-clarification'],
 unavailable:['unavailable','indisponivel','unavailable-lookup','lookup-unavailable','factual-unavailable','fact-not-accessible'],
 individual:['individual','case-dependent','individual-decision','needs-authority'],
 outside:['out-of-scope','outside','fora-do-escopo','out-of-domain'], 
 unsupported:['none','unsupported','unverified-subdivision','missing-device','missing-evidence','not-indexed','out-of-corpus','no-evidence','unverified-device','blocked-device','unverified-reference'],
 budget:['over-limit','budget','not-processed','outside-budget','deferred','overflow'],
 unresolved:['unresolved','partial','uninterpreted'],
 compound:['compound','mixed','multiple'],
}).flatMap(([k,L])=>L.map(v=>[v,k])));
function stateOf(x){
 const r=x?.state?.mode??x?.state??x?.mode??x?.status??null;
 return labels[r]??r;
}
function spanOf(x){
 if(!x)return null;
 if(typeof x==='string')return {text:x};
 const text=x.text??x.label??x.original??x.value??x.raw??x.query??null;
 const start=x.start??x.from??x.begin??x.offset??null;
 const end=x.end??x.to??(typeof start==='number'&&typeof text==='string'?start+text.length:null);
 return {text,start,end};
}
function spansIn(raw,q){
 const reports=[...a(raw.spans),...a(raw.originalSpans),...a(raw.segments)];
 const self=spanOf(raw);
 const verified=[];
 for(const x of reports.length?reports:[self]){
  const s=spanOf(x);if(!s)continue;
  if(Number.isInteger(s.start)&&Number.isInteger(s.end)&&s.start>=0&&s.end>s.start&&s.end<=q.length){
   verified.push({...s,observed:q.slice(s.start,s.end),offsetExists:true,offsetMatches:typeof s.text==='string'&&s.text===q.slice(s.start,s.end)});
  }else if(s.text)verified.push({...s,offsetExists:false,offsetMatches:false});
 }
 return verified;
}
function ref(r){
 if(!r)return null;
 const law=r.law??r.source??r.norm??null;
 const number=r.a??r.article??r.num??r.number??null;
 const target=r.target??(law&&number?law+'/'+String(number).toLowerCase():null);
 return {target,number,locator:r.locator??r.part??null,historical:!!r.historical,status:r.status??r.state??null};
}
function shape(x,q,assumeText=false){
 const src=x?.evidence??x?.evidences??x?.proof??[];
 const sources=a(src).map(p=>{
  const r=p.records??p.groups??p.record??[];const wrap=Array.isArray(r)?r:r?[r]:[];
  return {recordIds:uniq(wrap.map(val).concat([val(p)])),section:p.section??p.sectionId??null,
   source:p.source??p.law??null,anchor:p.anchor??null,kind:p.kind??p.role??null,status:p.status??null, text:p.text??null,refs:a(p.refs??p.references),parent:p.parent??null,
   direct:p.direct??null};
 });
 const recordIds=uniq(recs(x?.records??x?.blocks??[]).map(val));
 const groups=uniq([...names(x?.sections??[]),...names(x?.records??x?.blocks??[])]);
 const kind=x?.kind??x?.intent?.kind??x?.intent??null;
 const item={
  id:x.id??x.objectiveId??null,text:x.text??x.label??x.original??x.query??(assumeText?q:null),
  original:x.original??null,start:x.start??null,end:x.end??null,spans:spansIn(x,q),
  state:stateOf(x),mode:x.mode??null,scope:x.scope??null,
  kind:typeof kind==='object'?kind?.mode??null:kind,action:x.action??null,object:x.object??null,
  conditionTexts:[...a(x.conditions),...a(x.qualifiers),...a(x.negations),...a(x.inherited),...a(x.context),...a(x.contextSpans)].map(spanOf).filter(y=>y?.text),
  sections:groups,recordIds,candidateGroups:names(x.candidates??x.candidateRecords??[]),contextGroups:names(x.contextRecords??x.context??[]),sources,hasExplicitEvidence:Array.isArray(x.evidence)||Array.isArray(x.evidences),
  citations:[...a(x.references),...a(x.citations),x.device,x.citation].map(ref).filter(Boolean),
  reasons:[...a(x.reasons),...a(x.intentReasons)].filter(Boolean),
 };
 if(!item.spans.length&&assumeText)item.spans=[{text:q,start:0,end:q.length,observed:q,offsetExists:false,offsetMatches:false,assumption:'legacy whole-query'}];
 return item;
}
function results(q){
 return recs(variant==='hybrid'?api.search(q):api.variant(q,variant,18));
}
function display(q,ranking){
 const r=api.explain?.(q,ranking,'',variant!=='no-segmentation',variant);
 if(!r)return {root:null,shown:[]};
 const parts=a(r.aspects).length?a(r.aspects):a(r.objectives).length?a(r.objectives):[r];
 return {root:r.mode??null,shown:parts.map(x=>shape(x,q,parts.length===1))};
}
function outcome(r){
 const begin=performance.now(), q=r.query;
 const ranking=results(q), rankMs=performance.now()-begin;
 const plan=api.plan?.(q,variant)??null;
 const planParts=a(plan?.objectives).length?a(plan.objectives):a(plan?.aspects);
 const answer=display(q,ranking);
 const refs=a((variant==='no-segmentation'?null:api.citations?.(q))??[api.article?.(q)]).map(ref).filter(Boolean);
 const conversion=[...a(plan?.unresolved),...a(plan?.uncovered),...a(plan?.remaining)];
 if(typeof plan?.continuation==='string')conversion.push(plan.continuation);
 else if(plan?.continuation&&typeof plan.continuation==='object'){
  conversion.push(...a(plan.continuation.parts),...a(plan.continuation.spans));
  if(plan.continuation.text)conversion.push(plan.continuation);
 }
 let planned=planParts.map(t=>shape(t,q,planParts.length===1));
 if(!planned.length&&!plan)planned=answer.shown;
 const remainder=conversion.map(x=>({...spanOf(x),reason:x?.reason??null})).filter(x=>x.text||Number.isInteger(x.start));
 return {
  id:r.id,ranking:names(ranking).slice(0,10),retrieved:uniq(ranking.map(val)).slice(0,18),
  suggestion:variant==='hybrid'&&api.suggest?names(api.suggest(q)).slice(0,10):null,
  planMode:plan?.mode??null,planSegments:a(plan?.segments).map(x=>({...spanOf(x),role:x.role??null,objectiveIds:a(x.objectives)})),
  planned,shown:answer.shown,answerMode:answer.root,refs,remainder,hasExplicitPlan:!!plan,
  rank_ms:+rankMs.toFixed(6)
 };
}
for (const q of gold) results(q.query);
const all=gold.map(outcome);
const built=root=>{const p=path.join(root,'dist','sw-version.txt');return fs.existsSync(p)?fs.readFileSync(p,'utf8').split(/\r?\n/)[0]:null};
console.log(JSON.stringify({label,variant,node:process.version,platform:process.platform,compiledBuild:built(engineRoot),
 corpusBuild:built(corpusRoot),loaded_ms:+loaded.toFixed(5),gold_sha256:sha(input),asset_sha256:scriptHashes,
 maxQuery:clean(api.maxQuery),maxSuggest:clean(api.maxSuggest),
 records:idx.records.length,parents:new Set(idx.records.map(parent)).size,index_bytes:fs.statSync(path.join(corpusRoot,'data/search.js')).size,
 parent_map:Object.fromEntries([...table].map(([k,v])=>[k,v.parent||k])),queries:all},null,2));
