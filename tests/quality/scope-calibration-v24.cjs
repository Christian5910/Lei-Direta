'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createHash}=require('node:crypto'), assert=require('node:assert/strict');
const name=x=>path.resolve(__dirname,'../..',x);
const src=fs.readFileSync(path.join(__dirname,'scope-calibration-v24.tsv'));
const engine=fs.readFileSync(name('assets/search.js'));
const corpus=fs.readFileSync(process.argv[2]||name('data/search.js'));
const hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(src),'5c34414bca480a4641f6df05cbd4d360aa73027848b43f38c378f0b703532e26');
const w={};w.window=w;vm.createContext(w);
vm.runInContext(corpus.toString(),w);
function diagnosticSource(){
  g.scopeProjection = s => {
    const q=norm(s), r=rank(s,18), top=r[0], other=r.slice(1,5).find(x=>x.category!==top?.category);
    const ext=externalDomains.filter(([, ,a])=>a.test(q)).length;
    return [1,Number(strongLocal.test(q)),Math.min(2,signalList(q).length)/2,
      Math.min(2,ext)/2,Number(personalSurface(q)),
      Number(actualLookup.test(q)&&requestAccess.test(q)&&caseId.test(q)),
      Math.min(5, top?.foreground??0)/5,
      Math.min(1.5,top?.score??0)/1.5, Math.max(0, top?.coverage??0),
      Math.max(0, Math.min(.45,(top?.score??0)-(other?.score??0)))/.45];
  };
}
const insert=diagnosticSource.toString().split('\n').slice(1,-1).join('\n');
assert(engine.toString().includes('  g.LocalSearch ='));
vm.runInContext(engine.toString().replace('  g.LocalSearch =',insert+'\n  g.LocalSearch ='),w);
const rows=src.toString().trim().split('\n').filter(l=>l&&!l.startsWith('#')).map((l,i)=>{
 const [partition,y,query]=l.split('|');return {id:'C'+String(i+1).padStart(2,'0'),partition,y:+y,query,x:w.scopeProjection(query),
     taxonomy:Number(Boolean(w.LocalSearch.search(query).length)),raw:Number(Boolean(w.LocalSearch.variant(query,'no-scope').length))};
});
const train=rows.filter(x=>x.partition==='treino'),test=rows.filter(x=>x.partition==='validacao');
assert.equal(train.length,32);assert.equal(test.length,24);
const sigmoid=x=>1/(1+Math.exp(-x));
const v=new Array(train[0].x.length).fill(0), ps=x=>sigmoid(x.reduce((s,b,i)=>s+b*v[i],0));
for(let round=0;round<1000;round++){
 const g=v.map(()=>0);
 for(const row of train){
  const e=ps(row.x)-row.y;
  for(let i=0;i<g.length;i++)g[i]+=e*row.x[i];
 }
 for(let i=0;i<v.length;i++)v[i]-=.3*(g[i]/train.length+.025*(i?v[i]:0));
}
const summarize=(rows,key,q=.5)=> {
 const pred=r=>key==='logit'?Number(ps(r.x)>=q&&r.raw):r[key];
 const tp=rows.filter(r=>r.y&&pred(r)).length,fp=rows.filter(r=>!r.y&&pred(r)).length,
       tn=rows.filter(r=>!r.y&&!pred(r)).length,fn=rows.filter(r=>r.y&&!pred(r)).length;
 return {tp,fp,tn,fn,sens:tp/(tp+fn),specificity:tn/(tn+fp),
         changedIDs:rows.filter(r=>r.y!==pred(r)).map(r=>r.id)};
};
const options=Array.from({length:16},(_,i)=>.2+i*.04).map(q=>({q,...summarize(train,'logit',q)}))
 .filter(o=>o.sens>=.90).sort((a,b)=>b.specificity+b.sens-a.specificity-a.sens||b.q-a.q);
const operatingPoint=options[0]?.q??.5;
console.log(JSON.stringify({dataset:hash(src),engine:hash(engine),index:hash(corpus),train:train.length,validation:test.length,
  flags:['constant','affinity','distinct_local_intents','external_objects','private_lookup','case_id','foreground','best_score','coverage','category_margin'],
  estimator:'Logística L2 0,025; fit no treino; ponto escolhido com sensibilidade >= 90% no treino; não trata o valor como confiança jurídica.',
  weights:v.map(x=>+x.toFixed(6)),operatingPoint,
  trainResults:{taxonomia:summarize(train,'taxonomy'),logit:summarize(train,'logit',operatingPoint)},
  validationResults:{semEscopo:summarize(test,'raw'),taxonomia:summarize(test,'taxonomy'),logit:summarize(test,'logit',operatingPoint)},
  cases:rows.map(r=>({id:r.id,partition:r.partition,y:r.y,query:r.query,taxonomy:r.taxonomy,score:+ps(r.x).toFixed(5)})),
  constraints:'Amostra técnica redigida pelo implementador, não pontua pertinência de documentos, não é reserva independente. Nenhum classificador treinado está embutido no produto.'
},null,2));
