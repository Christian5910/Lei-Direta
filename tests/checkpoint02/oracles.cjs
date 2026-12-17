'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),E=process.argv[2];if(!E)throw Error('Indique o JSON de gold conhecido produzido por validate.py');
const gold=JSON.parse(fs.readFileSync(E)), ann=require('./annotations.json'), cx=vm.createContext({});cx.window=cx;
for(const f of ['data/search.js','data/knowledge.js','data/guided-units.js','assets/guided.js','assets/search.js']){
 let js=fs.readFileSync(path.join(root,f),'utf8');if(f==='assets/search.js'){
  const marker='verify:(o,card,opts={})=>E?.verify';assert(js.includes(marker));js=js.replace(marker,fs.readFileSync(path.join(__dirname,'oracle-hook.js.txt'),'utf8')+marker);
 }vm.runInContext(js,cx,{filename:f});
}
const L=cx.LocalSearch,G=cx.LeiGuided;
const rows=[];
function shape(p){return {state:p?.state,kind:p?.kind,sections:p?.sections||[],records:(p?.records||[]).map(x=>x.id),evidence:(p?.evidence||[]).map(x=>({id:x.id,parent:x.parent,section:x.section,text:x.text,refs:x.refs,role:x.role})),citation:p?.citation||p?.device||null,reason:p?.reason,conditions:p?.conditions||[]};}
for(const [id,as] of Object.entries(ann)){
 const row=gold.find(x=>x.id===id);assert(row&&row.aspects.length===as.length,id);const auto=L.plan(row.query);
 row.aspects.forEach((a,i)=>{
  const [topic,action,kind,object,unit]=as[i];const text=a.spans.at(-1).text,context=a.spans.slice(0,-1).map(s=>s.text).join(' ');
  const review=L.plan(row.query,{review:[{text,context}]});
  const old=review.aspects[0]||{};
  const o={...old,id:'oracle-'+i,text,research:text,queryContext:context,topic,action,object,conditions:a.qualifiers||[],spans:a.spans,inherited:context?[context]:[],ambiguity:kind==='unknown'?'não resolvido':''};
  const role={kind,reasons:['oracle: anotação interna']};
  const c=L.study.oracle(o,role);
  const candidates=Object.keys(a.qrels).filter(id=>a.qrels[id]>=2).sort((x,y)=>a.qrels[y]-a.qrels[x]);
  const d=L.study.oracle(o,role,candidates.length?candidates:undefined);
  let e;
  if(kind==='unavailable'||kind==='individual')e=G.resolve({intent:kind==='unavailable'?'factual':'individual'});
  else if(unit){const u=G.units().find(x=>x.id===unit);assert(u);e=G.resolve({object:u.object,action:u.action,intent:'educational',conditions:(a.qualifiers||[]).map(x=>x.text)});}
  else e={state:'not-in-pilot',records:[],evidence:[]};
  // D2: supply the actual canonical editorial paragraphs selected for the pilot,
  // separately from coarse qrels. No automatic interpretation is credited.
  let direct=[];
  if(e.state==='educational-reading'){
    const parent=cx.SEARCH_INDEX.records.find(r=>r.id===e.unit.section);
    direct=e.evidence.map((pass,j)=>L.study.verify({...o,kind:role.kind,state:'supported'},
      {id:'oracle-passage-'+j,parent:e.unit.section,kind:'section',title:parent?.title||e.unit.title,summary:pass.text,sourceRefs:e.unit.refs},
      {restrictedAffirmative:cx.SEARCH_INDEX.restrictedAffirmative}));
  }
  rows.push({id,i,query:row.query,label:a.label,expected:a.state,action,object,kind,topic,spans:a.spans,qualifiers:a.qualifiers,reference:a.reference,qrels:a.qrels,
   A:Array.from(auto.aspects,shape),B:shape(old),C:shape(c.part),D:shape(d.part),C_recovered:c.recovered,D_candidates:candidates,D2_exact_passages:direct,E:{state:e.state,section:e.unit?.section,unit:e.unit?.id,sourceStatus:e.unit?.sourceStatus},});
 });
}
console.log(JSON.stringify({protocol:'25 consultas conhecidas; 2 por grupo e 5 de lacunas/localizadores. B isola spans anotados; C impõe ação, tópico, objeto, intenção e condições, ainda usa recuperação textual; D impõe candidatos de qrels relevantes, ainda exige verificação; E resolve par estruturado (não reinterpreta texto). Oráculos não são produção; leitura guiada não é resposta automática nem validação jurídica.',rows},null,2));
