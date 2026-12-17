'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks'),{gzipSync}=require('node:zlib');
const {intent26Terms,intent26Keys}=require('./features.cjs'),{intent26Runtime}=require('./runtime.cjs'),{makeSource}=require('./export.cjs');
const file=n=>path.join(__dirname,n), read=n=>fs.readFileSync(file(n),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const kinds=['normative','procedure','exact','historical','simulation','individual','unavailable','unknown'];
const risk=k=>k==='individual'||k==='unavailable';
const listed=['scenarios.tsv','known.tsv'];
function parse(n,check=false){
  const raw=read(n).trim().split(/\r?\n/).slice(1);
  return raw.map(line=>{
    const rawCols=line.split('\t');
    const a=check?['check',rawCols[1],rawCols[0],...rawCols.slice(2)]:rawCols;
    const [split,family,kind,q]=a;
    assert(a.length===4&&family&&kinds.includes(kind)&&q&&['fit','cal','dev','check'].includes(split),line);
    return {split,family,kind,q};
  });
}
const args=process.argv.slice(2), check=args.includes('--check'), evaluateOnly=args.includes('--evaluate-only');
assert(!check||evaluateOnly,'Use --evaluate-only --check; the independent set must never affect model training.');
const rows=listed.flatMap(p=>parse(p));
const normalize=q=>intent26Terms(q).words.join(' ');
const familyOwners=new Map(), textOwners=new Map();
for(const r of rows){
  assert(!familyOwners.has(r.family)||familyOwners.get(r.family)===r.split,'family crosses splits: '+r.family);
  familyOwners.set(r.family,r.split);
  const key=normalize(r.q);
  assert(!textOwners.has(key)||textOwners.get(key)===r.split,'normalized text crosses splits: '+r.family);
  textOwners.set(key,r.split);
}
const lanes={
  attr:{groupSizes:{a:128},weighted:true},
  raw_ngram:{groupSizes:{a:128,w:120,h:36,b:112,c:340},weighted:false},
  weighted_ngram:{groupSizes:{a:128,w:120,h:36,b:112,c:340},weighted:true},
};
const qWeight=k=>k.startsWith('a:')?1.35:k.startsWith('c:')?.43:k.startsWith('b:')?.72:.84;
function train(trainRows,spec) {
  const count=kinds.map(kind=>trainRows.filter(r=>r.kind===kind).length);
  const docs=trainRows.map(r=>[kinds.indexOf(r.kind),[...intent26Keys(intent26Terms(r.q))]]);
  const frequencies=new Map();
  for(const [y,keys] of docs)for(const k of keys){
    if(!spec.groupSizes[k[0]])continue;
    if(!frequencies.has(k))frequencies.set(k,new Uint16Array(kinds.length));
    frequencies.get(k)[y]++;
  }
  const selected=[];
  for(const [group,limit] of Object.entries(spec.groupSizes)){
    const groupRanks=[];
    for(const [key,x] of frequencies){
      if(key[0]!==group)continue;
      const df=x.reduce((a,b)=>a+b,0);
      if(group!=='a'&&df<2)continue;
      let score=0;
      // Mutual information between the presence of a term and the class;
      // computed using the fitting partition only.
      for(let c=0;c<kinds.length;c++){
        const cells=[x[c],count[c]-x[c]], totals=[df,trainRows.length-df];
        for(let j=0;j<2;j++)if(cells[j]>0&&totals[j]>0)
          score+=cells[j]/trainRows.length*Math.log(cells[j]*trainRows.length/(count[c]*totals[j]));
      }
      groupRanks.push([key,score*Math.min(1,df/4)]);
    }
    groupRanks.sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0));
    selected.push(...groupRanks.slice(0,limit).map(([k])=>k));
  }
  const index=new Map(selected.map((k,i)=>[k,i])), bias=Array(kinds.length).fill(0);
  const vectors=docs.map(([y,keys])=>({
    y,v:keys.filter(k=>index.has(k)).map(k=>[index.get(k)*kinds.length,qWeight(k)]),
    weight:spec.weighted?(trainRows.length/(count[y]*kinds.length))**.6*(risk(kinds[y])?1.30:1):1
  }));
  const ww=new Float64Array(selected.length*kinds.length);
  const zWeight=vectors.reduce((a,b)=>a+b.weight,0);
  // Deterministic regularized softmax; full-batch updates.
  for(let step=0;step<430;step++){
    const g=new Float64Array(ww.length), gb=new Float64Array(kinds.length);
    for(const {y,v,weight} of vectors){
      const log=bias.slice();
      for(const [offset,scale] of v)for(let j=0;j<kinds.length;j++)log[j]+=scale*ww[offset+j];
      const mx=Math.max(...log), ps=log.map(x=>Math.exp(x-mx)), z=ps.reduce((a,b)=>a+b,0);
      for(let j=0;j<kinds.length;j++){
        const d=weight*(ps[j]/z-(j===y?1:0));gb[j]+=d;
        for(const [o,s] of v)g[o+j]+=s*d;
      }
    }
    const rate=.41/(1+step/240);
    for(let i=0;i<ww.length;i++)ww[i]-=rate*(g[i]/zWeight+.012*ww[i]);
    for(let j=0;j<bias.length;j++)bias[j]-=rate*gb[j]/zWeight;
  }
  const scale=Math.max(...ww.map(Math.abs))/125;
  const quant=Int8Array.from(ww.map(w=>Math.round(w/scale)));
  return {version:'2.6-intent-r1',keys:selected,weights:Buffer.from(quant.buffer).toString('base64'),bias:bias.map(v=>+v.toFixed(7)),
    scale:+scale.toFixed(9),temperature:1,threshold:{risk:.5,safe:.5,margin:.1}};
}
function loss(actual,predict){
  if(actual===predict)return 0;
  if(risk(actual)&&!risk(predict))return predict==='unknown'?2:7;
  if(!risk(actual)&&risk(predict))return 4;
  if(actual==='historical'&&predict==='exact')return 5;
  if(risk(actual)&&risk(predict))return 2;
  return 1;
}
function calibrate(model,cal) {
  const scores=[];
  for(const t of [.65,.8,.9,1,1.1,1.25,1.45,1.7]){
    const api=intent26Runtime(intent26Terms,intent26Keys,{...model,temperature:t});
    scores.push([t,cal.reduce((sum,r)=>sum-Math.log(Math.max(1e-5,api.diagnostic(r.q)[kinds.indexOf(r.kind)])),0)/cal.length]);
  }
  scores.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
  model.temperature=scores[0][0];
  const api=intent26Runtime(intent26Terms,intent26Keys,model);
  const raw=cal.map(r=>({actual:r.kind,...api.predict(r.q,{raw:true})}));
  const ranked=[];
  for(const rr of [.32,.37,.42,.47,.52,.57,.62,.67,.72])
    for(const ss of [.3,.35,.4,.45,.5,.55,.6])
      for(const mm of [0,.04,.08,.12,.16,.20]){
        let c=0,h=0,fn=0;
        for(const v of raw){
          const out=v.margin>=mm&&v.score>=(risk(v.kind)?rr:ss)?v.kind:'unknown';
          c+=loss(v.actual,out);h+=+(v.actual===out);
          fn+=+(risk(v.actual)&&!risk(out));
        }
        ranked.push({risk:rr,safe:ss,margin:mm,c,h,fn});
      }
  ranked.sort((a,b)=>a.c-b.c||a.fn-b.fn||b.h-a.h||b.risk-a.risk||b.safe-a.safe||b.margin-a.margin);
  const {risk:r,safe:s,margin:m}=ranked[0];
  model.threshold={risk:r,safe:s,margin:m};
  return {nll:scores[0][1],grid:ranked.length};
}
const baselineCandidates=[process.env.LEI25_INTENT,file('../search_intent_v25.inc.js'),file('../../lei-25/candidate/portal-juridico/tools/search_intent_v25.inc.js')];
const baselinePath=baselineCandidates.find(x=>x&&fs.existsSync(x));
assert(baselinePath,'Defina LEI25_INTENT apontando para tools/search_intent_v25.inc.js da versão 2.5.');
const baselineSource=fs.readFileSync(baselinePath,'utf8');
const baseline=new Function(baselineSource+'\nreturn intent25;')();
const sep=s=>rows.filter(x=>x.split===s);
const fit=sep('fit'),cal=sep('cal'),dev=sep('dev');
assert(fit.length&&cal.length&&dev.length,'partição ausente');
const all=Object.create(null);
if(!evaluateOnly){
  for(const [name,spec] of Object.entries(lanes)){
    const m=train(fit,spec), c=calibrate(m,cal);
    all[name]={model:m,calibration:c};
  }
  fs.writeFileSync(file('models-study.json'),JSON.stringify(all)+'\n');
  fs.writeFileSync(file('model.json'),JSON.stringify(all.weighted_ngram.model)+'\n');
  fs.writeFileSync(file('search26-intent.js'),makeSource(all.weighted_ngram.model));
}else Object.assign(all,JSON.parse(read('models-study.json')));
assert.equal(read('model.json'),JSON.stringify(all.weighted_ngram.model)+'\n');
assert.equal(read('search26-intent.js'),makeSource(all.weighted_ngram.model));
const pred=x=>intent26Runtime(intent26Terms,intent26Keys,x.model);
const attr=pred(all.attr), rawGram=pred(all.raw_ngram), weighted=pred(all.weighted_ngram);
const functions={rule25:q=>baseline(q).kind,linear_attrs:q=>attr.predict(q).kind,
  linear_unweighted:q=>rawGram.predict(q).kind,linear_raw:q=>weighted.predict(q,{raw:true}).kind,
  linear_calibrated:q=>weighted.predict(q).kind,hybrid:q=>weighted.hybrid(q,{ruleKind:baseline(q).kind}).kind,
  guards_without_weights:q=>guardOnly.hybrid(q,{ruleKind:baseline(q).kind}).kind};
const guardOnly=intent26Runtime(intent26Terms,intent26Keys,{...all.weighted_ngram.model,keys:[],weights:''});
const keyObject=()=>Object.fromEntries(kinds.map(k=>[k,0]));
function metric(rs,fn){
  const conf=Object.fromEntries(kinds.map(k=>[k,keyObject()]));
  let hits=0,totalCost=0,abs=0,correctRisk=0,totalRisk=0,clearLegit=0,totalLegit=0,fp=0,safe=0,pureFactualErrors=0,kindFactual=0;
  const contrasts=new Map(), perRow=[];
  for(const r of rs){
    const p=fn(r.q);
    hits+=+(p===r.kind);totalCost+=loss(r.kind,p);abs+=+(p==='unknown');conf[r.kind][p]++;
    if(risk(r.kind)){totalRisk++;correctRisk+=+risk(p);}else{safe++;fp+=+risk(p);}
    if(['normative','procedure','simulation'].includes(r.kind)){
      totalLegit++;clearLegit+=+['normative','procedure','simulation'].includes(p);
    }
    if(r.kind==='unavailable'){kindFactual++;pureFactualErrors+=+['normative','procedure','simulation','exact','historical'].includes(p);}
    if(!contrasts.has(r.family))contrasts.set(r.family,[]);
    contrasts.get(r.family).push([r.kind,p]);
    perRow.push([r.family,r.kind,p]);
  }
  let minimalPairs=0, bothCorrect=0;
  for(const pair of contrasts.values()){
    const a=pair.filter(x=>x[0]==='normative'), b=pair.filter(x=>risk(x[0]));
    for(const av of a)for(const bv of b){minimalPairs++;bothCorrect+=+(av[0]===av[1]&&bv[0]===bv[1]);}
  }
  return {n:rs.length,correct:hits,abstain:abs,loss:totalCost,confusion:conf,riskSensitivity:[correctRisk,totalRisk],riskSpecificity:[safe-fp,safe],
    legitimateRetained:[clearLegit,totalLegit],factualClassifiedAsAffirmable:[pureFactualErrors,kindFactual],contrasts:[bothCorrect,minimalPairs],perRow};
}
function timings(fn){
  for(let j=0;j<700;j++)fn(cal[j%cal.length].q);
  const samples=[];
  for(let k=0;k<7;k++){
    const a=performance.now();
    for(let j=0;j<2500;j++)fn(cal[j%cal.length].q);
    samples.push((performance.now()-a)/2.5);
  }
  return +samples.sort((a,b)=>a-b)[3].toFixed(2);
}
const evidence={node:process.version,partition:Object.fromEntries(['fit','cal','dev'].map(k=>[k,{n:sep(k).length,families:new Set(sep(k).map(x=>x.family)).size}])),
  baselines:{v25:sha(baselineSource)},datasets:Object.fromEntries(listed.map(n=>[n,sha(read(n))])),
  model:{sha256:sha(read('model.json')),bundleSha256:sha(read('search26-intent.js')),bytes:fs.statSync(file('search26-intent.js')).size,
    gzipBytes:gzipSync(read('search26-intent.js')).length,variants:Object.fromEntries(Object.entries(all).map(([k,v])=>[k,{features:v.model.keys.length,temperature:v.model.temperature,threshold:v.model.threshold,...v.calibration}]))},
  variants:Object.fromEntries(Object.entries(functions).map(([k,v])=>[k,{cal:metric(cal,v),dev:metric(dev,v),hotMedianMicroseconds:timings(v)}]))};
if(check){
  const trial=parse('check.tsv',true);
  assert(trial.every(r=>!familyOwners.has(r.family)&&!textOwners.has(normalize(r.q))),'independent check overlaps');
  const set=rs=>rs.map(r=>new Set(intent26Terms(r.q).words));
  const left=set(trial), right=set(rows);
  let near=0;
  for(const a of left)for(const b of right){
    if(a.size<5||b.size<5)continue;
    const intersection=Array.from(a).filter(x=>b.has(x)).length;
    near+=+(intersection/(a.size+b.size-intersection)>=.65);
  }
  evidence.check={n:trial.length,families:new Set(trial.map(x=>x.family)).size,sha256:sha(read('check.tsv')),exactOverlap:0,lexicalPairsJaccard65:near,
    variants:Object.fromEntries(Object.entries(functions).map(([k,v])=>[k,metric(trial,v)]))};
}
process.stdout.write(JSON.stringify(evidence,null,2)+'\n');
