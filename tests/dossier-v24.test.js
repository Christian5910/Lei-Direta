'use strict';
const assert=require('node:assert/strict');
global.window=global;
require('../data/knowledge.js');require('../assets/workspace.js');require('../assets/case-rules.js');
const W=RightsWorkspace,C=CaseRules,K=KNOWLEDGE;
const draft={id:'case-test',kind:'Site editorial e educacional',access:'Público',economic:'Gratuito',stage:'Desenvolvimento',
name:'Dossiê fictício',desc:'Apenas um teste.',features:['name'],completed:[],area:'br',track:'unknown',record:'unknown',event:'unknown'};
const item={id:'xmarca',label:'Marca',track:'brand',record:'granted',event:'unknown',owner:'own',permission:'unknown',document:'',date:''};
const grant={id:'egrant',type:'grant',date:'2025-12-12',origin:'documented',proof:'Ato fictício'};
const reminder={id:'ereminder',type:'maintenance',date:'2027-01-12',origin:'planned',proof:''};
const extended=W.asset({...item,hypothesis:'Confira a identificação.',events:[grant,reminder]});
const pending=C.transition(null,{...draft,objects:[extended],subjects:['lgpd/direitos']});
assert(W.needsV4(pending));
assert(C.plan(pending).tasks.some(t=>t.id==='event-review--xmarca--egrant'));
assert(!C.plan(pending).tasks.some(t=>t.id.endsWith('ereminder')));
assert.throws(()=>W.asset({...item,events:[{...grant,proof:''}]}),/referência/);
assert.throws(()=>W.asset({...item,events:[{...grant,date:'2026-02-29'}]}),/Evento inválido/);
assert.throws(()=>W.asset({...item,events:[grant,grant]}),/duplicados/);
assert.throws(()=>W.asset({...item,events:Array(11).fill(grant)}),/Número de eventos/);
assert.throws(()=>W.dossier({...draft,objects:Array(13).fill(extended)}),/Número de ativos/);
const v22={...W.empty(),notes:{lgpd:'2.2'},saved:['biblioteca/lgpd/direitos']};
const v23={...W.empty(),notes:{lgpd:'2.3'},saved:['biblioteca/lgpd/direitos'],dossiers:[{...draft,objects:[item]}]};
const mem=new Map([['workspace-v1',v22],['workspace-v2',v23]]);
let writes=true;
const st={get:(k,d)=>structuredClone(mem.get(k)??d),set:(k,v)=>writes?(mem.set(k,structuredClone(v)),true):false};
assert.deepEqual(W.get(st,K),v23);
W.update(st,K,s=>({...s,dossiers:[pending]}));
assert.deepEqual(mem.get('workspace-v1'),v22);
assert.deepEqual(mem.get('workspace-v2'),v23);
assert.equal(W.simContext(st,K,'prazos','#dossie=case-test&ativo=xmarca').object.label,'Marca');
assert.equal(W.simContext(st,K,'prazos','#dossie=garbage&ativo=xmarca'),null);
const sim={id:'calc0',kind:'prazos',label:'Marca',version:'LD-SIM-TEST.1',created:'2026-12-12',
authority:'INPI',formula:'Cálculo em anos',caution:'Hipótese didática',inputs:{mode:'marca',date:'2025-12-12',marker:'exercise'},
result:'12/12/2035',references:[{source:'pi',article:'133',url:K.sources.pi.url,label:'LPI'}],asset:{id:'xmarca',label:'Marca',track:'brand'}};
assert.throws(()=>W.associate(st,K,draft.id,sim,{...extended,hypothesis:'velha'}),/ativo mudou/);
assert.throws(()=>W.associate(st,K,draft.id,{...sim,asset:{...sim.asset,id:'xsomething'}}),/ativo mudou/);
for(let i=0;i<20;i++)W.associate(st,K,draft.id,{...sim,id:'calc'+i},extended);
assert.throws(()=>W.associate(st,K,draft.id,{...sim,id:'calc20'},extended),/20 simulações/);
writes=false;
assert.throws(()=>W.update(st,K,w=>({...w,dossiers:[]})),/Nenhuma alteração/);
assert.equal(W.get(st,K).dossiers[0].simulations.length,20);
async function test(){
 const state=W.get(st,K),sealed=await W.seal(W.backup(state));
 const read=await W.parseVerified(sealed,K);
 assert.equal(read.verified,true);
 assert.deepEqual(read.validated,state);
 const newer=JSON.parse(sealed);newer.dossiers[0].simulations[0].result='99/99/9999';
 await assert.rejects(()=>W.parseVerified(JSON.stringify(newer),K),/Integridade/);
 assert.equal((await W.parseVerified(JSON.stringify({format:'biblioteca-espaco',version:2,...v23}),K)).verified,false);
 assert.deepEqual(W.parse(JSON.stringify({format:'biblioteca-espaco',version:1,...v22}),K),v22);
 if(process.env.PORTAL_PREVIOUS_ROOT){
   const {readFileSync}=require('node:fs'),vm=require('node:vm'),{join}=require('node:path');
   const older=vm.createContext({URL,URLSearchParams});
   vm.runInContext(readFileSync(join(process.env.PORTAL_PREVIOUS_ROOT,'assets/workspace.js'),'utf8'),older);
   const legacy=older.RightsWorkspace;
   writes=true;
   if(legacy.storageKey===W.storageKey){
     assert.deepEqual(JSON.parse(JSON.stringify(legacy.get(st,K))),state);
     legacy.update(st,K,x=>({...x,notes:{lgpd:'Anotação feita na edição anterior'}}));
     assert.deepEqual(W.get(st,K),{...state,notes:{lgpd:'Anotação feita na edição anterior'}});
     assert.deepEqual(mem.get('workspace-v2'),v23);
     console.log('OK: edição anterior com a mesma chave leu as memórias e fez edição compatível, sem alterar a base 2.3.');
   }else{
     assert.deepEqual(JSON.parse(JSON.stringify(legacy.get(st,K))),v23);
     legacy.update(st,K,x=>({...x,notes:{lgpd:'Anotação feita no downgrade'}}));
     assert.equal(legacy.get(st,K).notes.lgpd,'Anotação feita no downgrade');
     assert.deepEqual(W.get(st,K),state);
     console.log('OK: downgrade com código 2.3 real em VM e retorno à coleção íntegra; sem mescla implícita.');
   }
   assert.deepEqual(mem.get('workspace-v1'),v22);
 }
 console.log('OK: eventos com fonte x lembrete, limites 12/10/20, ligação ao ativo, proteção contra estado desatualizado, selo e migração 2.2/2.3.');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
