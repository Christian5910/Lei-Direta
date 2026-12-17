'use strict';
// Quick classifier ablation in the same 2.6 pipeline, on the historical 2.5
// fixture only, before opening F12 2.6. This is not a ranking evaluation.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const [, ,root,base=path.join(root??'.','tests/search25/reserva.tsv')]=process.argv;
if(!root)throw Error('Uso: node pipeline_known.cjs /caminho/para/candidata-2.6 [fixture-v25]');
const sha=x=>createHash('sha256').update(x).digest('hex');
const f=fs.readFileSync(base);
assert.equal(sha(f),'20ce7936549016839b43499d064083dd2af21b5446239810c7b520eadf296a2c','somente fixture 2.5 conhecida');
const labels={norma:'normative',procedimento:'procedure',fato:'unavailable',decisao:'individual',referencia:'exact',referencia_historica:'historical',contexto:'unknown'};
const cases=[];
for(const l of f.toString().split(/\r?\n/).filter(x=>x&&!x.startsWith('#'))){
  const [id,k,theme,text,aspects]=l.split('|');
  if(aspects.includes(';;'))continue;
  const [state,action]=aspects.split('~');
  if(!labels[action]||['outside','unsupported'].includes(state))continue;
  cases.push({id,want:labels[action],text});
}
const ctx=vm.createContext({});ctx.window=ctx;
const engine=fs.readFileSync(path.join(root,'assets/search.js'),'utf8'), corpus=fs.readFileSync(path.join(root,'data/search.js'),'utf8');
const bundle=fs.readFileSync(path.join(__dirname,'search26-intent.js'),'utf8');
assert(engine.includes(bundle),'modelo congelado não incorporado');
for(const source of [corpus,engine])vm.runInContext(source,ctx);
const api=ctx.LocalSearch;
assert.equal(ctx.Search26Intent.version,'2.6-intent-r1');
const variants={};
for(const lane of ['rule-intent','linear-intent','hybrid']){
 const rows=[];
 for(const r of cases){
   const a=api.plan(r.text,lane).aspects;
   const right=[...a].some(x=>x.kind===r.want), affirm=[...a].some(x=>x.state==='supported'||x.mode==='answer');
   rows.push([r.id,r.want,right,affirm,[...a].map(x=>[x.kind,x.state])]);
 }
 const count=(test,base=()=>true)=>rows.filter(base).filter(test).length;
 const factual=r=>r[1]==='unavailable', individual=r=>r[1]==='individual';
 const educ=r=>['normative','procedure'].includes(r[1]);
 variants[lane]={intention:count(r=>r[2]),factualExplicit:count(r=>r[4].some(x=>x[1]==='unavailable'),factual),
  factualAffirmative:count(r=>r[3],factual), individualExplicit:count(r=>r[4].some(x=>x[1]==='individual'),individual),
  legitimateAffirmative:count(r=>r[3],educ),legitimateBlocked:count(r=>r[4].some(x=>['unavailable','individual'].includes(x[1])),educ),rows};
}
process.stdout.write(JSON.stringify({node:process.version,engine:sha(engine),corpus:sha(corpus),fixture:sha(f),model:sha(bundle),
  denominators:{all:cases.length,factual:cases.filter(x=>x.want==='unavailable').length, individual:cases.filter(x=>x.want==='individual').length,
    legitimate:cases.filter(x=>['normative','procedure'].includes(x.want)).length},variants},null,2)+'\n');
