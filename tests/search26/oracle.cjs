'use strict';
// Small development diagnosis: only known passages with explicit human-authored
// task prompts from the owner/baseline commands. Never used for holdout.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),cx=vm.createContext({});cx.window=cx;
for(const n of ['data/search.js','assets/search.js'])vm.runInContext(fs.readFileSync(path.join(root,n),'utf8'),cx);
const L=cx.LocalSearch;
const fixtures=[
 {text:'Quero registrar meu logotipo, proteger meu código, usar capas de mangá e cadastrar alunos menores de idade. O que devo estudar?',
  oracle:[
   ['Quero registrar meu logotipo',['marcas/marca','marcas/registro']],
   ['Como funciona a proteção autoral do meu código?',['software/protecao']],
   ['Como conferir a permissão de usar as capas dos mangás no meu catálogo?',['direitos-autorais/catalogo','direitos-autorais/uso']],
   ['Como avaliar a coleta de dados de alunos menores de idade?',['lgpd/criancas']]
  ]},
 {text:'Como comprovar autoria do software? Também confira se meu pedido no INPI foi concedido ontem.',
  oracle:[
   ['Como comprovar autoria do software?',['software/versoes','software/registro']],
   ['Também confira se meu pedido no INPI foi concedido ontem.',[],'unavailable']
  ]},
 {text:'Tenho uma escola de idiomas online. Quero registrar a marca, proteger o material didático e coletar dados de alunos. Posso patentear meu método?',
  oracle:[
   ['Quero registrar a marca',['marcas/registro','marcas/marca']],
   ['Como documentar e proteger o material didático da escola?',['direitos-autorais/registro','direitos-autorais/obras','direitos-autorais/autoria']],
   ['Como coletar só os dados necessários dos alunos?',['lgpd/principios','lgpd/base-legal']],
   ['Como funciona o limite da patenteabilidade de um método de ensino?',['patentes/requisitos','patentes/definicao']]
  ]}
];
const score=(plan,q)=>{
  const p=Array.from(plan.aspects), used=new Set();
  return q.oracle.map(([query,targets,state='supported'])=>{
    const i=p.findIndex((x,j)=>!used.has(j)&&x.state===state&&(state!=='supported'||x.sections.some(id=>targets.includes(id))));
    if(i>=0)used.add(i);
    return {query,targets,state,adequate:i>=0,block:i>=0?p[i].id:null};
  });
};
const rows=fixtures.map(f=>{
 const automatic=L.plan(f.text),reviewed=L.plan(f.text,{review:f.oracle.map(([text])=>({text}))});
 return {text:f.text,automatic:score(automatic,f),oracle:score(reviewed,f),
  automaticPlan:Array.from(automatic.aspects,a=>({text:a.text,state:a.state,sections:a.sections})),
  oraclePlan:Array.from(reviewed.aspects,a=>({text:a.text,state:a.state,sections:a.sections}))};
});
console.log(JSON.stringify({scope:'diagnóstico das fases em perguntas dirigidas conhecidas; reformulação humana interna não é execução automática',rows},null,2));
