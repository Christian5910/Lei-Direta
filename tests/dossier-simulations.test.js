const assert=require('node:assert/strict');
global.window=global;
require('../data/knowledge.js');
require('../assets/workspace.js');
require('../assets/case-rules.js');
require('../assets/simulation-rules.js');
const W=RightsWorkspace,C=CaseRules,R=RightsSimulationRules,K=KNOWLEDGE;
const base={
 id:'legacy-v22',name:'Kana no Michi fictício',desc:'Dados inventados para o teste.',kind:'Site editorial e educacional',
 access:'Público',economic:'Gratuito',stage:'Desenvolvimento',area:'br',track:'unknown',record:'unknown',event:'unknown',
 features:['code','name','works','method','links','local'],completed:[0],answers:{code:'yes',name:'yes',works:'yes',method:'yes',links:'yes',local:'yes',embeds:'no',media:'no',accounts:'no',tech:'unknown'},
 rulesVersion:'BR-2026-12-12.1',taskProgress:['inventory','software-register'],obsoleteTasks:[],obsoleteCompleted:[]
};
const obj=(id,track,extra={})=>W.asset({id,label:'Ativo '+track,track,record:'none',event:'unknown',owner:'own',permission:'unknown',document:'',date:'',...extra});
const brand=obj('xbrand','brand');
const code=obj('xcode','software');
const media=obj('xmedia','media',{owner:'third',permission:'pending'});
const patent=obj('xtech','patent');
const scenario=(changes={})=>({...base,...changes});
const ids=d=>C.plan(d).tasks.map(t=>t.id);
const multi=C.transition(base,scenario({objects:[brand,code,media,patent]}));
const items=ids(multi);
assert.equal(new Set(items).size,items.length);
assert.equal(items.filter(x=>x==='inventory').length,1);
assert(items.includes('brand-file--xbrand'));
assert(items.includes('software-register--xcode'));
assert(!items.includes('software-register'));
assert(items.includes('object-confirm--xmedia'));
assert(!items.includes('patent-file--xtech'));
assert(!items.includes('copy-permission'));
assert(multi.taskProgress.includes('software-register--xcode'));
const opposite=obj('xopp','brand',{event:'opposition',record:'pending'});
const requirement=obj('xreq','design',{event:'requirement',record:'pending'});
const contradiction=obj('xbad','brand',{event:'appeal',record:'none'});
const process=ids(scenario({objects:[opposite,requirement,contradiction]}));
assert(process.includes('brand-opposition--xopp'));
assert(process.includes('meet-requirement--xreq'));
assert(!process.includes('check-appeal--xbad'));
assert(!ids(scenario({area:'foreign',objects:[brand]})).includes('brand-file--xbrand'));
const revised=C.transition({...multi,taskProgress:['inventory','brand-file--xbrand']},scenario({objects:[code]}));
assert.deepEqual(revised.taskProgress,['inventory']);
assert(revised.obsoleteCompleted.includes('brand-file--xbrand'));
assert.equal(R.fine('lgpd',100000001n).value,2000000n);
assert.equal(R.fine('lgpd',250000000000n).value,5000000000n);
assert.equal(R.fine('lgpd',250000000001n).value,5000000000n);
assert.equal(R.fine('lgpd',25n).value,1n);
assert.equal(R.fine('lgpd',0n).status,'unknown');
assert.equal(R.fine('copyright',75n).value,225000n);
assert.equal(R.fine('days',7n,360).value,2520n);
assert.equal(R.fine('days',7n,361),null);
assert.equal(R.fine('days',0n,10),null);
assert.equal(R.fine('lgpd','20'),null);
assert.deepEqual(R.date('soft','2000-12-31').value,[2051,1,1]);
assert.deepEqual(R.date('marca','2025-12-31').value,[2035,12,31]);
assert.equal(R.date('marca','2024-02-29').status,'leap');
assert.equal(R.date('soft','9999-12-31').status,'invalid');
assert.equal(R.date('pat','1900-02-29').status,'invalid');
assert.equal(R.date('marca','0000-01-01').status,'invalid');
assert.equal(R.sum([{cents:'7'},{cents:'100000000000'}]),100000000007n);
const rec={
  id:'snapshot1',kind:'multas',label:'Teto educacional',created:'2026-12-12',version:R.VERSION,authority:'ANPD',
  inputs:{mode:'lgpd',amount:'1250,50'},result:'R$ 25,01',formula:'Menor de dois valores.',caution:'Não é a multa aplicada.',
  references:[{source:'lgpd',article:'52',url:K.sources.lgpd.url,label:'LGPD'}]
};
const m=new Map([['workspace-v1',{saved:['biblioteca/lgpd/direitos'],notes:{lgpd:'Nota de legado'},dossiers:[base],flows:[]}]]);
const store={get:(k,d)=>structuredClone(m.get(k)??d),set:(k,v)=>(m.set(k,structuredClone(v)),true)};
const old=structuredClone(m.get('workspace-v1'));
W.associate(store,K,base.id,rec);
assert.deepEqual(m.get('workspace-v1'),old);
assert(m.has(W.storageKey));
assert.deepEqual(W.get(store,K).dossiers[0].simulations[0],W.simulation(rec));
assert.throws(()=>W.associate(store,K,'missing',rec),/não está mais salvo/);
assert.throws(()=>W.associate(store,K,base.id,rec),/já foi anexada/);
assert.throws(()=>W.associate(store,K,base.id,{...rec,id:'different',supersedes:'missing'}),/anterior/);
W.associate(store,K,base.id,{...rec,id:'snapshot2',supersedes:rec.id,result:'R$ 100,00',inputs:{mode:'lgpd',amount:'5000'}});
const state=W.get(store,K);
assert.equal(W.resumeSimulation(store,K,'multas','#dossie=legacy-v22&simulacao=snapshot1').record.result,'R$ 25,01');
assert.equal(W.resumeSimulation(store,K,'custos','#dossie=legacy-v22&simulacao=snapshot1'),null);
assert.deepEqual(W.parse(W.backup(state),K),state);
assert.deepEqual(W.parse(JSON.stringify({format:'biblioteca-espaco',version:1,...old}),K),old);
assert.deepEqual(W.parse(JSON.stringify({format:'lei-direta-dossie',schemaVersion:3,...state.dossiers[0]}),K).dossiers[0].simulations.map(x=>x.result),['R$ 25,01','R$ 100,00']);
assert.throws(()=>W.simulation({...rec,references:[{...rec.references[0],url:'https://invalid.example'}]}),/oficial/);
assert.throws(()=>W.simulation({...rec,created:'2026-02-30'}),/inválida/);
assert.throws(()=>W.simulation({...rec,inputs:{mode:'lgpd',amount:'1e5'}}),/inválido/);
assert.throws(()=>W.asset({...code,id:'__proto__'}),/inválido/);
assert.throws(()=>W.dossier({...multi,objects:[code,code]}),/duplicados/);
assert.equal(C.transition(state.dossiers[0],scenario()).simulations.length,2);
console.log('OK: ativos simultâneos, eventos contraditórios, autoria e progresso; centavos e datas; associação explícita, histórico, backup, migração e validação.');
