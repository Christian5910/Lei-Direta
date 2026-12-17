/* Adaptive case UI, loaded only on its own multipage document. */
(function(g){
'use strict';
const MAX_INCOMING_READINGS=8;
const readingReasons=Object.freeze({
 'marcas/registro':'Se estiver estudando o pedido de uma marca ou logotipo, ajuda a separar escolha do sinal, classe e acompanhamento.',
 'marcas/vigencia':'Se já existir registro, explica a duração e a diferença entre concessão e prorrogação.',
 'software/protecao':'Ajuda a distinguir a proteção do código, a prova de autoria e o registro facultativo.',
 'software/titularidade':'Se houver equipe, emprego ou encomenda, orienta a revisar contrato e contribuição.',
 'software/versoes':'Mostra como organizar versões e evidências de criação sem presumir titularidade.',
 'direitos-autorais/catalogo':'Ajuda a separar link, incorporação e cópia de capas ou de outros arquivos, inclusive offline.',
 'direitos-autorais/uso':'Esclarece quando conferir autorização, licença ou exceção antes de usar obra de terceiro.',
 'lgpd/criancas':'Se o serviço envolver crianças ou adolescentes, orienta a examinar o melhor interesse e as condições do tratamento.',
 'lgpd/base-legal':'Se houver tratamento de dados pessoais, ajuda a verificar finalidade e hipótese legal.',
 'lgpd/seguranca':'Se houver dados pessoais ou suspeita de incidente, orienta a identificar riscos e pontos de verificação.',
 'patentes/exame-anuidades':'Distingue pedido de exame, manutenção anual e fase de pedido ou de patente concedida.',
 'procedimentos/defesa':'Ajuda a distinguir a reação a pedido, decisão, título concedido ou suspeita de uso indevido.'
});
function topicSeeds(fragment,K,W){
 const text=typeof fragment==='string'?fragment:'';
 const available=path=>{
   if(!/^[a-z0-9-]{1,50}\/[a-z0-9-]{1,60}$/.test(path)||!W.favorite('biblioteca/'+path,K))return null;
   const [chapter,section]=path.split('/'),page=K.pages.find(p=>p.id===chapter),known=page?.sections?.find(s=>s.id===section);
   return known?{path,title:known.title,refs:known.refs||[],reason:readingReasons[path]||
      'Leitura de '+page.title+' para entender “'+known.title+'” e conferir suas condições na fonte.'}:null;
 };
 const out={mode:'library',readings:[],ignored:0};
 if(text.length>1800)return out;
 const p=new URLSearchParams(text.replace(/^#/,''));
 if(p.has('leituras')){
   out.mode='search';
   const seen=new Set();
   for(const key of p.get('leituras').split(',')){
     if(seen.has(key))continue;
     seen.add(key);
     if(!key)continue;
     const data=available(key);
     if(!data||out.readings.length>=MAX_INCOMING_READINGS)out.ignored++;
     else out.readings.push(data);
   }
 }else if(p.has('assunto')){
   const data=available(p.get('assunto'));if(data)out.readings.push(data);
 }
 return out;
}
function mount(main,{K,W,store,esc,toast,notice,refs,sectionLink,download}){
 const $=(q,r=document)=>r.querySelector(q);
function caseTool(){
 const printExpansions=new Set();
 g.addEventListener('beforeprint',()=>{
   for(const d of main.querySelectorAll('details[data-sim-details]:not([open])')){d.open=true;printExpansions.add(d);}
 });
 g.addEventListener('afterprint',()=>{for(const d of printExpansions)d.open=false;printExpansions.clear();});
 const C=CaseRules,fields=['name','desc',...Object.keys(W.profileOptions),...Object.keys(C.fields)];
 const options=o=>(Array.isArray(o)?o.map(v=>[v,v]):Object.entries(o)).map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
 const choice=(k,n,o)=> `<div data-select="${k}"><label for="project-${k}">${n}</label><select id="project-${k}">${options(o)}</select></div>`;
 const ask=([k,label])=>`<fieldset class="case-question" data-question="${k}"><legend>${esc(label)}</legend><div class="case-answers">${[['yes','Sim'],['no','Não'],['unknown','Não sei']].map(([a,label])=>`<label class="check"><input type="radio" name="answer-${k}" value="${a==='yes'?k:a}" data-answer="${a}">${label}</label>`).join('')}</div></fieldset>`;
 main.innerHTML=`<div class="layout"><aside class="toc"><h2 class="eyebrow">Roteiro local</h2><a href="#case-form">Perfil do projeto</a><a href="#case-out">Resultado do roteiro</a><button id="load-kana" type="button">Exemplo Kana no Michi</button>
 <p class="muted">Use dados fictícios, sem informações confidenciais. O dossiê fica neste navegador se você salvar. O arquivo de backup é legível sem senha; guarde-o em um local protegido.</p>
 <details class="case-guide"><summary>Compare duas situações</summary><p>Carregue o exemplo e monte o roteiro. Depois marque que o site guarda uma capa offline ou incorpora um player. Compare as tarefas novas com as anteriores.</p></details></aside>
 
 <article><section class="panel case-guide" id="case-topic-entry" hidden aria-labelledby="case-topic-heading">
 <h2 id="case-topic-heading">Leitura para o dossiê</h2><p id="case-topic-intro"></p><ul id="case-topic-options" hidden></ul>
 <label id="case-topic-existing-label" for="case-topic-existing" hidden>Dossiê existente (opcional)</label><select id="case-topic-existing" hidden><option value="">Começar novo roteiro</option></select>
 <button id="case-topic-resume" type="button" hidden>Continuar no dossiê escolhido</button>
 <button id="case-topic-add" type="button">Incluir leitura no rascunho</button><p id="case-topic-status" role="status"></p>
 </section><form id="case-form" tabindex="-1"><label for="project-name">Nome do projeto (opcional)</label><input id="project-name" placeholder="Meu projeto" maxlength="120">
 <label for="project-desc">Descreva seu projeto (opcional)</label><textarea id="project-desc" maxlength="5000" placeholder="Ex.: site de ensino de idiomas com links externos e textos próprios."></textarea>
 <button type="button" id="suggest" aria-controls="suggestions">Sugerir características pela descrição</button><p id="case-suggest-status" class="muted" role="status"></p><div id="suggestions"></div>
 <div class="fieldgrid">${Object.entries(W.profileOptions).map(([k,v])=>choice(k,{kind:'Tipo de projeto',access:'Acesso',economic:'Modelo econômico',stage:'Momento do projeto'}[k],v)).join('')}${choice('area','Onde o projeto atua?',C.areas)}</div>
 <h2 class="field-heading">Características do projeto</h2><p>Escolha “Sim”, “Não” ou “Não sei”. Deixar uma pergunta em branco não equivale a responder “Não”. As respostas abrem perguntas complementares.</p>
 ${C.groups.map(([label,qs],i)=>`<details class="case-group"${i<2?' open':''}><summary>${esc(label)}</summary>${qs.map(ask).join('')}</details>`).join('')}
 <details class="case-group" id="case-assets"><summary>Ativos e processos do projeto</summary>
 <p>Separe código, marca, obra, mídia ou dados. Para cada ativo, registre o que você sabe sobre titularidade, autorização e atos do processo. Evite segredos, nomes de terceiros e dados pessoais.</p>
 <p id="case-asset-status" role="status"></p><div id="case-asset-list"></div><button id="add-case-asset" type="button">Adicionar ativo ou processo</button></details>
 <details class="case-group" id="case-process"><summary>Objeto principal do roteiro (opcional)</summary><p>Este campo mantém a escolha de dossiês anteriores. Use a lista de ativos para acompanhar objetos separados. Nenhuma escolha confirma registro, infração ou direito.</p><div class="fieldgrid">
 ${choice('track','Objeto que quer analisar',C.tracks)}${choice('record','Situação do pedido ou título',C.records)}${choice('event','Ato ou problema a examinar',C.events)}</div></details>
 <p id="case-profile-alert" role="alert"></p><div class="toolbar"><button class="primary" type="submit">Montar roteiro jurídico</button></div></form><p id="case-stale" class="notice" role="status" hidden></p><div id="case-out" tabindex="-1"></div></article></div>`;
 const f=$('#case-form'),stale=$('#case-stale'),out=$('#case-out'),Cfields=Object.keys(C.fields);
 let pending=null,suggestionVersion=0,previousSaved=null,subjects=[],readingAssets={},profileDirty=false;
 const assetList=$('#case-asset-list'),assetStatus=$('#case-asset-status');
 const types={...C.tracks,media:'Mídia de terceiros',data:'Dados pessoais'};
 delete types.unknown;
 const readAssets=()=>[...assetList.querySelectorAll('[data-object]')].map(r=>({
   id:r.dataset.object,...Object.fromEntries([...r.querySelectorAll('[data-object-field]')].map(n=>[n.dataset.objectField,n.value])),
   events:[...r.querySelectorAll('[data-event-record]')].map(e=>({id:e.dataset.eventRecord,...Object.fromEntries([...e.querySelectorAll('[data-event-field]')].map(n=>[n.dataset.eventField,n.value]))}))
 }));
 function drawAssets(items){
   const select=(x,k,label,opts)=>`<div><label for="${x.id}-${k}">${esc(label)}</label><select data-object-field="${k}" id="${x.id}-${k}">${options(opts)}</select></div>`;
   const eventEditor=(asset,e,n)=>{
     const id=asset+'-'+e.id;
     const choice=(k,label,opts)=>`<div><label for="${id}-${k}">${esc(label)}</label><select data-event-field="${k}" id="${id}-${k}">${options(opts)}</select></div>`;
     return `<fieldset class="case-question" data-event-record="${e.id}"><legend>Evento ${n+1}</legend><div class="fieldgrid">
       ${choice('type','Tipo de evento',W.timelineTypes)}
       ${choice('origin','O que esta data representa?',W.timelineOrigins)}
       <div><label for="${id}-date">Data informada</label><input data-event-field="date" id="${id}-date" type="date" value="${esc(e.date)}"></div>
       <div><label for="${id}-proof">Referência do documento, sem anexar arquivo</label><input data-event-field="proof" id="${id}-proof" maxlength="250" value="${esc(e.proof)}"></div>
     </div><button data-remove-event="${e.id}" type="button">Retirar evento ${n+1}</button></fieldset>`;
   };
   assetList.innerHTML=items.map((x,i)=>`<fieldset class="card" data-object="${esc(x.id)}"><legend>Ativo ${i+1}</legend>
   <div class="fieldgrid"><div><label for="${x.id}-label">Nome do ativo</label><input id="${x.id}-label" maxlength="120" data-object-field="label" required value="${esc(x.label)}"></div>
   ${select(x,'track','Tipo de ativo',types)}
   ${select(x,'owner','Titularidade informada',W.caseOwnership)}
   ${select(x,'permission','Situação da permissão',W.casePermission)}
   ${select(x,'record','Etapa do registro',C.records)}
   ${select(x,'event','Ato ou situação a conferir',C.events)}
   <div><label for="${x.id}-date">Data de referência no documento, se houver</label><input id="${x.id}-date" type="date" data-object-field="date" value="${esc(x.date)}"></div>
   </div><label for="${x.id}-document">Documento ou ato a conferir</label><input id="${x.id}-document" maxlength="260" data-object-field="document" value="${esc(x.document)}">
   <label for="${x.id}-hypothesis">O que falta conferir neste ativo?</label><textarea id="${x.id}-hypothesis" maxlength="700" data-object-field="hypothesis">${esc(x.hypothesis||'')}</textarea>
   <details data-event-panel="${x.id}"${x.events?.length?' open':''}><summary>Linha do tempo e lembretes</summary>
   <p>Registre atos separados. Se a data é só uma lembrança escolhida por você, marque “Lembrete pessoal”. A referência não comprova, por si só, o prazo aplicável.</p>
   ${(x.events??[]).map((e,n)=>eventEditor(x.id,e,n)).join('')}
   <button data-add-event="${x.id}" type="button"${x.events?.length>=W.MAX_EVENTS_PER_ASSET?' disabled':''}>Adicionar evento</button></details>
   <button type="button" data-remove-object="${esc(x.id)}" aria-label="Remover ativo ${i+1}">Remover ativo</button></fieldset>`).join('');
   for(const x of items){
     for(const k of ['track','owner','permission','record','event'])$('#'+x.id+'-'+k).value=x[k];
     for(const e of x.events??[])for(const k of ['type','origin'])$('#'+x.id+'-'+e.id+'-'+k).value=e[k];
   }
   $('#add-case-asset').disabled=items.length>=W.MAX_CASE_OBJECTS;
 }
 $('#add-case-asset').onclick=()=>{
   const items=readAssets();
   if(items.length>=W.MAX_CASE_OBJECTS)return;
   const id='x'+W.allocate().slice(0,38).toLowerCase().replace(/[^a-z0-9-]/g,'');
   drawAssets([...items,{id,label:'',track:'brand',owner:'unknown',permission:'unknown',record:'unknown',event:'unknown',document:'',date:''}]);
   assetStatus.textContent='Ativo incluído. Preencha o nome e indique apenas o que sabe.';profileDirty=true;
   $('#'+id+'-label')?.focus();invalidate();
 };
 assetList.addEventListener('click',e=>{
   const button=e.target.closest('button');
   if(!button)return;
   const aid=button.closest('[data-object]')?.dataset.object,items=readAssets();
   const object=items.find(x=>x.id===aid);
   if(!object)return;
   if(button.dataset.removeObject){
     drawAssets(items.filter(x=>x.id!==aid));assetStatus.textContent='Ativo removido deste rascunho.';$('#add-case-asset').focus();
   }else if(button.dataset.addEvent&&object.events.length<W.MAX_EVENTS_PER_ASSET){
     const id='e'+W.allocate().replace(/[^a-z0-9]/g,'').slice(-12);
     object.events.push({id,type:'filing',origin:'reported',date:'',proof:''});drawAssets(items);
     assetStatus.textContent='Evento adicionado ao rascunho.';$('#'+aid+'-'+id+'-type').focus();
   }else if(button.dataset.removeEvent){
     object.events=object.events.filter(x=>x.id!==button.dataset.removeEvent);drawAssets(items);
     const panel=assetList.querySelector('[data-event-panel="'+aid+'"]');panel.open=true;
     panel.querySelector('[data-add-event]').focus();assetStatus.textContent='Evento retirado do rascunho.';
   }else return;
   profileDirty=true;invalidate();
 });
 function field(k){return $('#project-'+k);}
 function answer(k,a){return f.querySelector(`[name="answer-${k}"][data-answer="${a}"]`);}
 function values(){
   const d=Object.fromEntries(fields.map(k=>[k,field(k).value]));
   d.answers=Object.fromEntries([...f.querySelectorAll('[data-answer]:checked')].map(el=>[el.name.slice(7),el.dataset.answer]));
   d.features=C.core.filter(k=>d.answers[k]==='yes');
   const objects=readAssets();
   if(objects.length||Object.hasOwn(pending??{},'objects'))d.objects=objects;
   if(subjects.length||Object.hasOwn(pending??{},'subjects'))d.subjects=[...subjects];
   const links=Object.entries(readingAssets).filter(([p,id])=>subjects.includes(p)&&objects.some(x=>x.id===id));
   if(links.length)d.readingAssets=Object.fromEntries(links);
   return d;
 }
 function update(){
   const d=values();
   for(const box of f.querySelectorAll('[data-question]')){
     const show=C.applies(d,box.dataset.question);box.hidden=!show;box.disabled=!show;
   }
   for(const b of $('#suggestions').querySelectorAll('[data-suggest]')) b.setAttribute('aria-pressed',String(answer(b.dataset.suggest,'yes').checked));
   $('#case-process').open ||= ['Possível violação','Registro em andamento'].includes(d.stage);
 }
 function invalidate(){
   if(!pending||!$('#case-result-heading'))return;
   stale.hidden=false;stale.textContent='O perfil mudou. Monte o roteiro novamente antes de salvar ou exportar.';
   for(const b of out.querySelectorAll('[data-task],#save-case,#export-case,#md-case,[data-print],[data-remove-simulation],[data-remove-subject]'))b.disabled=true;
   for(const l of out.querySelectorAll('[data-asset-handoff],[data-procedure-guide]'))l.hidden=true;
 }
 function resetSuggestions(){suggestionVersion++;$('#suggestions').textContent='';$('#case-suggest-status').textContent='';}
 function setProfile(d){
   for(const k of fields)if(d[k]!==undefined)field(k).value=d[k];
   drawAssets(d.objects??[]);subjects=[...(d.subjects??[])];readingAssets={...d.readingAssets};syncReadingButtons();
   $('#case-assets').open=Boolean(d.objects?.length);assetStatus.textContent='';
   for(const el of f.querySelectorAll('[data-answer]'))el.checked=C.read(d,el.name.slice(7))===el.dataset.answer;
   for(const box of f.querySelectorAll('details.case-group'))if(box.querySelector('[data-answer]:checked'))box.open=true;
   $('#case-process').open ||= Cfields.some(k=>d[k]&&d[k]!=='unknown');
   update();
 }
 $('#project-desc').oninput=resetSuggestions;
 f.addEventListener('input',()=>{profileDirty=true;update();invalidate();});
 $('#load-kana').onclick=()=>{
   const related=previousSaved?[]:[...subjects];
   f.reset();pending=null;previousSaved=null;$('#case-profile-alert').textContent='';out.textContent='';stale.hidden=true;stale.textContent='';resetSuggestions();
   setProfile({name:'Kana no Michi',desc:'Exercício fictício: site de estudo de japonês com código e textos próprios, links para as fontes e notas no aparelho. Compare com o cenário em que armazena uma capa ou incorpora um player.',
   kind:'Site editorial e educacional',access:'Público',economic:'Gratuito',stage:'Desenvolvimento',area:'br',features:['code','name','works','links','method','deps','local'],answers:{media:'no',embeds:'no',accounts:'no',tech:'unknown'},subjects:related});
   profileDirty=true;field('name').focus();toast('Exemplo carregado. Revise as características.');
 };
 $('#suggest').onclick=async()=>{
   const description=field('desc'),text=description.value.trim(),status=$('#case-suggest-status'),box=$('#suggestions');
   resetSuggestions();const version=suggestionVersion;
   if(text.replace(/[^\p{L}\p{N}]/gu,'').length<3){status.textContent='Escreva uma descrição para receber sugestões ou escolha as características manualmente.';description.focus();return;}
   status.textContent='Buscando características…';
   let search;
   try{search=await loadPortalSearch();}
   catch {if(version===suggestionVersion)status.textContent='A busca não carregou. Escolha as características manualmente.';return;}
   if(version!==suggestionVersion)return;
   const ids=new Set(search.search(text).slice(0,7).map(r=>r.id));
   const picks=C.questions.filter((q)=>C.core.includes(q[0])&&q.slice(2).some(id=>ids.has(id)));
   status.textContent=picks.length?picks.length+' característica(s) para conferir.':'Não encontrei sugestões. Escolha as características manualmente.';
   if(!picks.length)return;
   box.innerHTML='<p>Sugestões da busca local. Confirme apenas o que se aplica.</p>'+picks.map(([k,label])=>`<button type="button" class="tag" data-suggest="${k}" aria-pressed="${answer(k,'yes').checked}">${esc(label)}</button>`).join(' ');
   for(const b of box.querySelectorAll('[data-suggest]')){
     const k=b.dataset.suggest;let restored=C.read(values(),k);
     b.onclick=()=>{
       const current=C.read(values(),k),target=current==='yes'?(restored==='yes'?'unknown':restored):'yes';
       if(current!=='yes')restored=current;
       const el=answer(k,target);
       if(el)el.checked=true;else answer(k,'yes').checked=false;
       answer(k,'yes').dispatchEvent(new Event('input',{bubbles:true}));
     };
   }
 };
 const opening=new URL(location.href),legacyId=opening.searchParams.get('dossie'),params=new URLSearchParams(opening.hash.slice(1)),
       resumeId=params.get('dossie')||legacyId, focusAsset=params.get('ativo');
 const isSaved=asset=>Boolean(previousSaved?.objects?.some(x=>JSON.stringify(x)===JSON.stringify(asset)));
 if(legacyId){opening.searchParams.delete('dossie');params.set('dossie',resumeId);opening.hash=params.toString();history.replaceState(null,'',opening);}
 const incoming=topicSeeds(opening.hash,K,W),multi=incoming.mode==='search';
 const topicStatus=$('#case-topic-status'),topicOptions=$('#case-topic-options');
 function syncReadingButtons(){
   for(const button of topicOptions?.querySelectorAll('[data-reading]')??[]){
     const selected=subjects.includes(button.dataset.reading);
     button.setAttribute('aria-pressed',String(selected));
     button.nextElementSibling.textContent=selected?'Incluída neste rascunho.':'Não incluída.';
   }
 }
 function toggleReading(id,allowRemove){
   if(subjects.includes(id)){
     if(!allowRemove){topicStatus.textContent='Esta leitura já está no rascunho.';return;}
     dropSubject(id);topicStatus.textContent='Leitura retirada do rascunho.';
   }else{
     if(subjects.length>=20){topicStatus.textContent='O roteiro já tem 20 leituras.';return;}
     subjects.push(id);syncReadingButtons();
     topicStatus.textContent='Leitura incluída no rascunho. Monte o roteiro e salve para manter.';
   }
   profileDirty=true;invalidate();
 }
 if(incoming.readings.length||multi){
   $('#case-topic-entry').hidden=false;
   const single=$('#case-topic-add');
   if(multi){
     $('#case-topic-heading').textContent='Leituras sugeridas pela busca';
     $('#case-topic-intro').textContent=(incoming.readings.length
       ?'A busca indicou estas leituras. Escolha uma por vez, ou nenhuma. A pergunta original e suas características não foram copiadas.'
       :'Este endereço não trouxe leituras reconhecidas no acervo. Você pode montar um roteiro sem elas.')
       +(incoming.ignored?' Algumas sugestões não são reconhecidas ou excedem o limite de oito.':'');
     single.hidden=true;
     topicOptions.hidden=!incoming.readings.length;
     topicOptions.innerHTML=incoming.readings.map(x=>'<li>'+sectionLink(x.path)+'<p>'+esc(x.reason)+'</p>'+refs(x.refs.slice(0,2))+'<button type="button" data-reading="'+esc(x.path)+'" aria-pressed="false">Incluir '+esc(x.title)+'</button> <span class="muted">Não incluída.</span></li>').join('');
     topicOptions.addEventListener('click',e=>{const b=e.target.closest('[data-reading]');if(b)toggleReading(b.dataset.reading,true);});
   }else{
     const x=incoming.readings[0];
     $('#case-topic-intro').textContent='Leitura escolhida: '+x.title+'. Origem: biblioteca. '+x.reason+' A leitura não muda as respostas nem determina uma medida jurídica.';
     topicOptions.hidden=false;
     topicOptions.innerHTML='<li>'+refs(x.refs.slice(0,2))+'</li>';
     single.onclick=()=>toggleReading(x.path,false);
   }
   const pick=$('#case-topic-existing');
   try{
     const options=W.get(store,K).dossiers.filter(d=>d.id!==resumeId);
     for(const d of options){const o=document.createElement('option');o.value=d.id;o.textContent=d.name||'Meu projeto';pick.append(o);}
     if(options.length&&incoming.readings.length){
        $('#case-topic-existing-label').hidden=false;pick.hidden=false;$('#case-topic-resume').hidden=false;
        $('#case-topic-resume').onclick=()=>{
          if(!pick.value){topicStatus.textContent='Escolha o dossiê que deseja abrir.';pick.focus();return;}
          if(profileDirty&&!g.confirm('Abrir outro dossiê descarta mudanças não salvas. As sugestões continuarão disponíveis para confirmação. Quer continuar?'))return;
          const u=new URL(Portal.route('ferramentas/casos')), ids=incoming.readings.map(x=>x.path);
          u.hash=new URLSearchParams({dossie:pick.value,...(multi?{leituras:ids.join(',')}:{assunto:ids[0]}),...(params.get('voltar')==='1'?{voltar:'1'}:{})}).toString();
          history.pushState(null,'',u);location.reload();
        };
     }
   }catch(e){topicStatus.textContent=e.message;}
 }
 if(params.get('voltar')==='1'){
   const restore=document.createElement('a');restore.id='case-return-query';restore.href=Portal.searchPage()+'#retomar=1';
   restore.textContent='Voltar à consulta sem levar este rascunho';
   restore.onclick=e=>{
     if(profileDirty&&!g.confirm('As alterações não salvas do roteiro não voltarão com você. Voltar à consulta?'))e.preventDefault();
   };
   topicStatus.before(restore);
 }
 if(resumeId){
   try{pending=W.get(store,K).dossiers.find(d=>d.id===resumeId)||null;}catch(e){toast(e.message);}
   if(!pending)out.textContent='Dossiê não encontrado neste navegador. Monte um novo roteiro ou importe um backup em Meu espaço.';
 }
 if(pending){
   setProfile(pending);
   previousSaved=pending;
   const originalVersion=pending.rulesVersion;
   const restored={...values(),id:pending.id};
   if(restored.objects)restored.objects=restored.objects.map(W.asset);
   pending=C.transition(pending,restored);
   renderCase(pending,save,false,originalVersion!==C.VERSION,isSaved,dropSubject,bindReading);
   if(focusAsset&&pending.objects?.some(a=>a.id===focusAsset))document.getElementById('asset-'+focusAsset)?.focus();
 }else update();
 function dropSubject(k){subjects=subjects.filter(s=>s!==k);delete readingAssets[k];profileDirty=true;syncReadingButtons();}
 function bindReading(k,id){if(id)readingAssets[k]=id;else delete readingAssets[k];profileDirty=true;}
 function save(d){
   W.update(store,K,w=>{
     const latest=w.dossiers.find(x=>x.id===d.id)||null;
     if(JSON.stringify(latest)!==JSON.stringify(previousSaved))throw Error('Este dossiê mudou em outra aba. Exporte seu rascunho antes de reabrir.');
     return {...w,dossiers:[...w.dossiers.filter(x=>x.id!==d.id),d]};
   });
   previousSaved=W.dossier(d);
   profileDirty=false;
 }
 f.onsubmit=e=>{
   e.preventDefault();
   const d={...values(),id:pending?.id||W.allocate()};
   try{if(d.objects)d.objects=d.objects.map(W.asset);}
   catch(error){$('#case-profile-alert').textContent=error.message;return;}
   $('#case-profile-alert').textContent='';
   stale.hidden=true;stale.textContent='';pending=C.transition(pending,d);
   renderCase(pending,save,true,false,isSaved,dropSubject,bindReading);
 };
}
function renderCase(d,save,fromSubmit=false,migrated=false,isSaved=()=>false,dropSubject=()=>{},bindReading=()=>{}){
 const C=CaseRules,out=$('#case-out'),{tasks,alerts,unknown}=C.plan(d);
 const dateText=x=>x?x.split('-').reverse().join('/'):'Não informada';
 const simKind={multas:'Multas, pena e reparação',prazos:'Vigência',custos:'Custos'};
 const simInput=r=>{
    const {inputs:p}=r;
    if(r.kind==='custos')return p.rows.map(x=>x.name+': '+moneyText(x.cents)+' · '+(x.kind==='official'?x.tariffVersion+(x.rate==='discount'?' (desconto declarado)':x.rate==='exemption'?' (isenção declarada)':''):'Manual')+' · '+dateText(x.date));
    if(r.kind==='prazos')return ['Marco: '+dateText(p.date)+' ('+(p.marker==='documented'?'documento informado':'exercício')+')'];
    const data=p.amount!==undefined?['Valor informado: R$ '+p.amount]:[];
    if(p.days!==undefined)data.push('Dias-multa: '+p.days);
    if(p.scenario)data.push('Hipótese: '+(p.scenario==='basic'?'art. 12, caput':'art. 12, § 1º'));
    return data;
 };
 const moneyText=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).formatToParts(BigInt(c)/100n).map(p=>p.type==='fraction'?String(BigInt(c)%100n).padStart(2,'0'):p.value).join('');
 const opening=r=>{
    const u=new URL(Portal.route('ferramentas/'+r.kind));u.hash=new URLSearchParams({dossie:d.id,simulacao:r.id,...(r.asset?{ativo:r.asset.id}:{})}).toString();
    return u.href;
 };
 const labels={brand:['Marca','marcas/registro','pedido e acompanhamento de marca','custos,prazos'],
  patent:['Patente','patentes/procedimento','depósito e anuidade de patente','custos,prazos'],
  design:['Desenho industrial','marcas/desenho','desenho industrial registro e manutenção','custos,prazos'],
  software:['Programa de computador','software/registro','registro e titularidade de software','custos,prazos'],
  work:['Obra','direitos-autorais/vigencia','direitos autorais prazo de proteção','prazos'],
  media:['Mídia de terceiros','direitos-autorais/catalogo','licenças cópias e incorporações',''],
  data:['Dados pessoais','lgpd/seguranca','dados pessoais segurança e incidentes','multas']};
 const launch=(tool,id)=>{const u=new URL(Portal.route('ferramentas/'+tool));u.hash=new URLSearchParams({dossie:d.id,ativo:id}).toString();return u.href;};
 const launchLinks=a=>labels[a.track][3].split(',').filter(Boolean).map(k=>`<a data-asset-handoff="${a.id}"${isSaved(a)?'':' hidden'} href="${esc(launch(k,a.id))}">${{custos:'Preparar orçamento',prazos:'Estudar vigência',multas:'Estudar teto da LGPD'}[k]}</a>`).join(' ');
 const dateContext=x=>x.origin?W.timelineOrigins[x.origin]:'Data anotada na versão anterior, sem tipo.';
 const guideLabels={'exame-patente':'Conferir pedido de exame','anuidades-patente':'Conferir anuidades','renovacao-marca':'Conferir prorrogação de marca','manutencao-desenho':'Conferir manutenção ou exame de desenho'};
 const procedureLinks=a=>C.procedureGuides(d,a).map(k=>{
   const u=new URL(launch('prazos',a.id)),p=new URLSearchParams(u.hash.slice(1));
   p.set('orientacao',k);u.hash=p.toString();
   return '<a data-procedure-guide="'+k+'"'+(isSaved(a)?'':' hidden')+' href="'+esc(u.href)+'">'+guideLabels[k]+'</a>';
 }).join(' ');
 const tariffChanged=r=>r.kind==='custos'&&r.inputs.rows.some(x=>x.kind==='official'&&x.tariffVersion!==K.tariffs?.version);
 const phaseOrder=d.stage==='Possível violação'?['Defender',...C.phases.filter(p=>p!=='Defender')]:C.phases;
 const legacy=C.smallLegacy, oldOther=d.completed.filter(n=>!Object.values(legacy).includes(n));
 const source=r=>{
   const s=K.sources[r.source],resolved=window.LegalRefs?.resolve(K,r);
   return {source:r.source,article:r.article,url:resolved?.url||s?.url||'',articleURL:resolved?.articleURL||'',label:resolved?.label||((s?.title||r.source)+(r.article?' · art. '+r.article:''))};
 };
 const snapshot=()=>tasks.map(t=>({...t,status:d.taskProgress.includes(t.id)?'checked':'pending',refs:t.refs.map(source)}));
 const links=t=>`<p>${sectionLink(t.topic)}${t.tool?` · <a href="${esc(Portal.route('ferramentas/'+t.tool))}">${esc({acervo:'Montar inventário do acervo','mapa-dados':'Organizar o mapa de dados',custos:'Consultar custos',prazos:'Consultar vigência e prazos',comparar:'Comparar proteções',violacao:'Identificar o procedimento'}[t.tool])}</a>`:''}</p>${refs(t.refs)}`;
 function card(t){
   const num=Object.hasOwn(legacy,t.id)?` data-step="${legacy[t.id]}"`:'';
   return `<article class="panel case-task" id="task-${t.id}"><p class="kicker">${esc(C.priorities[t.priority])}</p><label class="check"><input type="checkbox" data-task="${t.id}"${num}${d.taskProgress.includes(t.id)?' checked':''}><strong>${esc(t.title)}</strong></label>
   ${t.objectLabel?`<p class="muted">Ativo: ${esc(t.objectLabel)}</p>`:''}
   ${t.eventType?`<p>${esc(W.timelineTypes[t.eventType])} · ${esc(dateText(t.eventDate))} · ${esc(dateContext({origin:t.eventOrigin}))}</p>`:''}<p>${esc(t.why)}</p><p>${esc(t.action)}</p><dl class="data-fields"><dt>O que conferir</dt><dd>${esc(t.documents)}</dd>${t.agency?`<dt>Onde</dt><dd>${esc(t.agency)}</dd>`:''}${t.deadline?`<dt>Prazo</dt><dd>${esc(t.deadline)}</dd>`:''}${t.dependsOn.length?`<dt>Antes</dt><dd>${t.dependsOn.map(k=>`<a href="#task-${k}">${esc(C.title(k)||k)}</a>`).join(' · ')}</dd>`:''}</dl>${links(t)}</article>`;
 }
 out.innerHTML=`<div class="out case-plan"><p class="eyebrow">Roteiro orientativo</p><h2 id="case-result-heading" tabindex="-1">${esc(d.name||'Meu projeto')}</h2>
 <p>${esc(d.kind)} · ${esc(d.access)} · ${esc(d.economic)} · ${esc(d.stage)} · ${esc(C.areas[d.area])}</p>
 ${migrated?notice('Este dossiê foi montado com outra versão de regras. Revise o perfil e o novo roteiro antes de salvar. As marcações antigas não foram apagadas.'):''}
 ${alerts.map(s=>notice(esc(s))).join('')}
 ${unknown.length?`<details><summary>${unknown.length} resposta(s) “Não sei” para conferir</summary><ul>${unknown.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>`:''}
 ${d.objects?.length?`<section aria-labelledby="case-object-heading"><h3 id="case-object-heading">Ativos e processos registrados</h3>
 <p>Confira os documentos antes de usar as datas em prazos. O dossiê não valida o registro.</p>
 <ul>${d.objects.map(x=>`<li id="asset-${x.id}" tabindex="-1"><h4>${esc(x.label)} · ${esc(labels[x.track][0])}</h4>
 <dl class="data-fields"><dt>Etapa</dt><dd>${esc(C.records[x.record])}</dd>
 <dt>Ato</dt><dd>${esc(C.events[x.event])}</dd><dt>Titularidade</dt><dd>${esc(W.caseOwnership[x.owner])}</dd>
 <dt>Permissão</dt><dd>${esc(W.casePermission[x.permission])}</dd>
 <dt>Documento ou ato</dt><dd>${esc(x.document||'A conferir')}</dd><dt>Data anotada</dt><dd>${esc(dateText(x.date))}${x.date?' (anotação livre)':''}</dd>
 ${x.hypothesis?`<dt>Hipótese a verificar</dt><dd>${esc(x.hypothesis)}</dd>`:''}</dl>
 ${x.events?.length?`<ul>${x.events.map(e=>`<li>${esc(W.timelineTypes[e.type])} · ${esc(dateText(e.date))} · ${esc(dateContext(e))}${e.proof?' · '+esc(e.proof):''}</li>`).join('')}</ul>`:''}
 <p>${sectionLink(labels[x.track][1])} · <a href="${esc(Portal.query(labels[x.track][2]))}">Pesquisar este assunto</a></p>
 <div class="toolbar">${procedureLinks(x)}</div>
 ${labels[x.track][3]?`<div class="toolbar">${launchLinks(x)}<span data-asset-save-note="${x.id}"${isSaved(x)?' hidden':''}>Salve o dossiê para calcular neste ativo.</span></div>`:''}</li>`).join('')}</ul></section>`:''}
 ${d.subjects?.length?`<section aria-labelledby="case-subjects"><h3 id="case-subjects" tabindex="-1">Leituras deste roteiro</h3>
 <p>Vincule ao ativo que você quer estudar. A leitura não é prova nem altera as características do projeto. Salve para manter a escolha.</p><ul class="draft-readings">
 ${d.subjects.map((id,i)=>{
   const [chapter,section]=id.split('/'),page=K.pages.find(p=>p.id===chapter),item=page?.sections?.find(s=>s.id===section);
   return `<li>${sectionLink(id)}<p>${esc(readingReasons[id]||'Revise as condições de aplicação e as referências desta leitura.')}</p>${refs((item?.refs||[]).slice(0,2))}
   ${d.objects?.length?`<label for="related-asset-${i}">Ativo ligado a esta leitura</label><select id="related-asset-${i}" data-reading-asset="${esc(id)}"><option value="">Sem vínculo</option>${
     d.objects.map(a=>`<option value="${esc(a.id)}"${d.readingAssets?.[id]===a.id?' selected':''}>${esc(a.label)}</option>`).join('')}</select>`:''}
   <button type="button" data-remove-subject="${esc(id)}">Retirar do rascunho</button></li>`;
 }).join('')}</ul></section>`:''}
 <section aria-labelledby="case-simulations"><h3 id="case-simulations" tabindex="-1">Simulações anexadas</h3>
 ${d.simulations?.length?`<p>Os valores são registros de estudo. Cálculos, tarifas e datas podem mudar; cada anexo conserva as entradas da época.</p>
 ${d.simulations.map(r=>`<article class="panel case-task"><h4>${esc(r.label)}</h4>
 ${r.asset?`<p>Ativo na ocasião: ${esc(r.asset.label)}.</p>`:''}
 ${tariffChanged(r)?'<p class="notice">Recorte de tarifas diferente do atual. O valor histórico foi mantido.</p>':''}
 <p>${esc(simKind[r.kind])} · ${esc(dateText(r.created))} · <strong>${esc(r.result)}</strong></p>
 ${r.supersedes?`<p>Revisão de ${d.simulations.some(x=>x.id===r.supersedes)?'outra simulação deste dossiê':'uma simulação removida do dossiê'}.</p>`:''}
 <p>${esc(r.formula)}</p><p>${esc(r.caution)}</p>
 <details data-sim-details><summary>Entradas e fontes</summary><p>Versão ${esc(r.version)} · ${esc(r.authority)}</p>
 ${simInput(r).length?`<ul>${simInput(r).map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}
 <ul>${r.references.map(f=>`<li><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.label)}</a></li>`).join('')}</ul></details>
 <div class="toolbar"><a data-reopen-simulation href="${esc(opening(r))}">Reabrir e recalcular</a>
 <button type="button" data-remove-simulation="${esc(r.id)}" aria-label="Retirar simulação: ${esc(r.label)}">Retirar do rascunho</button></div></article>`).join('')}`
 :`<p>Nenhuma simulação neste roteiro. Salve o dossiê e anexe um resultado em <a href="${esc(Portal.route('ferramentas/custos'))}">Custos</a>, <a href="${esc(Portal.route('ferramentas/prazos'))}">Prazos</a> ou <a href="${esc(Portal.route('ferramentas/multas'))}">Multas</a>.</p>`}
 ${(d.simulations?.length??0)>1?`<details><summary>Comparar cenários guardados</summary><p>Compare duas memórias da mesma ferramenta e hipótese. Os resultados não são valores devidos.</p>
 <div class="fieldgrid">${['a','b'].map((k,i)=>`<div><label for="sim-compare-${k}">Cenário ${i+1}</label><select id="sim-compare-${k}"><option value="">Escolha</option>${d.simulations.map((r,n)=>`<option value="${n}">${n+1}. ${esc(r.label)}${r.asset?' · '+esc(r.asset.label):''}</option>`).join('')}</select></div>`).join('')}</div>
 <p id="sim-comparison" role="status"></p></details>`:''}
 </section>
 <h3>Jornada do projeto</h3><p id="case-progress" role="status"></p>
 <details><summary>O que conferir a seguir</summary><p>Veja tarefas abertas cujas etapas anteriores foram marcadas. A ordem ajuda a organizar o estudo; ela não substitui as datas de atos ou dos documentos oficiais.</p><ul id="case-next"></ul></details>
 ${phaseOrder.map(p=>{
   const selected=tasks.filter(t=>t.phase===p);
   return selected.length?`<section class="case-phase"><h4>${esc(p)}</h4><div class="steps">${selected.map(card).join('')}</div></section>`:'';
 }).join('')}
 ${d.obsoleteTasks.length||oldOther.length?`<details><summary>Histórico de tarefas anteriores</summary>
 ${d.obsoleteTasks.length?`<ul>${d.obsoleteTasks.map(k=>`<li>${esc(C.title(k)||k)}: fora do perfil atual${d.obsoleteCompleted.includes(k)?' (marcada antes)':''}.</li>`).join('')}</ul>`:''}
 ${oldOther.length?`<p>Etapas genéricas de versão anterior preservadas: ${esc(oldOther.map(n=>['Identificação','Pesquisa prévia','Preparação','Registro','Publicação','Acompanhamento','Manutenção','Defesa'][n]).join(', '))}. Revise as tarefas atuais separadamente.</p>`:''}</details>`:''}
 <div class="toolbar"><button type="button" id="save-case">Salvar no dispositivo</button><button type="button" id="export-case">Exportar JSON</button><button type="button" id="md-case">Exportar Markdown</button><button type="button" data-print>Imprimir / PDF</button></div>
 <p id="case-save-alert" role="alert"></p>
 <p class="muted">Os arquivos exportados incluem o perfil e a descrição em texto legível. Reimporte o JSON em Meu espaço. Regras educacionais, versão ${C.VERSION}; sem parecer, protocolo ou confirmação de conformidade.</p></div>`;
 const badges=()=>{
    $('#case-progress').textContent=d.taskProgress.length+' de '+tasks.length+' tarefas marcadas.';
    const checked=new Set(d.taskProgress), priority={required:0,check:1,recommended:2,optional:3}, next=$('#case-next');
    const ready=tasks.filter(t=>!checked.has(t.id)&&t.dependsOn.every(k=>checked.has(k))).sort((a,b)=>priority[a.priority]-priority[b.priority]).slice(0,4);
    next.replaceChildren();
    if(!ready.length){const li=document.createElement('li');li.textContent='Nenhuma tarefa disponível neste recorte.';next.append(li);}
    for(const t of ready){const li=document.createElement('li'),a=document.createElement('a');a.href='#task-'+t.id;a.textContent=(t.objectLabel?t.objectLabel+': ':'')+t.title;li.append(a);next.append(li);}
 };
 badges();
 for(const el of out.querySelectorAll('[data-task]'))el.onchange=()=>{
   d.taskProgress=[...out.querySelectorAll('[data-task]:checked')].map(b=>b.dataset.task);
   d.completed=[...oldOther,...d.taskProgress.filter(k=>Object.hasOwn(legacy,k)).map(k=>legacy[k])].sort((a,b)=>a-b);badges();
 };
 for(const b of out.querySelectorAll('[data-remove-simulation]'))b.onclick=()=>{
   if(!confirm('Retirar esta simulação do rascunho? Para confirmar a mudança no dispositivo, salve o dossiê.'))return;
   d.simulations=d.simulations.filter(x=>x.id!==b.dataset.removeSimulation);
   renderCase(d,save,false,false,isSaved,dropSubject,bindReading);
   $('#case-save-alert').textContent='Simulação retirada deste rascunho. Salve o dossiê para confirmar.';
   $('#case-simulations').focus();
 };
 for(const b of out.querySelectorAll('[data-remove-subject]'))b.onclick=()=>{
    const id=b.dataset.removeSubject;
    d.subjects=d.subjects.filter(s=>s!==id);dropSubject(id);
    if(d.readingAssets){delete d.readingAssets[id];if(!Object.keys(d.readingAssets).length)delete d.readingAssets;}
    renderCase(d,save,false,false,isSaved,dropSubject,bindReading);
    ($('#case-subjects')||$('#case-result-heading')).focus();
 };
 for(const choice of out.querySelectorAll('[data-reading-asset]'))choice.onchange=()=>{
   const id=choice.dataset.readingAsset, assetId=choice.value;
   if(assetId){d.readingAssets={...d.readingAssets,[id]:assetId};}
   else if(d.readingAssets){delete d.readingAssets[id];if(!Object.keys(d.readingAssets).length)delete d.readingAssets;}
   bindReading(id,assetId);
   $('#case-save-alert').textContent='Vínculo atualizado no rascunho. Salve para manter.';
 };
 const picks=['a','b'].map(x=>$('#sim-compare-'+x));
 if(picks[0])for(const pick of picks)pick.onchange=()=>{
    const [a,b]=picks.map(s=>s.value!==''?d.simulations[Number(s.value)]:null),outc=$('#sim-comparison');
    if(!a||!b){outc.textContent='Escolha os dois cenários.';return;}
    if(a===b||a.kind!==b.kind||a.inputs.mode!==b.inputs.mode){outc.textContent='Escolha dois cenários distintos da mesma ferramenta e hipótese.';return;}
    const recortes=r=>[...new Set(r.inputs.rows?.flatMap(x=>x.kind==='official'?[x.tariffVersion]:[])??[])].sort().join(', ');
    const versionDifference=a.version!==b.version||recortes(a)!==recortes(b);
    const sum=r=>r.inputs.rows.reduce((n,x)=>n+BigInt(x.cents),0n);
    const parts=['Cenário 1: '+a.result+'. Cenário 2: '+b.result+'.',
      versionDifference?'As versões das regras ou das tarifas são diferentes. Consulte as entradas e fontes.':'Versões coincidentes. Confira se as hipóteses e os documentos também coincidem.'];
    if(a.asset?.id!==b.asset?.id)parts.push('Os ativos associados não são os mesmos. Compare o escopo de cada cenário.');
    if(a.kind==='custos'){
      const delta=sum(b)-sum(a);
      parts.push('Diferença entre os orçamentos: '+(delta<0n?'−':'+')+moneyText(delta<0n?-delta:delta)+'.');
    }
    outc.textContent=parts.join(' ');
 };
 $('#save-case').onclick=()=>{try{
   save(d);toast('Dossiê salvo neste navegador.');$('#case-save-alert').textContent='';
   for(const l of out.querySelectorAll('[data-asset-handoff],[data-procedure-guide]'))l.hidden=false;
   for(const m of out.querySelectorAll('[data-asset-save-note]'))m.hidden=true;
 }catch(e){$('#case-save-alert').textContent=e.message;}};
 $('#export-case').onclick=async()=>{
   try{download('dossie.json',await W.seal({format:'lei-direta-dossie',schemaVersion:W.needsV4(d)?4:d.objects?.length||d.simulations?.length?3:2,...d,taskSnapshot:snapshot(),openQuestions:unknown,alerts}),'application/json');}
   catch(e){$('#case-save-alert').textContent=e.message;}
 };
 const md=s=>String(s||'').replace(/[\r\n]+/g,' ').replace(/[\\`*_{\[\]()#+!|~\-]/g,'\\$&').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 $('#md-case').onclick=()=>{
   const sections=phaseOrder.flatMap(p=>{
     const group=snapshot().filter(x=>x.phase===p);
     return group.length?['## '+p,...group.map(t=>`- [${t.status==='checked'?'x':' '}] ${t.title} (${t.id}) | ${C.priorities[t.priority]}\n  - Motivo: ${t.why}\n  - Ação: ${t.action}\n  - O que conferir: ${t.documents}${t.agency?'\n  - Órgão: '+t.agency:''}${t.deadline?'\n  - Prazo: '+t.deadline:''}\n  - Fontes: ${t.refs.map(r=>r.label+': '+r.url+(r.articleURL?' (histórico: '+r.articleURL+')':'')).join('; ')}`)]:[];
   });
   const profile=Object.entries(d.answers).map(([k,v])=>'- '+C.questions.find(q=>q[0]===k)?.[1]+' '+({yes:'Sim',no:'Não',unknown:'Não sei'}[v]));
   const projectObjects=(d.objects??[]).flatMap(v=>['- '+md(v.label)+': '+md(C.records[v.record])+'; '+md(v.document||'documento a conferir')+'; '+dateText(v.date),
    ...(v.hypothesis?['  - Hipótese: '+md(v.hypothesis)]:[]),
    ...(v.events??[]).map(e=>'  - '+md(W.timelineTypes[e.type])+' · '+dateText(e.date)+' · '+md(dateContext(e))+(e.proof?' · '+md(e.proof):''))]);
   const projectSims=(d.simulations??[]).flatMap(r=>[`### ${md(r.label)}`,`- Resultado: ${md(r.result)} · ${dateText(r.created)} · Versão ${md(r.version)}`,
     ...(r.asset?['- Ativo na ocasião: '+md(r.asset.label)]:[]),`- Cálculo: ${md(r.formula)}`,`- Limites: ${md(r.caution)}`,...simInput(r).map(v=>'- '+md(v)),
     ...r.references.map(f=>'- '+md(f.label)+': '+f.url)]);
   const readings=(d.subjects||[]).map(id=>{
     const [chapter,section]=id.split('/'),item=K.pages.find(p=>p.id===chapter)?.sections?.find(s=>s.id===section);
     const active=d.objects?.find(a=>a.id===d.readingAssets?.[id]);
     const sources=(item?.refs||[]).slice(0,2).map(source);
     return '- '+md(item?.title||id)+(active?' · Ativo: '+md(active.label):'')+sources.map(s=>'\n  - Fonte: '+md(s.label)+': '+s.url).join('');
   });
   download('dossie.md',[`# ${md(d.name)||'Meu projeto'}`,`${d.kind} · ${d.access} · ${d.economic} · ${d.stage} · ${C.areas[d.area]}`,`Versão de regras: ${C.VERSION}. Material educativo.`,md(d.desc),'## Hipóteses informadas',...profile,'## Pontos a conferir',...alerts,...unknown,...(readings.length?['## Leituras',...readings]:[]),...(projectObjects.length?['## Ativos e processos',...projectObjects]:[]),...(projectSims.length?['## Simulações anexadas',...projectSims]:[]),...sections,'## Tarefas fora do perfil',...d.obsoleteTasks.map(k=>'- '+k+(d.obsoleteCompleted.includes(k)?' (marcada antes)':''))].join('\n\n'),'text/markdown');
 };
 if(fromSubmit){$('#case-result-heading').focus({preventScroll:true});out.scrollIntoView({block:'start'});}
}
 caseTool();
}
g.CaseFlow=Object.freeze({mount,topicSeeds,MAX_INCOMING_READINGS});
if(!g.document)return;
document.addEventListener('DOMContentLoaded',()=>{
 if(document.body.dataset.kind!=='tool'||document.body.dataset.item!=='casos')return;
 const main=document.getElementById('tool-content'),K=g.KNOWLEDGE,W=g.RightsWorkspace,{esc,store,toast}=g.PortalActions;
 const external=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;
 const refs=rs=>'<div class="refs">'+rs.map(r=>{
   const d=g.LegalRefs.resolve(K,r);
   if(!d)return '';
   const history=d.articleURL?' '+external(d.articleURL,'Ir ao artigo no texto com histórico'):'';
   const copy=d.reader?` <a href="${esc(Portal.href(d.reader))}">Ponto de leitura ou cópia</a>`:'';
   const caution=d.warning?` <small class="ref-note">${esc(d.warning)}</small>`:'';
   return `<span>${external(d.url,d.label)}${history}${copy}${caution}</span>`;
 }).join('')+'</div>';
 const sectionLink=x=>{
   const [p,s]=x.split('/'),section=K.pages.find(z=>z.id===p)?.sections.find(z=>z.id===s);
   return section?`<a href="${esc(Portal.route('biblioteca/'+x))}">${esc(section.title)}</a>`:'';
 };
 const notice=t=>`<div class="notice">${t}</div>`;
 const download=(name,text,type)=>{
   const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
   a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 };
 mount(main,{K,W,store,esc,toast,notice,refs,sectionLink,download});
});
})(globalThis);
