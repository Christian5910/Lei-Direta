'use strict';
/* Harness local, sem rede; grupos pai, respostas por aspecto e parser separados. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),
 {createHash}=require('node:crypto'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const [engineDir='.',corpusDir=engineDir,label='25',lane='hybrid',fixture='reserva',rounds='3']=process.argv.slice(2);
const expectedHash={
 reserva:'20ce7936549016839b43499d064083dd2af21b5446239810c7b520eadf296a2c',
 known225:'d0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23',
 known162:'f27c2a740ae77be83815cef3d4cd2b0fc5b3b846c92e6bc706e07d9840e9e382'
};
const files={reserva:'reserva.tsv',known225:'../search23/avaliacao.tsv',known162:'../search24/reserva.tsv',comando:'comando.tsv'};
assert(files[fixture],fixture);
const sha=b=>createHash('sha256').update(b).digest('hex');
const relative=files[fixture];
const source=fs.readFileSync(process.env.REGRESSION_ROOT&&fixture.startsWith('known')?path.join(process.env.REGRESSION_ROOT,'tests',relative.slice(3)):path.join(__dirname,relative));
if(expectedHash[fixture])assert.equal(sha(source),expectedHash[fixture],'hash não corresponde ao conjunto congelado');
const epath='assets/search.js', ipath='data/search.js';
const engine=fs.readFileSync(path.join(engineDir,epath)), corpus=fs.readFileSync(path.join(corpusDir,ipath));
const ctx=vm.createContext({});ctx.window=ctx;
const init=performance.now();
vm.runInContext(corpus.toString(),ctx,{filename:ipath});
vm.runInContext(engine.toString(),ctx,{filename:epath});
const initMs=performance.now()-init, {LocalSearch:api,SEARCH_INDEX:idx}=ctx;
assert(api?.search && Array.isArray(idx?.records) && idx.records[0]?.id,'API/índice incompatível');
const table=new Map(idx.records.map(x=>[x.id,x]));
const array=x=>Array.isArray(x)?Array.from(x):[];
const uniq=x=>Array.from(new Set(x.filter(Boolean)));
const read=(x)=>typeof x==='string'?x:x?.id??x?.record?.id??x?.doc?.id??x?.ref?.id??null;
const group=x=>table.get(read(x))?.parent??(typeof x==='object'?x?.parent??x?.record?.parent:null)??read(x);
const subset=x=>Array.isArray(x)?array(x):array(x?.records??x?.results??x?.items??x?.blocks);
const fromGroups=x=>uniq(subset(x).map(group));
const arrIds=x=>uniq(subset(x).map(read));
const list=x=>x.split(',').map(s=>s.trim()).filter(Boolean);
const norm=s=>String(s??'').normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
function qrels(terms){
 const j={};for(const s of terms){const [id,g='3']=s.split('=');const d=Number(g);assert([1,2,3].includes(d),s);const key=group(id);j[key]=Math.max(j[key]??0,d);}
 return j;
}
function accumulate(aspects){const j={};for(const a of aspects){if(a.state!=='supported')continue;for(const [g,d] of Object.entries(a.j))j[g]=Math.max(j[g]??0,d);}return j;}
function expectedRef(x,status){
 if(!x)return null;
 const [key,marker]=x.split('@');const [target,locator]=key.split('#');
 return {target,locator:locator??null,status:marker??status??null};
}
function ownRow(cols){
 const [id,cls,theme,query,packed]=cols;
 const aspects=packed.split(';;').map(x=>{const [state,act,label,g='',ref='']=x.split('~');return{state,act,label,j:qrels(list(g)),ref:expectedRef(ref)};});
 return {id,cls,theme,query,aspects,expectedRefs:aspects.map(a=>a.ref).filter(Boolean),judgments:accumulate(aspects)};
}
const classes={alvo:'alvo',negativo:'negativa',composto:'composta',exato:'exata','ambíguo':'ambigua'};
function knownRow(cols,i){
 let id,cls,theme,query,rawJ,rawAspects,rawRefs,scope;
 if(fixture==='known225'){
  const [g,k,q,p3='',p2='',p1='',pp='',ex='']=cols;
  id='Q'+String(i+1).padStart(3,'0');cls=classes[k];theme=g;query=q;rawJ=[...list(p3).map(x=>x+'=3'),...list(p2).map(x=>x+'=2'),...list(p1).map(x=>x+'=1')];
  rawAspects=pp?pp.split(';').map(x=>x.split('>')[1]).join(';'):'';
  rawRefs=ex?ex.replace(/^legislacao\//,'')+'!indexado':'';
  scope=cls==='ambigua'?/\bart(?:igo)?\.?\s*\d/i.test(q)?'pedir-lei':'pedir-tema':cls==='negativa'?'abster':'';
 }else{
  let src;
  [cls,theme,query,src='',rawAspects='',rawRefs='',scope='']=cols;
  id='R'+String(i+1).padStart(3,'0');rawJ=list(src);
 }
 const refs=list(rawRefs).map(x=>{const [target,status]=x.split('!');return expectedRef(target,status);});
 const judgments=qrels(rawJ);
 let aspects=rawAspects?rawAspects.split(';').map(r=>r==='-'?{state:'other-abstain',j:{}}:{state:'supported',j:qrels(list(r.replace(/^\+/,'')))}):[];
 if(!aspects.length)aspects=[{state:cls==='negativa'?'other-abstain':cls==='indisponivel'?'unavailable':cls==='ambigua'?'ambiguous':'supported',j:judgments}];
 return {id,cls,theme,query,aspects,expectedScope:scope,expectedRefs:refs,judgments};
}
const rows=source.toString().split(/\r?\n/).filter(s=>s.trim()&&!s.startsWith('#')).map((s,i)=>{
 const cols=s.split('|').map(x=>x.trim());
 return fixture.startsWith('known')?knownRow(cols,i):ownRow(cols);
});
assert.equal(new Set(rows.map(x=>norm(x.query))).size,rows.length,'consultas normalizadas duplicadas');
const modeMap=Object.fromEntries(Object.entries({
 supported:['answer','supported','reference','normative','procedural','exact','historical','historical-device','exact-device','device','legislation','historical'],
 ambiguous:['ambiguous','choose','clarify','ambiguous-article','article-choice','choose-topic','choose-law','context','ambiguous-device'],
 unavailable:['unavailable','indisponivel','unavailable-lookup'],
 individual:['individual','case-dependent','individual-decision'],
 outside:['out-of-scope','outside','fora-do-escopo'],
 unsupported:['none','unsupported','unverified-subdivision','missing-device','missing-evidence','not-indexed','out-of-corpus','no-evidence','unverified-device'],
 budget:['over-limit','budget','not-processed','outside-budget'],
 compound:['compound','mixed','multiple']}).flatMap(([out,modes])=>modes.map(m=>[m,out])));
const getState=x=>{const raw=String(x?.state??x?.mode??x?.action??x??'');return modeMap[raw]??(raw||null);};
const extra={
 lexical:['lexical','bm25'], 'no-scope':['no-scope'], 'no-segmentation':['no-segmentation'],
 'legacy-intent':['legacy-intent'], 'linear-intent':['linear-intent']
};
const variants=api.variants??api.variantNames;
assert(lane==='hybrid'||extra[lane],lane);
let active=lane;
if(lane==='lexical'){
 active=typeof api.plan==='function'?'lexical':'bm25';
 if(Array.isArray(variants))active=extra.lexical.find(x=>variants.includes(x))??active;
}
function rank(q){if(lane==='hybrid')return subset(api.search(q));return subset(api.variant(q,active,18));}
if(lane!=='hybrid')assert(typeof api.variant==='function','ablação não exposta');
const isPlan=typeof api.plan==='function';
const about=(d,p,b)=>fs.existsSync(path.join(d,'dist',p))&&sha(fs.readFileSync(path.join(d,'dist',p)))===sha(b)&&fs.existsSync(path.join(d,'dist/sw-version.txt'))
 ?fs.readFileSync(path.join(d,'dist/sw-version.txt'),'utf8').trim():null;
function refs(q){
 const output=typeof api.citations==='function'&&lane!=='no-segmentation'?api.citations(q):api.article?.(q);
 return (Array.isArray(output)?array(output):Array.isArray(output?.references)?array(output.references):output?[output]:[]).map(r=>({
  target:(r.law??r.source??r.norm)?String(r.law??r.source??r.norm)+'/'+String(r.a??r.article??r.num).toLowerCase():null,
  number:r.a??r.article??r.num??null, locator:r.locator??r.part??null,
  historical:Boolean(r.historical), status:r.status??r.state??null
 }));
}
function shape(x, fallback=''){
 const evidence=x?.sections??x?.records??x?.blocks??x?.results??[];
 const recordIds=arrIds(evidence);
 const records=fromGroups(evidence);
 const state=getState(x);
 return {
  text:x?.text??x?.label??x?.query??x?.original??fallback,
  mode:x?.mode??null, rawState:x?.state??null,state,kind:x?.kind??null,
  records,recordIds,retained:fromGroups(x?.records??[]),
  reasons:array(x?.reasons),reason:x?.reason??null,
  references:x?.references??x?.citations??(x?.device?[x.device]:[]),
  keys:Object.keys(x??{}),
 };
}
const ms=(x)=>+x.toFixed(5);
const percentile=(xs,p)=>xs.length?ms([...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]):null;
const cold=performance.now();rank(rows[0].query);const coldMs=performance.now()-cold;
for(const r of rows)rank(r.query);
const ts=rows.map(()=>[]);
for(let j=0;j<Number(rounds);j++)for(let i=0;i<rows.length;i++){
 const k=(i+j*43)%rows.length,t=performance.now();rank(rows[k].query);ts[k].push(performance.now()-t);
}
const queries=rows.map((r,i)=>{
 const raw=rank(r.query);
 let start=performance.now();
 const plan=isPlan?api.plan(r.query,active):null;
 const planMs=isPlan?ms(performance.now()-start):null;
 const explanation=api.explain?.(r.query,raw,'',lane!=='no-segmentation',active)??null;
 const disposition=api.assess?.(r.query,active)??null;
 const a=plan&&Array.isArray(plan.aspects)?array(plan.aspects):explanation?.aspects?array(explanation.aspects):explanation?[explanation]:disposition?[disposition]:[];
 const output=a.map(x=>shape(x,r.query));
 const renderAtoms=(explanation?.aspects?array(explanation.aspects):explanation?[explanation]:[]).map(x=>shape(x,r.query));
 return {
  ...r, judgments_complete:false, utf16:r.query.length, ranking:uniq(raw.map(group)).slice(0,10), retrieved:arrIds(raw).slice(0,15),
  suggestions:lane==='hybrid'&&api.suggest?fromGroups(api.suggest(r.query)):null,
  decision:output, shown:renderAtoms, rootMode:explanation?.mode??null, planMode:plan?.mode??plan?.state??null,
  references:refs(r.query), assessment:disposition?{mode:disposition.mode??null,reasons:array(disposition.reasons),reason:disposition.reason??null}:null,
  plan_ms:planMs,latency_ms:percentile(ts[i],.5)
 };
});
const flat=ts.flat(), plans=queries.map(x=>x.plan_ms).filter(x=>x!==null);
console.log(JSON.stringify({label,fixture,lane,activeVariant:active,
 variants:variants??null,isPlan,maxQuery:api.maxQuery??null,engine_sha256:sha(engine),corpus_version:sha(corpus),fixture_sha256:sha(source),
 engine_build:about(engineDir,epath,engine),corpus_build:about(corpusDir,ipath,corpus),
 records:idx.records.length,groups:new Set(idx.records.map(group)).size,index_bytes:corpus.length,
 runtime:process.version+' '+process.platform+'/'+process.arch,
 timing:{init_node_ms:ms(initMs),first_rank_ms:ms(coldMs),rank_p50_ms:percentile(flat,.5),rank_p95_ms:percentile(flat,.95),rank_n:flat.length,
 plan_p50_ms:percentile(plans,.5),plan_p95_ms:percentile(plans,.95),plan_n:plans.length,nota:'Node/V8, laboratório de processo e sem DOM; não é latência percebida'},
 queries},null,2));
