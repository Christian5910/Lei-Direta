/* Backups have no network access and are validated before changing local data. */
(function(g){
  'use strict';
  const FORMAT='biblioteca-espaco', VERSION=3, MAX_BYTES=12000000;
  const storageKey='workspace-v3', priorKey='workspace-v2', oldestKey='workspace-v1';
  const MAX_SIMULATIONS=20, MAX_CASE_OBJECTS=12, MAX_EVENTS_PER_ASSET=10;
  const storageKeys=Object.freeze([storageKey,priorKey,oldestKey]);
  const limits={saved:250,notes:120,dossiers:100,flows:100};
  const featureIDs=new Set('code name works media links embeds method deps local accounts minors tech team product international'.split(' '));
  const answerIDs=new Set([...featureIDs,'commissioned','permission','sensitive','academic','consumer','disclosure']);
  const caseChoices=Object.freeze({
    area:['unknown','br','mixed','foreign'],
    track:['unknown','brand','patent','design','software','work'],
    record:['unknown','none','pending','granted'],
    event:['unknown','opposition','requirement','appeal','nullity','infringement','dataRight','dataReport']
  });
  const profileOptions=Object.freeze({
    kind:['Site editorial e educacional','Software ou aplicativo','Projeto acadêmico','Produto ou invenção','Produção artística','Comércio ou serviço'],
    access:['Público','Privado','Restrito'],economic:['Gratuito','Comercial','Misto'],
    stage:['Planejamento','Desenvolvimento','Publicado','Registro em andamento','Possível violação']
  });
  const flowFields=Object.freeze({
    title:120, purpose:360, classes:240, recipients:360, retention:240, basis:240, safeguards:420
  });
  const empty=()=>({saved:[],notes:{},dossiers:[],flows:[]});
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const string=(x,n,min=0)=>typeof x==='string'&&x.length<=n&&x.trim().length>=min;
  const id=x=>string(x,100,1)&&/^[a-z0-9._-]+$/i.test(x);
  const allocate=()=>g.crypto?.randomUUID?.()??`r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  function fail(label){throw Error(label);}
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const enumValue=(x,opts)=>opts.includes(x);
  const objectTypes=Object.freeze(['brand','patent','design','software','work','media','data']);
  const timelineTypes=Object.freeze({filing:'Depósito do pedido',publication:'Publicação do pedido',requirement:'Exigência',decision:'Decisão',
    grant:'Concessão',renewal:'Renovação',maintenance:'Manutenção ou anuidade',opposition:'Oposição de terceiro',appeal:'Recurso',
    challenge:'Contestação de título concedido',use:'Possível uso indevido',incident:'Possível incidente com dados',
    workPublication:'Publicação ou divulgação da obra',workCreation:'Criação da obra ou software',workDeath:'Falecimento de autor'});
  const timelineOrigins=Object.freeze({reported:'Data informada, sem referência conferida',documented:'Referência documental indicada',planned:'Lembrete pessoal, não prazo legal'});
  const assetId=x=>typeof x==='string'&&/^x[a-z0-9-]{1,45}$/.test(x);
  const eventId=x=>typeof x==='string'&&/^e[a-z0-9]{1,12}$/.test(x);
  const caseOwnership=Object.freeze({unknown:'Não conferida',own:'Própria, segundo o perfil',joint:'Compartilhada ou contratual',third:'De terceiro'});
  const casePermission=Object.freeze({unknown:'Não conferida',confirmed:'Documento informado',pending:'Ainda falta conferir',notApplicable:'Não indicada para este ativo'});
  const civil=x=>{
    if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||x.startsWith('0000-'))return false;
    const date=new Date(x+'T00:00:00Z');
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===x;
  };
  const cents=(x,max=300000000000000000n)=>typeof x==='string'&&/^(?:0|[1-9]\d{0,17})$/.test(x)&&BigInt(x)<=max;
  const ruId=x=>string(x,65,1)&&/^[a-z0-9._-]+$/i.test(x);
  function unique(a){return new Set(a.map(x=>x.id)).size===a.length;}
  function itemEvent(x){
    if(!obj(x)||!eventId(x.id)||!own(timelineTypes,x.type)||!own(timelineOrigins,x.origin)||!string(x.date,10)||
       (x.date&&!civil(x.date))||!string(x.proof,250)||(x.origin==='documented'&&!x.proof.trim())||
       (x.origin==='planned'&&!x.date))fail('Evento inválido. Informe a data do lembrete ou a referência do documento, conforme o tipo de data.');
    return {id:x.id,type:x.type,origin:x.origin,date:x.date,proof:x.proof.trim()};
  }
  function asset(x){
    if(!obj(x)||!assetId(x.id)||!string(x.label,120,1)||!enumValue(x.track,objectTypes)||
       !enumValue(x.record,caseChoices.record)||!enumValue(x.event,caseChoices.event)||
       !own(caseOwnership,x.owner)||!own(casePermission,x.permission)||
       !string(x.document,260)||!string(x.date,10)||(x.date&&!civil(x.date)))fail('Ativo ou processo inválido.');
    const out={id:x.id,label:x.label.trim(),track:x.track,record:x.record,event:x.event,owner:x.owner,permission:x.permission,document:x.document.trim(),date:x.date};
    if(own(x,'hypothesis')){
      if(!string(x.hypothesis,700))fail('Hipótese do ativo incompatível.');
      if(x.hypothesis.trim())out.hypothesis=x.hypothesis.trim();
    }
    if(own(x,'events')){
      if(!Array.isArray(x.events)||x.events.length>MAX_EVENTS_PER_ASSET)fail('Número de eventos do ativo incompatível.');
      const events=x.events.map(itemEvent);
      if(!unique(events))fail('Identificadores de evento duplicados.');
      if(events.length)out.events=events;
    }
    return out;
  }
  function reference(r){
    if(!obj(r)||!string(r.source,70,1)||!/^[a-z][a-z0-9_]+$/.test(r.source)||!string(r.article,12)||
       (r.article&&!/^\d+(?:-[a-z])?$/i.test(r.article))||!string(r.label,220,1)||!string(r.url,600,1))fail('Referência de cálculo inválida.');
    let u;try{u=new URL(r.url);}catch{fail('Endereço da referência de cálculo inválido.');}
    if(u.protocol!=='https:'||u.username||u.password||u.port||!/\.(?:gov|leg|jus)\.br$/.test(u.hostname))fail('A fonte do cálculo não pertence a domínio oficial.');
    return {source:r.source,article:r.article,url:u.href,label:r.label};
  }
  const fineKinds=['lgpd','copyright','software','penal','days','lucros'];
  const dateKinds=['pat','mu','marca','design','soft','autor','foto'];
  function costLine(r){
    if(!obj(r)||!string(r.name,200,1)||!civil(r.date)||!cents(r.cents,100000000000n)||!enumValue(r.kind,['official','manual'])||
       (r.kind==='official'&&(!string(r.code,25,1)||!/^[0-9-]+$/.test(r.code)||!string(r.source,70,1)||!/^[a-z][a-z0-9_]+$/.test(r.source)||
        !ruId(r.tariffVersion)||!string(r.unit,100)||!string(r.condition,320)||!string(r.effective,10)||(r.effective&&!civil(r.effective))||
        !enumValue(r.rate,['normal','discount','exemption']))))fail('Linha de custos inválida.');
    const out={name:r.name,date:r.date,cents:r.cents,kind:r.kind};
    if(r.kind==='official')Object.assign(out,{code:r.code,source:r.source,tariffVersion:r.tariffVersion,unit:r.unit,condition:r.condition,effective:r.effective,rate:r.rate});
    return out;
  }
  function simulation(x){
    if(!obj(x)||!id(x.id)||!string(x.kind,12,1)||!string(x.label,160,1)||!ruId(x.version)||
       !civil(x.created)||!string(x.formula,480,1)||!string(x.caution,700,1)||!string(x.authority,120,1)||
       !string(x.result,300,1)||!obj(x.inputs)||!Array.isArray(x.references)||
       x.references.length>16||!x.references.length||
       (own(x,'supersedes')&&(!id(x.supersedes)||x.supersedes===x.id)))fail('Simulação inválida.');
    const p=x.inputs;
    let inputs;
    if(x.kind==='multas'){
      if(!enumValue(p.mode,fineKinds))fail('Modo de multa inválido.');
      inputs={mode:p.mode};
      if(['lgpd','copyright','days'].includes(p.mode)){
        if(!string(p.amount,16)||!/^\d{1,13}(?:[,.]\d{1,2})?$/.test(p.amount))fail('Valor do cálculo inválido.');
        inputs.amount=p.amount;
      }
      if(p.mode==='days'){
        if(!Number.isInteger(p.days)||p.days<10||p.days>360)fail('Quantidade de dias-multa inválida.');
        inputs.days=p.days;
      }
      if(p.mode==='software'){
        if(!enumValue(p.scenario,['basic','trade']))fail('Hipótese de software inválida.');
        inputs.scenario=p.scenario;
      }
    }else if(x.kind==='prazos'){
      if(!enumValue(p.mode,dateKinds)||!civil(p.date)||!enumValue(p.marker,['exercise','documented']))fail('Marco de vigência inválido.');
      inputs={mode:p.mode,date:p.date,marker:p.marker};
    }else if(x.kind==='custos'){
      if(!Array.isArray(p.rows)||p.rows.length>300||!p.rows.length)fail('Linhas de custos incompatíveis.');
      inputs={rows:p.rows.map(costLine)};
    }else fail('Ferramenta de cálculo inválida.');
    const out={id:x.id,kind:x.kind,label:x.label,version:x.version,created:x.created,formula:x.formula,caution:x.caution,authority:x.authority,
      result:x.result,inputs,references:x.references.map(reference)};
    if(own(x,'supersedes'))out.supersedes=x.supersedes;
    if(own(x,'asset')){
      const a=x.asset;
      if(!obj(a)||!assetId(a.id)||!string(a.label,120,1)||!objectTypes.includes(a.track))fail('Ativo da simulação inválido.');
      out.asset={id:a.id,label:a.label,track:a.track};
    }
    if(JSON.stringify(out).length>350000)fail('Simulação grande demais para o dossiê.');
    return out;
  }
  function dossier(d){
    if(!obj(d)||!id(d.id)||!string(d.name,120)||!string(d.desc,5000)||
       Object.entries(profileOptions).some(([key,opts])=>!opts.includes(d[key]))||
       !Array.isArray(d.features)||d.features.length>featureIDs.size||!d.features.every(x=>featureIDs.has(x))||
       !Array.isArray(d.completed)||d.completed.length>8||!d.completed.every(x=>Number.isInteger(x)&&x>=0&&x<8)) fail('Dossiê inválido ou incompatível.');
    const out={id:d.id,name:d.name,desc:d.desc,kind:d.kind,access:d.access,economic:d.economic,stage:d.stage,features:[...new Set(d.features)],completed:[...new Set(d.completed)]};
    for(const [k,opts] of Object.entries(caseChoices))if(Object.prototype.hasOwnProperty.call(d,k)){
      if(!opts.includes(d[k]))fail('Uma opção do dossiê é inválida.');
      out[k]=d[k];
    }
    if(Object.prototype.hasOwnProperty.call(d,'answers')){
      if(!obj(d.answers)||Object.keys(d.answers).length>answerIDs.size)fail('Respostas do dossiê inválidas.');
      const entries=Object.entries(d.answers);
      if(entries.some(([k,v])=>!answerIDs.has(k)||!['yes','no','unknown'].includes(v)||
          (featureIDs.has(k)&&out.features.includes(k)!==(v==='yes'))))fail('Respostas do dossiê inválidas ou incompatíveis com o perfil.');
      out.answers=Object.fromEntries(entries);
    }
    if(Object.prototype.hasOwnProperty.call(d,'rulesVersion')){
      if(!string(d.rulesVersion,40,1)||!/^[a-z0-9.-]+$/i.test(d.rulesVersion))fail('Versão de regras inválida.');
      out.rulesVersion=d.rulesVersion;
    }
    for(const k of ['taskProgress','obsoleteTasks','obsoleteCompleted'])if(Object.prototype.hasOwnProperty.call(d,k)){
      if(!Array.isArray(d[k])||d[k].length>240||!d[k].every(v=>string(v,82,1)&&/^[a-z][a-z0-9-]+$/.test(v)))fail('Progresso do dossiê inválido.');
      out[k]=[...new Set(d[k])];
    }
    if(own(d,'objects')){
      if(!Array.isArray(d.objects)||d.objects.length>MAX_CASE_OBJECTS)fail('Número de ativos do dossiê incompatível.');
      out.objects=d.objects.map(asset);
      if(!unique(out.objects))fail('Identificadores de ativos duplicados.');
    }
    if(own(d,'simulations')){
      if(!Array.isArray(d.simulations)||d.simulations.length>MAX_SIMULATIONS)fail('O dossiê aceita até 20 simulações.');
      out.simulations=d.simulations.map(simulation);
      if(!unique(out.simulations))fail('Identificadores de simulação duplicados.');
    }
    if(own(d,'subjects')){
      if(!Array.isArray(d.subjects)||d.subjects.length>20||
         !d.subjects.every(x=>string(x,100,3)&&/^[a-z0-9-]+\/[a-z0-9-]+$/.test(x)))fail('Lista de leituras incompatível.');
      out.subjects=[...new Set(d.subjects)];
    }
    if(own(d,'readingAssets')){
      if(!obj(d.readingAssets)||Object.keys(d.readingAssets).length>20)fail('Vínculos de leitura incompatíveis.');
      const pairs=Object.entries(d.readingAssets);
      if(pairs.some(([path,value])=>!out.subjects?.includes(path)||!assetId(value)||!out.objects?.some(a=>a.id===value)))
        fail('Uma leitura está vinculada a um ativo que não consta no dossiê.');
      if(pairs.length)out.readingAssets=Object.fromEntries(pairs);
    }
    if(out.taskProgress?.some(k=>out.obsoleteTasks?.includes(k))||out.obsoleteCompleted?.some(k=>!out.obsoleteTasks?.includes(k)))fail('Histórico de tarefas incompatível.');
    return out;
  }
  function flow(d){
    if(!obj(d)||!id(d.id)||Object.entries(flowFields).some(([k,n])=>!string(d[k],n,k==='title'||k==='purpose'?1:0))) fail('Operação de dados inválida.');
    return {id:d.id,...Object.fromEntries(Object.keys(flowFields).map(k=>[k,d[k].trim()]))};
  }
  function favorite(k,knowledge){
    if(!string(k,145,1)||!/^biblioteca\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(k))return false;
    const [, p, s]=k.split('/');
    const page=knowledge.pages.find(x=>x.id===p);
    return !!page&&(!s||page.sections.some(x=>x.id===s));
  }
  function validate(d,knowledge){
    if(!obj(d)||!Array.isArray(d.saved)||!obj(d.notes)||!Array.isArray(d.dossiers)||!Array.isArray(d.flows))fail('Estrutura de backup incompatível.');
    if(d.saved.length>limits.saved||Object.keys(d.notes).length>limits.notes||d.dossiers.length>limits.dossiers||d.flows.length>limits.flows)fail('O backup ultrapassa os limites do espaço local.');
    if(!d.saved.every(k=>favorite(k,knowledge)))fail('O backup contém um favorito incompatível.');
    const pairs=Object.entries(d.notes);
    if(!pairs.every(([k,v])=>favorite('biblioteca/'+k,knowledge)&&!k.includes('/')&&string(v,5000)))fail('O backup contém uma anotação inválida.');
    const dossiers=d.dossiers.map(dossier), flows=d.flows.map(flow);
    if(dossiers.some(d=>d.subjects?.some(k=>!favorite('biblioteca/'+k,knowledge))))fail('Leitura do dossiê não encontrada na biblioteca.');
    if(!unique(dossiers)||!unique(flows))fail('Registros com identificadores duplicados.');
    return {saved:[...new Set(d.saved)],notes:Object.fromEntries(pairs),dossiers,flows};
  }
  function parse(text,K){
    if(typeof text!=='string'||text.length>MAX_BYTES)fail('O arquivo é grande demais.');
    let d;try{d=JSON.parse(text);}catch{fail('O arquivo não contém JSON válido.');}
    if(obj(d)&&Object.prototype.hasOwnProperty.call(d,'format')){
      if(d.format==='lei-direta-dossie'){
        if(![2,3,4].includes(d.schemaVersion))fail('Versão de dossiê não reconhecida.');
        return validate({...empty(),dossiers:[d]},K);
      }
      if(d.format!==FORMAT||![1,2,VERSION].includes(d.version)) fail('Este arquivo não é um backup do Meu espaço. O acervo tem importação própria.');
      return validate(d,K);
    }
    // Older versions exported either one dossier or the three workspace collections.
    if(obj(d)&&Object.prototype.hasOwnProperty.call(d,'dossiers')) return validate({saved:d.saved??[],notes:d.notes??{},dossiers:d.dossiers,flows:[]},K);
    if(obj(d)&&Object.prototype.hasOwnProperty.call(d,'id'))return validate({...empty(),dossiers:[d]},K);
    fail('Formato de backup não reconhecido.');
  }
  function merge(current,incoming,K){
    const keep=(a,b)=>{const m=new Map(a.map(x=>[x.id,x]));for(const x of b)if(!m.has(x.id))m.set(x.id,x);return [...m.values()]};
    const result={saved:[...new Set([...current.saved,...incoming.saved])],notes:{...incoming.notes,...current.notes},
      dossiers:keep(current.dossiers,incoming.dossiers),flows:keep(current.flows,incoming.flows)};
    return validate(result,K);
  }
  function lift(old,K){
    const one=(fn,x)=>{try{return [fn(x)];}catch{return []}};
    const rows=(a,limit)=>Array.isArray(a)?a.slice(0,limit):[];
    const notes=obj(old.notes)?Object.entries(old.notes).filter(([k,v])=>!k.includes('/')&&favorite('biblioteca/'+k,K)&&string(v,5000)).slice(0,limits.notes):[];
    return {saved:[...new Set(rows(old.saved,limits.saved).filter(k=>favorite(k,K)))],notes:Object.fromEntries(notes),
      dossiers:rows(old.dossiers,limits.dossiers).flatMap(x=>one(dossier,x)),flows:[]};
  }
  const get=(s,K)=>{const d=s.get(storageKey,null)??s.get(priorKey,null)??s.get(oldestKey,null);return d?validate(d,K):lift(Object.fromEntries(['saved','notes','dossiers'].map(k=>[k,s.get(k,null)])),K);};
  function update(s,K,fn){
    const next=validate(fn(get(s,K)),K);
    if(JSON.stringify(next).length>MAX_BYTES||!s.set(storageKey,next))fail('Não foi possível gravar neste navegador. Nenhuma alteração foi confirmada.');
    return next;
  }
  const backup=d=>JSON.stringify({format:FORMAT,version:VERSION,...d},null,2);
  const needsV4=d=>Boolean(d.objects?.some(a=>a.events?.length||a.hypothesis)||d.simulations?.some(r=>r.asset)||d.subjects?.length);
  async function checksum(value){
    if(!g.crypto?.subtle)return null;
    const clean=Object.fromEntries(Object.entries(value).filter(([key])=>key!=='integrity'));
    // JSON key order is part of this representation; whitespace outside strings is ignored.
    const digest=await g.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(clean)));
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function seal(value){
    const copy=JSON.parse(typeof value==='string'?value:JSON.stringify(value));
    if(!g.crypto?.subtle)fail('A conferência de integridade exige um contexto seguro. Abra pelo iniciador local e tente de novo.');
    copy.integrity={algorithm:'SHA-256',digest:await checksum(copy)};
    return JSON.stringify(copy,null,2);
  }
  async function parseVerified(text,K){
    const validated=parse(text,K), raw=JSON.parse(text);
    if(!own(raw,'integrity')&&raw.version!==VERSION&&raw.schemaVersion!==4)return {validated,verified:false};
    if(!obj(raw.integrity)||raw.integrity.algorithm!=='SHA-256'||typeof raw.integrity.digest!=='string'||
       !/^[a-f0-9]{64}$/.test(raw.integrity.digest)||await checksum(raw)!==raw.integrity.digest)fail('Integridade do arquivo não confirmada. Abra o backup original pelo iniciador. Nenhum dado foi importado.');
    return {validated,verified:true};
  }
  function associate(s,K,caseId,entry,expectedAsset=null){
    const record=simulation(entry);
    return update(s,K,w=>{
      const target=w.dossiers.find(d=>d.id===caseId);
      if(!target)fail('O dossiê não está mais salvo. Confira o Meu espaço.');
      if(record.asset){
        const a=target.objects?.find(x=>x.id===record.asset.id);
        if(!a||a.label!==record.asset.label||a.track!==record.asset.track||
           (expectedAsset&&JSON.stringify(a)!==JSON.stringify(expectedAsset)))fail('O ativo mudou ou deixou de existir neste dossiê. Reabra o formulário para conferir.');
      }
      const simulations=target.simulations??[];
      if(simulations.some(x=>x.id===record.id))fail('Esta simulação já foi anexada.');
      if(record.supersedes&&!simulations.some(x=>x.id===record.supersedes))fail('A simulação anterior não está mais salva neste dossiê.');
      return {...w,dossiers:w.dossiers.map(d=>d.id===caseId?{...d,simulations:[...simulations,record]}:d)};
    });
  }
  function simContext(s,K,kind,fragment){
    const pointers=new URLSearchParams(fragment.replace(/^#/,''));
    const caseId=pointers.get('dossie'),simulationId=pointers.get('simulacao'),objectId=pointers.get('ativo');
    if(!id(caseId)||(!id(simulationId)&&!assetId(objectId)))return null;
    const context=get(s,K).dossiers.find(d=>d.id===caseId);
    if(!context)return null;
    const record=id(simulationId)?context.simulations?.find(x=>x.id===simulationId&&x.kind===kind):null;
    if(simulationId&&!record)return null;
    const target=record?.asset?.id||objectId;
    const object=target?context.objects?.find(a=>a.id===target):null;
    return {caseId,record:record??null,object:object??null,requestedObject:target??null};
  }
  function resumeSimulation(s,K,kind,fragment){
    const context=simContext(s,K,kind,fragment);
    return context?.record?{caseId:context.caseId,record:context.record}:null;
  }
  g.RightsWorkspace=Object.freeze({MAX_BYTES,MAX_CASE_OBJECTS,MAX_SIMULATIONS,MAX_EVENTS_PER_ASSET,storageKey,priorKey,storageKeys,profileOptions,flowFields,objectTypes,caseOwnership,casePermission,timelineTypes,timelineOrigins,itemEvent,
    empty,allocate,dossier,asset,simulation,associate,simContext,resumeSimulation,needsV4,seal,parseVerified,flow,favorite,validate,parse,merge,lift,get,update,backup});
})(globalThis);
