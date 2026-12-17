'use strict';
// Independent intent-only test. F12, rank and evidence are intentionally not read.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const root=path.resolve(__dirname,'../..'), arg=process.argv.slice(2), checked=arg.includes('--check');
const kinds=['normative','procedure','exact','historical','unavailable','individual','unknown'];
const risk=new Set(['unavailable','individual']);
const src=(f)=>fs.readFileSync(f,'utf8');
const local=(f)=>path.join(root,f);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const engine=src(local('tools/search_intent_v25.inc.js'));
const own=new Function(engine+'\nreturn {intent25,intent25Features};')();
const dev=src(path.join(__dirname,'intent25-dev.tsv'));
const rows=dev.trim().split('\n').slice(1).map(line=>{
  const [split,kind,family,q]=line.split('\t');
  if(!q||!family||!kinds.includes(kind)||!['fit','cal'].includes(split))throw Error(line);
  return {split,kind,family,q};
});
const fit=rows.filter(r=>r.split==='fit'), cal=rows.filter(r=>r.split==='cal');
if(new Set(rows.map(r=>r.family)).size!==rows.length)throw Error('intent development families must be distinct');
const withBaseline=!arg.includes('--without-baseline');
const baseline=path.resolve(process.env.LEI24_ROOT||path.join(root,'../../baseline/portal-juridico'));
const legacySource=withBaseline?src(path.join(baseline,'assets/search.js')):null;
const legacyData=withBaseline?src(path.join(baseline,'data/search.js')):null;
const legacy=withBaseline?new Function(`const window={}; ${legacyData}
${legacySource.replace('  g.LocalSearch =','  g._legacyIntentOnly={evidenceScope,article};\n  g.LocalSearch =')}
return window._legacyIntentOnly;`)():null;
const old=q=>{
  const r=legacy.evidenceScope(q,[]);
  if(r.mode==='unavailable') return 'unavailable';
  if(r.mode==='exact'||r.mode==='article-choice')return legacy.article(q)?.historical?'historical':'exact';
  return 'unknown'; // v2.4 emits no positive normative/procedure or individualized distinction
};
const attrs=('exact historical how lookup route routeNoun modal delegated personal specific privateData process register temporal result statusQuestion openingQuestion accessRequest normative dataInRule reported identifier condition negated educational individual').split(' ');
const crosses=[['privateData','lookup'],['privateData','dataInRule'],['process','result'],['process','temporal'],['process','how'],['process','delegated'],['lookup','delegated'],['register','result'],['privateData','specific'],['exact','normative'],['exact','historical'],['individual','reported'],['individual','personal'],['condition','modal']];
const ngr=s=>{
  const t=s.replace(/[^a-z0-9 ]/g,' ').trim().replace(/ +/g,' '), grams=new Set();
  for(const token of t.split(' ')){
    const w='^'+token+'$';
    for(let n=3;n<=4;n++)for(let i=0;i<=w.length-n;i++)grams.add(w.slice(i,i+n));
  }
  return grams;
};
const sigmoidLogits=xs=>{
  const m=Math.max(...xs), e=xs.map(x=>Math.exp(x-m)), z=e.reduce((a,b)=>a+b,0);
  return e.map(x=>x/z);
};
function train(useGrams){
  const counts=new Map();
  if(useGrams)for(const r of fit)
    for(const g of ngr(own.intent25Features(r.q).txt))counts.set(g,(counts.get(g)||0)+1);
  const grams=Array.from(counts).filter(([,n])=>n>=3).sort(([a,na],[b,nb])=>nb-na||(a<b?-1:a>b?1:0)).slice(0,384).map(([g])=>g);
  const input=q=>{
    const f=own.intent25Features(q), d=[1,...attrs.map(a=>+f[a]),...crosses.map(([a,b])=>+(f[a]&&f[b]))];
    if(useGrams){const set=ngr(f.txt);for(const gram of grams)d.push(set.has(gram)?.36:0);}
    return d;
  };
  const data=fit.map(r=>[kinds.indexOf(r.kind),input(r.q)]);
  const dimensions=data[0][1].length, weights=kinds.map(()=>Array(dimensions).fill(0));
  const scores=x=>sigmoidLogits(weights.map(w=>w.reduce((sum,v,i)=>sum+v*x[i],0)));
  for(let step=0;step<320;step++){
    const grad=kinds.map(()=>Array(dimensions).fill(0));
    for(const [y,x] of data){
      const prob=scores(x);
      for(let k=0;k<kinds.length;k++)for(let j=0;j<dimensions;j++)grad[k][j]+=(prob[k]-(k===y?1:0))*x[j];
    }
    for(let k=0;k<kinds.length;k++)for(let j=0;j<dimensions;j++)
      weights[k][j]-=.36*(grad[k][j]/data.length+(j?.025*weights[k][j]:0));
  }
  const model=q=>scores(input(q));
  return {model,payload:{grams,weights:weights.map(w=>w.map(v=>+v.toFixed(5)))},dimensions};
}
function pick(probs,threshold,margin){
  const [a,b]=kinds.map((k,i)=>[k,probs[i]]).sort((x,y)=>y[1]-x[1]);
  return a[1]<threshold||a[1]-b[1]<margin?'unknown':a[0];
}
function loss(t,p){
  if(t===p)return 0;
  if(risk.has(t) && !risk.has(p))return p==='unknown'?2:5;
  if(!risk.has(t) && risk.has(p))return 3;
  if(t==='historical'&&p==='exact')return 4;
  return 1;
}
function calibrate(useGrams){
  const x=train(useGrams), input=cal.map(r=>[r.kind,x.model(r.q)]), grid=[];
  for(const p of [.2,.25,.3,.35,.4,.45,.5])for(const m of [0,.04,.08,.12]) {
    let errors=0,cost=0;
    for(const [k,v] of input){const y=pick(v,p,m);cost+=loss(k,y);errors+=+(k!==y);}
    grid.push({p,m,cost,errors});
  }
  grid.sort((a,b)=>a.cost-b.cost||a.errors-b.errors||b.p-a.p||b.m-a.m);
  const {p,m}=grid[0], fn=q=>pick(x.model(q),p,m);
  return {fn,features:x.dimensions,...grid[0],payload:x.payload,weightSHA256:sha(JSON.stringify(x.payload)),modelBytes:Buffer.byteLength(JSON.stringify(x.payload))};
}
const mlA=calibrate(false), mlB=calibrate(true);
const rules=q=>own.intent25(q).kind;
const variants={...(withBaseline?{old}:{}),rules,logistic_attrs:mlA.fn,logistic_chars:mlB.fn,
  guarded_chars:q=>{const k=rules(q);if(k!=='unknown')return k;const m=mlB.fn(q);return risk.has(m)&&!own.intent25Features(q).negated?m:k;}};
function metric(rows,fn,withErrors=false){
  const counts=Object.fromEntries(kinds.map(k=>[k,Object.fromEntries(kinds.map(p=>[p,0]))]));
  let riskHits=0,riskTotal=0,safeHits=0,safeTotal=0,correct=0,unknown=0,cost=0;
  const misses=[];
  for(const {kind,q,family} of rows){
    const p=fn(q);
    correct+=+(p===kind);unknown+=+(p==='unknown');counts[kind][p]++;cost+=loss(kind,p);
    if(risk.has(kind)){riskTotal++;riskHits+=+risk.has(p);}else{safeTotal++;safeHits+=+!risk.has(p);}
    if(withErrors&&p!==kind)misses.push({kind,p,family});
  }
  return {n:rows.length,correct,unknown,cost,riskSensitivity:[riskHits,riskTotal],riskSpecificity:[safeHits,safeTotal],counts,...(withErrors?{misses}:{})};
}
function timings(fn){
  const qs=fit.map(r=>r.q);
  for(let warm=0;warm<500;warm++)fn(qs[warm%qs.length]);
  const runs=[];
  for(let i=0;i<7;i++){
    const t=performance.now();
    for(let j=0;j<2100;j++)fn(qs[j%qs.length]);
    runs.push((performance.now()-t)/2100*1000);
  }
  return +runs.sort((a,b)=>a-b)[3].toFixed(2);
}
const result={runtime:process.version,sha:{module:sha(engine),development:sha(dev),...(withBaseline?{v24Engine:sha(legacySource)}:{})},fit:fit.length,cal:cal.length,training:'320 deterministic full-batch gradient iterations, L2 0.025; 26 Boolean properties + 14 interactions + intercept; optional 384 char n-grams 3–4',thresholds:{logistic_attrs:{...mlA,fn:undefined,payload:undefined},logistic_chars:{...mlB,fn:undefined,payload:undefined}},
  development:Object.fromEntries(Object.entries(variants).map(([key,v])=>[key,{fit:metric(fit,v,true),cal:metric(cal,v,true),hotMedianMicroseconds:timings(v)}]))};
if(checked){
  const hold=src(path.join(__dirname,'intent25-check.tsv'));
  const size=hold.trim().split('\n').slice(1).map(line=>{
    const [kind,family,q]=line.split('\t');if(!q||!family||!kinds.includes(kind))throw Error(line);
    return {kind,family,q};
  });
  if(new Set(size.map(r=>r.q)).size!==size.length||size.some(r=>rows.some(d=>d.q===r.q)))throw Error('fixture duplicate');
  result.sha.independent=sha(hold);
  result.independentFamilies=Array.from(new Set(size.map(r=>r.family)));
  result.independent=Object.fromEntries(Object.entries(variants).map(([key,v])=>[key,metric(size,v,true)]));
}
process.stdout.write(JSON.stringify(result,null,2)+'\n');
