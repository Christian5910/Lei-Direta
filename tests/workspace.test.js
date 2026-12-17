const assert=require('node:assert/strict');
global.window=global;require('../data/knowledge.js');require('../assets/workspace.js');
const W=RightsWorkspace,K=KNOWLEDGE;
const dossier={
  id:'legacy',name:'Kana de teste',desc:'Um projeto',kind:'Site editorial e educacional',
  access:'Público',economic:'Gratuito',stage:'Desenvolvimento',features:['code','method','links'],completed:[0,3]
};
const flow={id:'flow',title:'Inscrição de teste',purpose:'Confirmar presença',classes:'E-mail (categoria)',recipients:'Caixa da organização',retention:'A confirmar',basis:'',safeguards:'Controle de acesso'};
const old={saved:['biblioteca/lgpd/direitos'],notes:{lgpd:'Minha nota'},dossiers:[dossier]};
const memory=new Map(Object.entries(old));
let allowed=true;
const store={get:(k,f)=>structuredClone(memory.get(k)??f),set:(k,v)=>{if(!allowed)return false;memory.set(k,structuredClone(v));return true;}};
assert.deepEqual(W.get(store,K),{...old,flows:[]});
assert.deepEqual(W.parse(JSON.stringify(old),K),{...old,flows:[]});
assert.deepEqual(W.parse(JSON.stringify(dossier),K).dossiers,[dossier]);
assert.deepEqual(W.update(store,K,d=>({...d,flows:[flow]})).flows,[flow]);
assert.deepEqual(W.parse(W.backup(W.get(store,K)),K).flows,[flow]);
const current=W.get(store,K);
const merged=W.merge(current,{
  ...current,notes:{lgpd:'Importado',patentes:'Conferir novidade'},
  dossiers:[{...dossier,name:'Importado'},{...dossier,id:'next'}],
  flows:[{...flow,title:'duplicado'},{...flow,id:'flow2'}]
},K);
assert.equal(merged.notes.lgpd,'Minha nota');
assert.equal(merged.notes.patentes,'Conferir novidade');
assert.deepEqual(merged.dossiers.map(x=>[x.id,x.name]),[['legacy','Kana de teste'],['next','Kana de teste']]);
assert.deepEqual(merged.flows.map(x=>[x.id,x.title]),[['flow','Inscrição de teste'],['flow2','Inscrição de teste']]);
assert.throws(()=>W.parse('{"format":"biblioteca-espaco","version":9}',K),/não é um backup/);
assert.throws(()=>W.parse(W.backup({...current,flows:[flow,{...flow,id:'other',purpose:'  '}]}),K),/inválida/);
assert.throws(()=>W.parse(W.backup({...current,dossiers:[{...dossier,features:['__proto__']}]}),K),/inválido/);
assert.throws(()=>W.parse(W.backup({...current,saved:['biblioteca/patentes/nao-existe']}),K),/incompatível/);
assert.throws(()=>W.parse('{"dossiers":[],"notes":{"__proto__":"teste"}}',K),/inválida/);
assert.throws(()=>W.parse(W.backup({...current,flows:Array(101).fill(flow)}),K),/limites/);
assert.deepEqual(W.get(store,K),current);
allowed=false;
assert.throws(()=>W.update(store,K,w=>({...w,flows:[]})),/gravar/);
assert.deepEqual(W.get(store,K),current);
allowed=true;
assert.deepEqual(W.update(store,K,()=>W.empty()),W.empty());
assert.deepEqual(W.get(store,K),W.empty()); // legacy keys cannot restore deleted state
assert.equal({}.polluted,undefined);
console.log('OK: migração v0.3, formatos antigo e atual, mesclagem, limites, remoção e falha sem escrita.');
