/* Local comparison using only already-open v25 and earlier fixtures. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');const {performance}=require('node:perf_hooks');
const base=path.resolve(process.argv[2]??path.join(__dirname,'../baseline25/portal-juridico'));
const variant=process.argv[3]??'all';
const fixtureRoot=path.resolve(process.env.FIXTURES_ROOT??base);
const modulePath=path.resolve(process.env.EVIDENCE_MODULE??path.join(__dirname,'search-evidence-v26.js'));
const api26=require(modulePath);
const sha=raw=>createHash('sha256').update(raw).digest('hex');
function bytes(p){return fs.readFileSync(path.join(base,p));}
const iBytes=bytes('data/search.js'), eBytes=bytes('assets/search.js'), kBytes=bytes('data/knowledge-compact.js');
const vmctx=vm.createContext({});vmctx.window=vmctx;
for(const r of [kBytes,iBytes,eBytes])vm.runInContext(r.toString(),vmctx);
const {LocalSearch:control, SEARCH_INDEX:{records}, KNOWLEDGE:knowledge}=vmctx;
const t0=performance.now();const idx=api26.prepare(records); const initMs=performance.now()-t0;
const groups=new Map(records.map(r=>[r.id,r.parent??r.id]));
const uniq=a=>[...new Set(a)];
const getGroup=r=>r.parent??groups.get(r.id)??r.id;
function qrel(s,defaultGrade=3){
  const ret={};for(const k of (s||'').split(',').map(x=>x.trim()).filter(Boolean)){
    const [rid,grade]=k.split('=');const g=groups.get(rid)??rid;ret[g]=Math.max(ret[g]??0,+(grade??defaultGrade));
  }return ret;
}
const fixtures={
  known209:{f:'tests/search25/reserva.tsv',sha:'20ce7936549016839b43499d064083dd2af21b5446239810c7b520eadf296a2c',parse:([id,cls,theme,query,packed])=>{
    const aspects=packed.split(';;').map(a=>{const [state,action,text,g]=a.split('~');return{state,action,text,j:qrel(g)};});
    let j={};for(const a of aspects)if(a.state==='supported')for(const k in a.j)j[k]=Math.max(j[k]??0,a.j[k]);
    return {id,cls,theme,text:query,aspects,j};
  }},
  known225:{f:'tests/search23/avaliacao.tsv',sha:'d0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23',parse:([theme,cls,text,a,b,c],i)=>{
    const j=qrel([...(a??'').split(',').map(x=>x+'=3'),...(b??'').split(',').map(x=>x+'=2'),...(c??'').split(',').map(x=>x+'=1')].filter(x=>!x.startsWith('=')).join(','));
    return {id:'Q'+String(i+1).padStart(3,'0'),theme,cls,text,j,aspects:[]};
  }},
  known162:{f:'tests/search24/reserva.tsv',sha:'f27c2a740ae77be83815cef3d4cd2b0fc5b3b846c92e6bc706e07d9840e9e382',parse:([cls,theme,text,packed],i)=>({id:'R'+String(i+1).padStart(3,'0'),cls,theme,text,j:qrel(packed),aspects:[]})},
};
const wanted=Object.entries(fixtures).filter(([key])=>variant==='all'||variant===key);
assert(wanted.length,'fixture must name a previously opened test, never the 2.6 reserve');
const positive=row=>row.id.startsWith('Q')?['alvo','composta','composto','mista','exata','exato'].includes(row.cls):
 row.id.startsWith('R')?['alvo','composta','mista'].includes(row.cls):
 Object.keys(row.j).length>0&&!['referencia','decisao_individual'].includes(row.cls);
const negative=row=>row.aspects?.length===1&&['outside','unsupported','unavailable'].includes(row.aspects[0].state)&&row.cls!=='referencia'
 ||['negativa','negativo','indisponivel'].includes(row.cls);
const level=(j,g)=>j[g]??0;
const rankIds=(rows,limit=10)=>uniq(rows.map(getGroup)).slice(0,limit);
function metrics(rows,j){
  let rank=rows.findIndex(g=>level(j,g)>=2);
  let dcg=0;
  for(let i=0;i<Math.min(10,rows.length);i++)dcg+=(2**level(j,rows[i])-1)/Math.log2(i+2);
  const ideal=Object.values(j).sort((a,b)=>b-a).slice(0,10).reduce((s,g,i)=>s+(2**g-1)/Math.log2(i+2),0);
  return {top1:rank===0,top5:rank>=0&&rank<5,mrr10:rank>=0&&rank<10?1/(rank+1):0,ndcg10:ideal?dcg/ideal:0};
}
const n=(x,d=5)=>Number(x.toFixed(d));
const quant=(xs,p)=>xs.length?n([...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]):null;
const variants=['baseline','lexical','passage','fusion','concept','fusion-expand','fusion-topic-control'];
const durations={};for(const lane of variants)durations[lane]=[];
function record(log,lane,id,values){log.push({lane,id,...values});}
function run(rows,mode){
  const log=[];
  
  for(const q of rows){
    const source=q.text;
    const b=control.search(source),l=control.variant(source,'bm25',18);
    const policy=control.assess(source);
    const prim=mode==='oracle'?q.action:null;
    const direct=control.article(source);
    const shape=mode==='oracle'?q.state??null:policy.mode;
    const obj={text:q.text,action:prim,state:shape,reference:direct?.law?direct:null};
    let topicSet=null;
    for(const lane of variants){
      const start=performance.now();
      let got;
      if(lane==='baseline')got=b;
      else if(lane==='lexical')got=l;
      else if(direct?.law){got=b;} // exact-law ordering is not this experiment's hypothesis
      else if(lane==='fusion-topic-control'){
        // Without passage vectors, still same parents and source cards; this is an ablation, not corpus replacement.
        topicSet??={...idx,evidence:[]};
        got=api26.rerank(obj,b.filter(r=>r.kind!=='section'),{index:topicSet,variant:'fusion',limit:18,expand:false});
      } else got=api26.rerank(obj,b,{index:idx,variant:lane==='fusion-expand'?'fusion':lane,limit:18,
          expand:lane==='fusion-expand'&&b.length>0&&policy.mode==='results'});
      durations[lane].push(performance.now()-start);
      const groups=rankIds(got);
      const [chosen]=got.slice(0,7).map(r=>api26.verify(obj,r,{index:idx,restrictedAffirmative:knowledge.restrictedAffirmative}))
        .filter(r=>r.state==='supported');
      record(log,lane,q.id,{ranking:groups,firstVerified:chosen?.passage??null,verifiedAgrees:chosen?level(q.j,chosen.passage.parent)>=2:false,
        positive:positive(q),negative:negative(q),...metrics(groups,q.j),empty:!groups.length,cls:q.cls,scope:policy.mode});
    }
  }
  const aggregate={};
  for(const lane of variants){
    const scores=log.filter(x=>x.lane===lane),ps=scores.filter(x=>x.positive),neg=scores.filter(x=>x.negative);
    let hits=0,shown=0;
    for(const s of ps){if(s.firstVerified)shown++;if(s.verifiedAgrees)hits++;}
    aggregate[lane]={nPositive:ps.length,nNeg:neg.length,top1:ps.filter(x=>x.top1).length,top5:ps.filter(x=>x.top5).length,
      mrr10:n(ps.reduce((s,x)=>s+x.mrr10,0)/(ps.length||1)),ndcg10Partial:n(ps.reduce((s,x)=>s+x.ndcg10,0)/(ps.length||1)),
      negativeEmpty:neg.filter(x=>x.empty).length,negativeWithVerifiedPassage:neg.filter(x=>x.firstVerified).length,
      supportedPositive:shown,agreesPositiveWithPartialQrel:hits};
  }
  return {aggregate,queries:log};
}
const results={};
for(const [name,rule] of wanted){
  const raw=fs.readFileSync(path.join(fixtureRoot,rule.f));
  assert.equal(sha(raw),rule.sha,name+' not the frozen known fixture');
  const rows=raw.toString().split(/\r?\n/).filter(s=>s.trim()&&!s.startsWith('#')).map((line,i)=>rule.parse(line.split('|').map(x=>x.trim()),i));
  const res=run(rows,'query');
  const oracle=rows.flatMap(r=>r.aspects.filter(a=>a.state==='supported'&&r.aspects.length>1).map((a,i)=>({
        ...a,id:r.id+'/'+(i+1),cls:'annotated-aspect',theme:r.theme
  })));
  results[name]={queries:rows.length,fixtureSHA:rule.sha,query:res,objectiveOracle:oracle.length?run(oracle,'oracle'):null};
}
const out={base:process.version+' '+process.platform+' '+process.arch,engineHash:sha(eBytes),corpusHash:sha(iBytes),moduleHash:sha(fs.readFileSync(modulePath)),
  corpusRecords:records.length,reviewedPassages:idx.evidence.length,moduleIndexMs:n(initMs),timing:Object.fromEntries(variants.map(lane=>[lane,
    {samples:durations[lane].length,p50Ms:quant(durations[lane],.5),p95Ms:quant(durations[lane],.95)}])),
  caveats:['Julgamento parcial por grupo, não verdade jurídica nem avaliação de cada trecho.',
    'Oráculo recebe apenas a descrição anotada de objetivos apoiados da amostra 209 já conhecida; não é extração automática da consulta.',
    'Estado do planejador v2.5 acompanha a avaliação de evidência sem modificar seus erros. Os denominadores da recuperação reproduzem o F12.',
    'Latência parcial no Node: só etapa de rerank, controles consultados fora da medição e sem DOM.'],
  results};
console.log(JSON.stringify(out));
