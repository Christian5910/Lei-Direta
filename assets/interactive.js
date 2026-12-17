(function(){
'use strict';
const K=window.KNOWLEDGE,L=window.LAWS,main=document.querySelector('#tool-content'),$=(q,r=document)=>r.querySelector(q);
const {store,esc,toast}=window.PortalActions,W=RightsWorkspace;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function external(u,t){return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;}
function ref(r,local=true){
 const d=globalThis.LegalRefs.resolve(K,r);if(!d)return '';
 const history=d.articleURL?' '+external(d.articleURL,'Ir ao artigo no texto com histórico'):'';
 const reader=local&&d.reader?` <a href="${esc(Portal.href(d.reader))}">Ponto de leitura ou cópia</a>`:'';
 return `<span>${external(d.url,d.label)}${history}${reader}${d.warning?` <small class="ref-note">${esc(d.warning)}</small>`:''}</span>`;
}
const refs=rs=>`<div class="refs">${rs.map(r=>ref(r)).join('')}</div>`;
const lawRef=(source,article='')=>refs([{source,article}]);
const notice=t=>`<div class="notice">${t}</div>`;
const toolHead=()=>'';
function sectionLink(x){let [p,s]=x.split('/'),page=K.pages.find(p2=>p2.id===p),sec=page?.sections.find(s2=>s2.id===s);return sec?`<a href="${esc(Portal.route('biblioteca/'+x))}">${esc(sec.title)}</a>`:''}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
// Compute in integer cents; the largest allowed result cannot be represented exactly as a Number.
const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=cents=>brl.formatToParts(cents/100n).map(p=>p.type==='fraction'?String(cents%100n).padStart(2,'0'):p.value).join('');
const monetaryHelp='Digite o valor em reais, com até duas casas decimais e sem pontos de milhar. Exemplo: 1250,50.';
function centsFrom(raw,max,min=0n){
 const value=raw.trim();
 if(!value)return {error:'Informe o valor.'};
 if(!/^\d{1,13}(?:[,.]\d{1,2})?$/.test(value))return {error:'Use um valor sem pontos de milhar e com até duas casas decimais, como 1250,50.'};
 const [whole,fraction='']=value.split(/[,.]/);
 const cents=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
 return cents<min||cents>max?{error:`Informe um valor entre ${money(min)} e ${money(max)}.`}:{cents};
}
function inlineError(input,errorEl,message){
 if(message)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
 if(errorEl.textContent!==message)errorEl.textContent=message;
}
const Rules=globalThis.RightsSimulationRules;
const today=()=>{
 const n=new Date();
 return `${String(n.getFullYear()).padStart(4,'0')}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
};
function attachSimulation(kind,initial){
 const markup=`<section class="card" aria-labelledby="sim-attach-title"><h2 id="sim-attach-title">Anexar ao dossiê</h2>
 <p>Revise as entradas e confirme. A memória fica neste navegador e entra no backup. Use dados fictícios ou que você possa armazenar neste aparelho.</p>
 <p id="sim-previous" hidden></p>
 <div id="sim-suggestion" hidden></div>
 <label for="sim-case">Dossiê de destino</label><select id="sim-case"><option value="">Escolha o dossiê</option></select>
 <div id="sim-object-group" hidden><label for="sim-object">Ativo de destino (opcional)</label><select id="sim-object"><option value="">Sem ativo específico</option></select></div>
 <p><a href="${esc(Portal.route('espaco'))}">Abrir Meu espaço</a> ou <a href="${esc(Portal.route('ferramentas/casos'))}">criar um dossiê</a>.</p>
 <div class="toolbar"><button class="primary" id="sim-attach" type="button">Anexar esta simulação</button>
 <a id="sim-return" hidden>Voltar sem anexar</a><a id="sim-open-saved" hidden>Abrir dossiê salvo</a></div>
 <p role="alert" id="sim-error"></p><p role="status" id="sim-status"></p></section>`;
 main.insertAdjacentHTML('beforeend',markup);
 const select=$('#sim-case'),oSelect=$('#sim-object'),group=$('#sim-object-group'),button=$('#sim-attach'),previous=$('#sim-previous');
 const status=$('#sim-status'),error=$('#sim-error'),saved=$('#sim-open-saved'),back=$('#sim-return'),suggestion=$('#sim-suggestion');
 let current=null, opening=null, lookupNote='';
 const dossierLink=(id,asset)=>{const u=new URL(Portal.route('ferramentas/casos'));u.hash=new URLSearchParams({dossie:id,...(asset?{ativo:asset}:{})}).toString();return u.href;};
 let dossiers=[];
 const blank=(select,label)=>{const o=document.createElement('option');o.value='';o.textContent=label;select.replaceChildren(o);};
 const opts=(select,items,label)=>{
   for(const d of items){const o=document.createElement('option');o.value=d.id;o.textContent=label(d);select.append(o);}
 };
 const assetOpts=()=>{
   blank(oSelect,'Sem ativo específico');
   const assets=dossiers.find(d=>d.id===select.value)?.objects??[];
   opts(oSelect,assets,a=>a.label);group.hidden=!assets.length;
 };
 select.onchange=assetOpts;
 try{
   const pointers=new URLSearchParams(location.hash.slice(1));
   opening=W.simContext(store,K,kind,location.hash);
   ({dossiers}=W.get(store,K));
   opts(select,dossiers,d=>d.name||'Meu projeto');
   if(!dossiers.length)status.textContent='Nenhum dossiê salvo neste navegador.';
   if(opening){
     previous.hidden=false;back.hidden=false;
     back.href=dossierLink(opening.caseId,opening.object?.id);
     if(opening.record){
       const r=opening.record, oldRates=r.kind==='custos'&&r.inputs.rows.some(row=>row.kind==='official'&&row.tariffVersion!==K.tariffs?.version);
       const otherRule=kind!=='custos'&&Rules?.VERSION&&r.version!==Rules.VERSION;
       previous.textContent='Simulação guardada em '+r.created+' · '+r.result+' · '+r.version+'. A memória anterior não será alterada.'+
         (oldRates||otherRule?' A regra ou a tabela atual tem outra versão. Revise a hipótese antes de anexar um novo cenário.':'')+
         (opening.requestedObject&&!opening.object?' O ativo anterior não está mais no dossiê.':'');
     }else{
       previous.textContent=opening.object?'Ativo selecionado: '+opening.object.label+'. Revise as entradas. Nada será registrado sem confirmação.':'O ativo solicitado não está neste dossiê. Escolha o que deseja fazer.';
       if(opening.object){select.value=opening.caseId;assetOpts();oSelect.value=opening.object.id;}
     }
     if(opening.record?.asset&&opening.object){select.value=opening.caseId;assetOpts();oSelect.value=opening.object.id;}
   }else if(pointers.has('simulacao')||pointers.has('ativo'))lookupNote='A simulação ou o ativo não está disponível neste navegador. O formulário abre sem os dados do dossiê.';
 }catch(e){lookupNote=e.message;}
 if(lookupNote){previous.hidden=false;previous.textContent=lookupNote;}
 if(typeof initial==='function')initial(opening?.record,opening,suggestion);
 button.onclick=()=>{
   error.textContent='';saved.hidden=true;
   if(!select.value){error.textContent='Escolha um dossiê salvo para anexar.';select.focus({preventScroll:true});return;}
   if(!current){error.textContent='Não há resultado válido para anexar. Confira os dados na ferramenta.';return;}
   try{
    const {fields,inputs,result}=current;
    const references=[...new Map(fields.refs.map(r=>[r.source+'/'+r.article,r])).values()].map(r=>{
      const d=LegalRefs.resolve(K,r);
      if(!d)return null;
      return {source:r.source,article:r.article,url:d.url,label:d.label};
    }).filter(Boolean);
    const target=select.value;
    const picked=dossiers.find(d=>d.id===target)?.objects?.find(x=>x.id===oSelect.value);
    if(oSelect.value&&!picked)throw Error('O ativo selecionado não foi encontrado. Reabra o dossiê para conferir.');
    const asset=picked?{asset:{id:picked.id,label:picked.label,track:picked.track}}:{};
    const supersedes=opening?.record&&opening.caseId===target?{supersedes:opening.record.id}:{};
    W.associate(store,K,target,{id:W.allocate(),kind,label:fields.title,version:fields.version,created:today(),
       formula:fields.formula,caution:fields.caution,authority:fields.authority,result,inputs,references,...supersedes,...asset},picked);
    status.textContent=Object.hasOwn(supersedes,'supersedes')?'Simulação anexada. O registro anterior continua no histórico.':'Simulação anexada ao dossiê.';
    saved.href=dossierLink(target,picked?.id);saved.hidden=false;back.hidden=true;select.value='';assetOpts();
   }catch(e){error.textContent=e.message;}
 };
 return newResult=>{current=newResult;error.textContent='';};
}
function fines(){
 main.innerHTML=toolHead('multas')+`<div class="card"><label for="fine-type">Hipótese de cálculo ou consulta</label><select id="fine-type">
  <option value="lgpd">LGPD: teto de multa simples</option><option value="copyright">Direitos autorais: art. 103, parágrafo único</option>
  <option value="software">Software: faixa de pena (art. 12)</option><option value="penal">Direito autoral: faixa de pena (art. 184, caput)</option>
  <option value="days">Multa penal: multiplicação de dias-multa</option><option value="lucros">Propriedade industrial: critérios de lucros cessantes</option>
 </select><p class="muted">Os campos numéricos começam com valores de exemplo.</p><div class="grid gap-4 lg:grid-cols-2 items-start"><div id="fine-fields" class="ld-fine-input"></div><div id="fine-out" class="ld-fine-result" role="status" aria-atomic="true"></div></div></div>`
 +notice('<strong>Como ler o resultado</strong> O cálculo da LGPD mostra o teto no cenário indicado. As faixas penais mostram os limites da hipótese selecionada, não uma sentença. A '+external(K.sources.dosi.url,'resolução da ANPD')+' trata de sanções administrativas de proteção de dados. A '+external(K.sources.tjpr_dosimetria.url,'calculadora do TJPR')+' é para cálculos penais.');
 const type=$('#fine-type'),fields=$('#fine-fields'),out=$('#fine-out'),drafts={lgpd:'1000000',copyright:'50',days:'50',dayCount:'10',software:'basic'};
 const max=100000000000000n;
 const retain=attachSimulation('multas',(prior,ctx)=>{
   if(prior){const v=prior.inputs;type.value=v.mode;if(v.amount!==undefined)drafts[v.mode]=v.amount;if(v.days!==undefined)drafts.dayCount=String(v.days);if(v.scenario)drafts.software=v.scenario;}
   else if(ctx?.object){drafts.lgpd='';drafts.copyright='';drafts.days='';drafts.dayCount='';}
 });
 const amountField=label=>`<label for="amount">${label}</label><input id="amount" type="text" inputmode="decimal" maxlength="16" autocomplete="off" required aria-describedby="amount-help amount-error">
  <p class="field-error" id="amount-error" role="status"></p><p id="amount-help" class="muted">${monetaryHelp}</p>`;
 function draw(){
  const t=type.value;
  fields.innerHTML=t==='lgpd'?`<p>Informe o faturamento da pessoa jurídica de direito privado, grupo ou conglomerado no Brasil no último exercício, sem os tributos. Não use zero para representar um valor desconhecido.</p>${amountField('Faturamento (R$)')}`
   :t==='copyright'?`<p>Use esta hipótese para edição sem autorização de obra literária, artística ou científica, quando não se conhece a tiragem. Uma cópia de imagem na internet não entra automaticamente nessa regra.</p>${amountField('Valor de um exemplar (R$)')}`
   :t==='software'?'<label for="software-type">Hipótese legal</label><select id="software-type"><option value="basic">Violação de direito de autor de software (caput)</option><option value="trade">Reprodução sem autorização para fins de comércio (§ 1º)</option></select>'
   :t==='days'?`<p>Use uma quantidade e um valor unitário já definidos no exercício. A ferramenta não verifica se o valor unitário atende à lei.</p>
    <label for="days">Dias-multa (regra geral: 10 a 360)</label><input id="days" type="number" min="10" max="360" step="1" required aria-describedby="days-error"><p class="field-error" id="days-error" role="status"></p>${amountField('Valor unitário informado (R$)')}`:'';
  const amount=$('#amount'),days=$('#days'),soft=$('#software-type');
  if(amount)amount.value=drafts[t];
  if(days)days.value=drafts.dayCount;
  if(soft)soft.value=drafts.software;
  function calc(){
   const value=amount?centsFrom(amount.value,max,t==='days'?1n:0n):{};
   const dayValid=!days||days.checkValidity()&&/^\d{1,3}$/.test(days.value);
   if(amount){drafts[t]=amount.value;inlineError(amount,$('#amount-error'),value.error||'');}
   if(days){drafts.dayCount=days.value;inlineError(days,$('#days-error'),dayValid?'':'Informe um número inteiro de 10 a 360.');}
   if(soft)drafts.software=soft.value;
   let html='';
   const evaluated=!value.error&&dayValid?Rules.fine(t,value.cents,days?.valueAsNumber,soft?.value):null;
   retain(evaluated?{fields:evaluated.fields,inputs:{mode:t,...(amount?{amount:amount.value.trim()}:{}),...(days?{days:days.valueAsNumber}:{}),...(soft?{scenario:soft.value}:{})},
     result:evaluated.value===undefined?evaluated.text:money(evaluated.value)}:null);
   if(evaluated){
    const c=value.cents;
    if(t==='lgpd'&&c===0n)html=`<h3>Este cenário exige outra base de cálculo</h3><p>Sem faturamento no último exercício, a ausência não indica multa de R$ 0,00. O art. 11, § 4º, do regulamento da ANPD prevê o uso do último faturamento apurado, atualizado, ou faixas em reais se não houver faturamento anterior.</p>${lawRef('lgpd','52')}${external(K.sources.dosi.url,'Resolução CD/ANPD nº 4/2023 · art. 11, § 4º')}`;
    else if(t==='lgpd'){
     html=`<small>Teto no cenário informado${evaluated.approx?' (aproximação em centavos)':''}</small><strong class="big">${money(evaluated.value)}</strong><p>Menor valor entre 2% × ${money(c)} e R$ 50 milhões por infração. Não é o valor da multa aplicada.</p>${lawRef('lgpd','52')}`;
    }else if(t==='copyright')html=`<small>Valor correspondente a 3.000 exemplares</small><strong class="big">${money(evaluated.value)}</strong><p>A conta usa 3.000 × ${money(c)}. Os exemplares apreendidos são tratados à parte; não estão somados ao resultado.</p>${lawRef('autor','103')}`;
    else if(t==='software')html=`<small>Faixa prevista na lei</small><strong class="big">${soft.value==='basic'?'6 meses a 2 anos':'1 a 4 anos'}</strong><p>${soft.value==='basic'?'Detenção ou multa.':'Reclusão e multa.'}</p>${lawRef('soft','12')}`;
    else if(t==='penal')html=`<small>Art. 184, caput</small><strong class="big">3 meses a 1 ano</strong><p>Detenção ou multa. A ferramenta não avalia os parágrafos do art. 184.</p>${lawRef('cp','184')}`;
    else if(t==='days')html=`<small>Produto dos valores informados</small><strong class="big">${money(evaluated.value)}</strong><p>Este produto não aplica os limites legais ao valor unitário, a correção monetária ou outros ajustes judiciais.</p>${lawRef('cp','49')}${lawRef('cp','60')}`;
    else html=`<h3>Critérios do art. 210</h3><p>Compare pelos benefícios que o prejudicado teria recebido sem a violação, pelos benefícios obtidos por quem violou o direito ou pela remuneração de uma licença. A lei usa o critério mais favorável ao prejudicado. Não há cálculo automático sem provas e análise.</p>${lawRef('pi','210')}`;
   }
   const rendered=html?`<div class="out">${html}</div>`:'';
   if(out.innerHTML!==rendered)out.innerHTML=rendered;
  }
  fields.oninput=calc;fields.onchange=calc;calc();
 }
 type.onchange=draw;
 draw();
}
const readDate=(...args)=>Rules.readDate(...args);
const showDate=(y,m,d)=>`${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${String(y).padStart(4,'0')}`;
function dates(){
 main.innerHTML=toolHead('prazos')+`<div class="card"><label for="date-type">Modalidade</label><select id="date-type">
  <option value="pat">Patente de invenção (20 anos do depósito)</option><option value="mu">Modelo de utilidade (15 anos do depósito)</option>
  <option value="marca">Marca (10 anos da concessão)</option><option value="design">Desenho industrial (10 anos do depósito)</option>
  <option value="soft">Software (50 anos, regra geral)</option><option value="autor">Obra autoral (70 anos após morte, regra geral)</option>
  <option value="foto">Obra fotográfica ou audiovisual (70 anos da divulgação, regra geral)</option>
 </select><label id="date-label" for="date-input">Data de referência</label><input id="date-input" type="date" value="2020-01-01" min="0001-01-01" required aria-describedby="date-hint date-error">
 <p id="date-hint" class="muted">A data inicial é de exemplo. Substitua pelo marco que deseja estudar.</p>
 <label for="date-marker">Origem da data</label><select id="date-marker"><option value="exercise">Hipótese para estudo</option><option value="documented">Marco informado a partir de um documento</option></select><p class="field-error" id="date-error" role="status"></p><div id="date-out" role="status" aria-atomic="true"></div></div>`;
 const type=$('#date-type'),input=$('#date-input'),out=$('#date-out'),marker=$('#date-marker');
 const retain=attachSimulation('prazos',(prior,ctx,box)=>{
   if(prior){const v=prior.inputs;type.value=v.mode;input.value=v.date;marker.value=v.marker;return;}
   const a=ctx?.object;if(!a)return;
   const initial={brand:'marca',design:'design',software:'soft'}[a.track];
   if(initial&&Object.hasOwn(Rules.dateRules,initial))type.value=initial;
   else if(['work','patent'].includes(a.track)){
      type.prepend(new Option('Escolha a modalidade para este estudo',''));
      type.value='';
   }
   input.value='';
   const applicable={brand:{grant:['marca']},design:{filing:['design']},patent:{filing:['pat','mu']},
       software:{workPublication:['soft'],workCreation:['soft']},work:{workPublication:['foto'],workDeath:['autor']}};
   const values=(a.events??[]).filter(e=>e.date&&e.origin!=='planned'&&Object.hasOwn(applicable[a.track]??{},e.type));
   box.hidden=false;
   if(!values.length){box.textContent='Nenhum marco correspondente foi identificado neste ativo. Informe o documento ou use uma hipótese de estudo.';return;}
   box.innerHTML=`<label for="sim-event">Data anotada que você deseja estudar</label><select id="sim-event"><option value="">Escolha o evento</option></select>
   <button id="sim-use-event" type="button">Usar data como hipótese</button><p id="sim-date-msg" role="status"></p>`;
   const select=$('#sim-event'),message=$('#sim-date-msg');
   const selectDate=()=>values.find(x=>x.id===select.value);
   for(const e of values){
      const o=document.createElement('option');o.value=e.id;o.textContent=W.timelineTypes[e.type]+' · '+e.date;select.append(o);
   }
   select.onchange=()=>{
      const e=selectDate();
      message.textContent=e?W.timelineOrigins[e.origin]+(e.type==='workCreation'?'. Para software, use criação apenas se não houve publicação.':''):'';
   };
   $('#sim-use-event').onclick=()=>{
     const e=selectDate();
     if(!e){message.textContent='Escolha um evento primeiro.';select.focus({preventScroll:true});return;}
     const modes=applicable[a.track][e.type];
     if(!modes.includes(type.value)){
        message.textContent='A modalidade selecionada não usa esse marco. Confira a modalidade e tente de novo.';
        type.focus({preventScroll:true});return;
     }
     input.value=e.date;input.dispatchEvent(new Event('input',{bubbles:true}));
     message.textContent='Data copiada como hipótese. Confira se a modalidade e o marco correspondem ao documento.';
   };
 });
 let previous=type.value;
 const drafts={};
 function calc(){
  const t=type.value;
  if(!Object.hasOwn(Rules.dateRules,t)){
    $('#date-label').textContent='Data de referência';retain(null);out.textContent='';
    inlineError(input,$('#date-error'),'Escolha a modalidade antes de usar a data.');
    return;
  }
  const [years,source,article,,,jan]=Rules.dateRules[t];
  if(t!==previous){
   drafts[previous]=input.value;
   input.value=drafts[t]??input.value;previous=t;marker.value='exercise';
  }
  const evaluation=Rules.date(t,input.value),{status,maxYear,label,fields}=evaluation;
  $('#date-label').textContent=label;
  input.max=`${maxYear}-12-31`;
  inlineError(input,$('#date-error'),status!=='invalid'?'':input.value?`Informe uma data válida até 31/12/${maxYear}.`:'Informe uma data de referência.');
  retain(null);
  if(status==='invalid'){out.textContent='';return;}
  if(status==='leap'){
   out.innerHTML=`<div class="out"><h3>Confira a data com o órgão</h3><p>Não há 29 de fevereiro no ano final. A ferramenta não dá uma data nesse caso. Confira o registro e a regra aplicável antes de agir.</p>${lawRef(source,article)}</div>`;
   return;
  }
  const display=showDate(...evaluation.value);
  retain({fields,inputs:{mode:t,date:input.value,marker:marker.value},result:display});
  const more=t==='marca'?`<p>Na regra geral, o pedido de renovação cabe no último ano. Nos seis meses após o termo final, o art. 133 prevê retribuição adicional. ${sectionLink('marcas/vigencia')}</p>`
   :t==='pat'||t==='mu'?`<p>Veja anuidades e possíveis regras para títulos antigos em ${sectionLink('patentes/vigencia')}.</p>`
   :t==='design'?`<p>A lei permite até três prorrogações de cinco anos. Veja ${sectionLink('marcas/desenho')}.</p>`:'';
  out.innerHTML=`<div class="out"><small>${jan?'Primeiro dia após o prazo geral':'Data de referência do término do prazo inicial'}</small><strong class="big">${display}</strong>
   <p>${jan?'Contagem a partir de 1º de janeiro do ano seguinte.':'Soma de '+years+' anos à data informada.'} A conta não confirma que o direito ainda existe. Confira prorrogações, extinção e regras especiais. Não use a data para prazos de recurso ou pagamento.</p>${lawRef(source,article)}${more}</div>`;
 }
 type.onchange=calc;input.oninput=()=>{marker.value='exercise';calc();};marker.onchange=calc;calc();
}
function costs(){
 const tariff=K.tariffs;
 const groups=[...new Set(tariff.items.map(t=>t.group||'Software'))];
 const officialLinks=[...new Set(tariff.items.map(t=>t.source||tariff.source))].flatMap(id=>Object.hasOwn(K.sources,id)?[external(K.sources[id].url,K.sources[id].title)]:[]);
 const options=groups.map(group=>`<optgroup label="${esc(group)}">${tariff.items.filter(t=>(t.group||'Software')===group).map(t=>`<option value="${esc(t.code)}">${esc(t.code+' · '+t.label)} · ${money(BigInt(t.cents))}</option>`).join('')}</optgroup>`).join('');
 main.innerHTML=toolHead('custos')+notice('Consulte o serviço e a data na tabela do órgão antes de preencher. Some apenas os atos do mesmo plano. A validade da guia de pagamento pode ser diferente do prazo do processo. '+external(K.sources.custos.url,'Consultar tabelas do INPI')+' · '+external(K.sources.inpi_descontos.url,'Conferir descontos do INPI')+' · '+external(K.sources.bn_documentos.url,'Consultar documentos e valores da Biblioteca Nacional'))+`
 <div class="card"><details><summary id="cost-table-summary">${groups.length===1?'Adicionar da tabela do INPI: serviços de software':'Adicionar da tabela do INPI'}</summary>
 <p>Recorte consultado em ${esc(showDate(...readDate(tariff.checked)))} para orçamento. Confirme o código, a modalidade e o valor antes de emitir uma GRU.</p>
 <label for="cost-tariff">Serviço da tabela</label><select id="cost-tariff"><option value="">Escolha um serviço</option>${options}</select>
 <p id="cost-conditions" class="muted" role="status"></p>
 <div hidden id="cost-discount"><label for="cost-rate">Valor a usar no estudo</label><select id="cost-rate"><option value="normal">Valor integral</option></select>
 <label id="cost-confirm-label" class="check" hidden><input type="checkbox" id="cost-discount-confirm">Conferi no INPI que esta condição se aplica ao meu caso</label></div>
 <button id="cost-catalog-add" class="primary" type="button">Adicionar valor da tabela</button><p>${officialLinks.join(' · ')}</p></details><hr>
 <form id="cost-form" novalidate>
  <p class="muted">Entrada manual. Limite: 300 serviços, de até R$ 1 bilhão cada. Para retomar uma lista, anexe a simulação a um dossiê.</p>
  <div class="fieldgrid"><div><label for="cost-name">Serviço e código</label><input id="cost-name" required maxlength="120" placeholder="Ex.: código do serviço" aria-describedby="cost-name-error"><p class="field-error" id="cost-name-error"></p></div>
  <div><label for="cost-value">Valor anotado (R$)</label><input id="cost-value" type="text" inputmode="decimal" maxlength="16" required aria-describedby="cost-value-help cost-value-error"><p class="field-error" id="cost-value-error"></p><p id="cost-value-help" class="muted">${monetaryHelp}</p></div></div>
  <label for="cost-date">Data da tabela ou consulta</label><input id="cost-date" type="date" required min="0001-01-01" max="9999-12-31" aria-describedby="cost-date-error"><p class="field-error" id="cost-date-error"></p>
  <p class="field-error" id="cost-error" role="alert"></p><button type="submit" class="primary">Adicionar</button>
 </form><p id="cost-notice" role="status" class="muted"></p>
 <fieldset id="cost-conflict" hidden><legend>Conferir atos alternativos</legend><ul id="cost-conflict-details"></ul>
 <p>Se são alternativas para a mesma classe e etapa, remova uma e guarde cenários separados. O portal não identifica a classe nem o período por você.</p>
 <label class="check"><input type="checkbox" id="cost-conflict-confirm">Conferi que estas linhas se referem a classes, marcas ou períodos distintos, sem dupla contagem.</label></fieldset>
 <div id="cost-out"></div></div>`;
 const form=$('#cost-form'),nameField=$('#cost-name'),valueField=$('#cost-value'),dateField=$('#cost-date'),rows=[];
 const select=$('#cost-tariff'),confirmed=$('#cost-discount-confirm'),rateChoice=$('#cost-rate');
 const retain=attachSimulation('custos',(prior,ctx,box)=>{
    if(prior){rows.push(...prior.inputs.rows);return;}
    const a=ctx?.object;if(!a)return;
    const names={brand:'Marcas',patent:'Patentes',design:'Desenho industrial',software:'Software'};
    const group=names[a.track];
    if(!group)return;
    box.hidden=false;
    const p=document.createElement('p');p.textContent='Para este ativo, confira o grupo '+group+' na tabela. Escolha o serviço e confirme quantidade e elegibilidade.';box.append(p);
    const b=document.createElement('button');b.type='button';b.id='sim-show-services';b.textContent='Abrir a tabela de orçamento';
    b.onclick=()=>{$('#cost-table-summary').parentElement.open=true;select.focus({preventScroll:true});};
    box.append(b);
 });
 const max=100000000000n,limit=300;
 const validate=field=>field===nameField?field.value.trim()?'':'Informe o serviço e o código.'
  :field===valueField?centsFrom(field.value,max).error||''
  :readDate(field.value)?'':'Informe uma data válida.';
 function flag(field,message){inlineError(field,$('#'+field.id+'-error'),message);}
 const alternatives=$('#cost-conflict'),alternativesConfirmed=$('#cost-conflict-confirm');
 alternativesConfirmed.onchange=()=>draw('',true);
 function draw(message='',keepConfirmation=false){
  const target=$('#cost-out'),total=Rules.sum(rows),sum=money(total);
  const conflicts=Rules.costConflicts(rows);
  if(!keepConfirmation)alternativesConfirmed.checked=false;
  alternatives.hidden=!conflicts.length;
  $('#cost-conflict-details').replaceChildren(...conflicts.map(r=>{
    const li=document.createElement('li');li.textContent=r.a+' / '+r.b+': '+r.label;return li;
  }));
  const blocked=conflicts.length&&!alternativesConfirmed.checked;
  const tableRows=rows.filter(r=>r.kind==='official'),manualRows=rows.filter(r=>r.kind==='manual');
  const versions=[...new Set(tableRows.map(r=>r.tariffVersion))];
  const inputRefs=tableRows.map(r=>({source:r.source,article:''})).filter(r=>Object.hasOwn(K.sources,r.source));
  const result=money(total)+(tableRows.length?' · tabela: '+money(Rules.sum(tableRows)):'')+(manualRows.length?' · manual: '+money(Rules.sum(manualRows)):'');
  retain(rows.length&&!blocked?{fields:{...Rules.costRule,refs:[...Rules.costRule.refs,...inputRefs],caution:Rules.costRule.caution+(versions.length?' Recorte(s) preservado(s): '+versions.join(', ')+'.':'')+(conflicts.length?' Soma autorizada no estudo após confirmação do visitante de classes, marcas ou períodos distintos para '+conflicts.map(c=>c.a+'/'+c.b).join(', ')+'. O portal não verificou essa informação.':'')},inputs:{rows:rows.map(r=>({...r}))},result}:null);
  target.innerHTML=`${rows.length?`<div class="table-wrap" tabindex="0" role="region" aria-label="Serviços e valores informados"><table><thead><tr><th scope="col">Serviço</th><th scope="col">Data</th><th scope="col">Valor</th><th scope="col">Origem</th><th scope="col">Ação</th></tr></thead>
    <tbody>${rows.map((r,i)=>`<tr><td>${esc(r.name)}</td><td><time datetime="${esc(r.date)}">${showDate(...readDate(r.date))}</time></td><td>${money(BigInt(r.cents))}</td><td>${r.kind==='official'?(Object.hasOwn(K.sources,r.source)?external(K.sources[r.source].url,r.tariffVersion+' · '+r.unit):esc(r.tariffVersion+' · '+r.unit))+(r.rate==='discount'?' · desconto informado':r.rate==='exemption'?' · isenção informada':'')+(r.effective?' · recorte desde '+showDate(...readDate(r.effective)):''):'Manual'}</td><td><button type="button" aria-label="Remover: ${esc(r.name)}" data-rm="${i}">Remover</button></td></tr>`).join('')}</tbody></table></div>`:'<p>Nenhum serviço adicionado.</p>'}
   ${blocked?'<p class="notice" id="cost-total-paused">Total não exibido: confira os atos alternativos acima.</p>':`<div class="out"><small>Total dos valores informados</small><strong class="big">${sum}</strong>${rows.length?`<p>Da tabela consultada: ${money(Rules.sum(tableRows))}. Manual: ${money(Rules.sum(manualRows))}.</p>`:''}</div>`}`;
  $('#cost-notice').textContent=blocked?'Total e anexo pausados. Confira os atos alternativos.':message?message+' Total: '+sum+'.':keepConfirmation?'Total: '+sum+'.':'';
  target.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{
   const index=Number(b.dataset.rm);rows.splice(index,1);$('#cost-error').textContent='';draw('Serviço removido.');
   (target.querySelector(`[data-rm="${Math.min(index,rows.length-1)}"]`)||nameField).focus({preventScroll:true});
  });
 }
 function refreshTariffChoice(){
   const item=tariff.items.find(t=>t.code===select.value);
   const hasDiscount=Number.isInteger(item?.discountCents);
   const hasExemption=Number.isInteger(item?.exemptionCents);
   confirmed.checked=false;$('#cost-discount').hidden=!hasDiscount&&!hasExemption;$('#cost-confirm-label').hidden=true;
   rateChoice.replaceChildren(new Option('Valor integral','normal'));
   if(hasDiscount)rateChoice.append(new Option('Valor com desconto: '+money(BigInt(item.discountCents)),'discount'));
   if(hasExemption)rateChoice.append(new Option('Isenção: '+money(BigInt(item.exemptionCents)),'exemption'));
   $('#cost-conditions').textContent=item?[item.condition,item.unit,hasDiscount||hasExemption?'Desconto e isenção dependem das condições do INPI para o serviço escolhido.':''].filter(Boolean).join(' · '):'';
 }
 rateChoice.onchange=()=>{confirmed.checked=false;$('#cost-confirm-label').hidden=rateChoice.value==='normal';};
 select.onchange=refreshTariffChoice;
 $('#cost-catalog-add').onclick=()=>{
  const item=tariff.items.find(t=>t.code===select.value);
  if(!item){$('#cost-notice').textContent='Escolha um serviço da tabela antes de adicionar.';select.focus({preventScroll:true});return;}
  if(rows.length>=limit){$('#cost-notice').textContent='A lista atingiu 300 serviços. Remova um antes de adicionar outro.';return;}
  const rate=rateChoice.value, cents=rate==='discount'?item.discountCents:rate==='exemption'?item.exemptionCents:item.cents;
  if(!Number.isInteger(cents)||(rate!=='normal'&&!confirmed.checked)){
   $('#cost-notice').textContent='Confirme a condição de desconto ou isenção para usar o valor menor. Sem confirmação, selecione o valor integral.';
   confirmed.focus({preventScroll:true});return;
  }
  rows.push({name:item.code+' · '+item.label,cents:String(cents),date:item.checked||tariff.checked,kind:'official',code:item.code,source:item.source||tariff.source,
   tariffVersion:tariff.version,unit:item.unit||'',condition:item.condition||'',effective:item.effective||tariff.effective||'',rate});
  select.value='';refreshTariffChoice();draw('Serviço da tabela adicionado.');
 };
 const fields=[nameField,valueField,dateField];
 for(const field of fields)field.addEventListener('input',()=>{if(field.hasAttribute('aria-invalid'))flag(field,validate(field));});
 form.onsubmit=e=>{
  e.preventDefault();
  const invalid=fields.filter(field=>{const message=validate(field);flag(field,message);return !!message;});
  if(invalid.length){$('#cost-error').textContent='Confira os campos indicados. Os valores digitados foram mantidos.';invalid[0].focus({preventScroll:true});return;}
  if(rows.length>=limit){$('#cost-error').textContent='A lista atingiu 300 serviços. Remova um antes de adicionar outro.';return;}
  rows.push({name:nameField.value.trim(),cents:String(centsFrom(valueField.value,max).cents),date:dateField.value,kind:'manual'});
  form.reset();$('#cost-error').textContent='';draw('Serviço adicionado.');nameField.focus({preventScroll:true});
 };
 draw();
}
function compare(){
 const rows=[['Patente de invenção','Solução técnica','20 anos do depósito','Concessão','patentes/vigencia'],['Modelo de utilidade','Melhoria funcional de objeto','15 anos do depósito','Concessão','patentes/requisitos'],['Marca','Sinal distintivo','10 anos da concessão, renováveis','Registro, observadas exceções','marcas/vigencia'],['Desenho industrial','Aparência ornamental','10 anos, prorrogável até 25','Registro','marcas/desenho'],['Software','Programa de computador','50 anos, regra geral','Facultativo','software/protecao'],['Direitos autorais','Obras intelectuais','70 anos, regra geral','Facultativo','direitos-autorais/vigencia']];
 main.innerHTML=toolHead('comparar')+`<p>Comece pelo objeto, não pelo nome que você deu ao projeto. A coluna de prazo mostra a regra geral; abra o guia para saber a data de referência, as exceções e como manter o título.</p><fieldset class="ld-compare-options"><legend>O que você quer comparar?</legend><p class="muted">Desmarque as modalidades que não precisa estudar agora.</p><div class="ld-compare-picks">${rows.map((r,i)=>`<label class="check"><input type="checkbox" data-compare-pick="${i}" checked> ${esc(r[0])}</label>`).join('')}</div><div class="toolbar"><button id="compare-all" type="button">Selecionar todas</button><p id="compare-count" role="status"></p></div></fieldset><p id="compare-empty" hidden>Selecione pelo menos uma modalidade para consultar a tabela.</p><div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de modalidades; deslize para ver todas as colunas" id="compare-table"><table aria-label="Modalidades de proteção"><thead><tr><th scope="col">Modalidade</th><th scope="col">Objeto</th><th scope="col">Prazo geral</th><th scope="col">Registro</th><th scope="col">Consultar</th></tr></thead><tbody>${rows.map((r,j)=>`<tr data-compare-row="${j}">${r.slice(0,4).map((x,i)=>i===0?`<th scope="row">${esc(x)}</th>`:`<td>${esc(x)}</td>`).join('')}<td>${sectionLink(r[4])}</td></tr>`).join('')}</tbody></table></div>`+notice('Um site pode ter um nome que identifica o serviço, código próprio e ilustrações. Compare os três itens separadamente antes de escolher um procedimento.');
 const picks=[...main.querySelectorAll('[data-compare-pick]')];
 const draw=()=>{let count=0;for(const p of picks){const row=main.querySelector('[data-compare-row="'+p.dataset.comparePick+'"]');row.hidden=!p.checked;if(p.checked)count++;}$('#compare-table').hidden=!count;$('#compare-empty').hidden=!!count;$('#compare-count').textContent=count+' de '+rows.length+' modalidades selecionadas.';};
 picks.forEach(p=>p.addEventListener('change',draw));$('#compare-all').onclick=()=>{picks.forEach(p=>p.checked=true);draw();};draw();
}
function violation(){let opts=[['Código copiado','software/violacao','software/titularidade'],['Obra ou imagem reproduzida','direitos-autorais/violacao','direitos-autorais/uso'],['Marca utilizada por terceiros','marcas/nulidade','marcas/marca'],['Possível violação de patente','patentes/licenca','patentes/vigencia'],['Dados pessoais usados indevidamente','lgpd/direitos','lgpd/sancoes']];main.innerHTML=toolHead('violacao')+`<div class="card"><label for="incident">O que aconteceu?</label><select id="incident">${opts.map((o,i)=>`<option value="${i}">${o[0]}</option>`).join('')}</select><div id="incident-out" role="region" aria-label="Orientação para a opção selecionada"></div><p id="incident-status" class="muted" role="status"></p></div>`;function draw(){let o=opts[Number($('#incident').value)];$('#incident-status').textContent='Orientação exibida para: '+o[0]+'.';if(o[1]==='lgpd/direitos'){
$('#incident-out').innerHTML=`<div class="out"><h3>Quando a questão envolve seus dados</h3><ol><li>Identifique o controlador e use o canal de privacidade para exercer o direito.</li><li>Guarde protocolo e resposta. Não inclua documentos que não sejam necessários.</li><li>Se o pedido não for atendido, verifique se cabe petição de titular. Para informar uma possível infração, consulte o caminho de denúncia.</li></ol><p>${sectionLink('lgpd/direitos')} · ${sectionLink('lgpd/peticao')}</p>${lawRef('anpd_peticao')}</div>`;return;}
const pathways={
  'software/violacao':'Compare a versão entregue, o código próprio e as bibliotecas em comum. Se a dúvida é uso sem licença, procure também o contrato ou o texto da licença.',
  'direitos-autorais/violacao':'Identifique se houve cópia de uma edição, trecho, tradução ou imagem. Se houve citação ou licença, confira se as condições foram respeitadas.',
  'marcas/nulidade':'Separe dois fatos: alguém está usando o sinal ou existe um registro que você quer questionar? O caminho muda se o pedido ainda tramita.',
  'patentes/licenca':'Abra a carta-patente e leia as reivindicações. Confira se o título está vigente no Brasil antes de comparar com o produto ou o processo discutido.'
};
$('#incident-out').innerHTML=`<div class="out"><h3>Primeiros passos</h3><p>${esc(pathways[o[1]]||'')}</p><ol><li>Identifique o direito e a titularidade.</li><li>Verifique permissões, contrato ou situação do registro.</li><li>Preserve evidências sem divulgar informações confidenciais.</li><li>Identifique o procedimento cabível e procure orientação em caso concreto.</li></ol><p>${sectionLink(o[1])} · ${sectionLink(o[2])} · ${sectionLink('procedimentos/defesa')}</p><a href="${esc(Portal.route('ferramentas/multas'))}">Consultar consequências jurídicas</a></div>`}$('#incident').onchange=draw;draw()}
function inventory(){main.innerHTML=toolHead('acervo')+'<div id="inventory-root"></div>';RightsInventory.mount($('#inventory-root'),{esc,external,store,toast,download});}
function space(){
  RightsPortfolio.mount(main,{K,store,esc,toast,download,openNote,resume(d){const u=new URL(Portal.route('ferramentas/casos'));u.hash=new URLSearchParams({dossie:d.id}).toString();location.assign(u.href);}});
}
function mapaDados(){main.innerHTML=toolHead('mapa-dados')+'<div id="data-map"></div>';RightsDataMap.mount($('#data-map'),{K,store,esc,toast,download,ref});}
function openNote(key,after){RightsPortfolio.openNote(key,{K,store,toast,after});}

function renderLaw(id){
 if(!own(L,id)||!own(K.sources,id))return;
 const s=K.sources[id],articles=L[id],checks=K.checkpoints[id]||{},audit=globalThis.LAW_REVIEW?.laws?.[id]||{},params=new URLSearchParams(location.search),initial=(params.get('art')||'').toLowerCase();
 main.innerHTML=`<div class="fieldgrid"><div><label for="law-filter">Número do artigo ou palavra</label><input id="law-filter" type="search" placeholder="Ex.: 52 ou multa" maxlength="160"></div>
 <div><label for="law-mode">Exibir</label><select id="law-mode"><option value="checks">Com pontos de leitura</option><option value="all">Todos os artigos da cópia</option><option value="history">Somente redações históricas marcadas</option></select></div></div>
 <p id="law-count" aria-live="polite"></p><div id="law-list"></div><button id="law-more" type="button" hidden>Mostrar mais artigos</button>`;
 if(!Object.keys(checks).length||initial)$('#law-mode').value='all';
 if(params.get('historico')==='1'&&/^[0-9]+(?:-[a-z])?$/.test(initial)&&articles[initial]?.some(p=>p.historical))$('#law-mode').value='history';
 if(initial)$('#law-filter').value=initial.slice(0,160);
 const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 let limit=18;
 function draw(){
  const q=norm($('#law-filter').value), exact=q.match(/^(?:art(?:igo)?\.?\s*)?(\d+(?:-[a-z])?)$/),mode=$('#law-mode').value;
  const hits=Object.entries(articles).filter(([a,parts])=>(mode==='all'||(mode==='history'?parts.some(p=>p.historical):own(checks,a)))&&
    (!q||(exact?a===exact[1]:norm((checks[a]?.[0]||'')+' '+parts.filter(p=>mode==='history'?p.historical:!p.historical).map(p=>p.text).join(' ')).includes(q))));
  $('#law-count').textContent=hits.length?`Exibindo ${Math.min(hits.length,limit)} de ${hits.length} ${hits.length===1?'artigo':'artigos'}.`:'Nenhum artigo da cópia com essa busca.';
  $('#law-more').hidden=hits.length<=limit;
  // An official future-law notice is not a local transcription.
  const held=exact&&!hits.length&&audit[exact[1]]?.[1]==='vacatio_legis'?audit[exact[1]]:null;
  if(held){
    const [, , ,note,authority]=held;
    $('#law-list').innerHTML=`<article class="legal-article" id="law-${esc(exact[1])}"><h2>Artigo ${esc(exact[1])} · fora da cópia local</h2><p>${esc(note||'Período de vacância da lei indicado na revisão.')}</p>${authority?external(authority.url,authority.title):''}</article>`;
    return;
  }
  $('#law-list').innerHTML=hits.slice(0,limit).map(([a,parts])=>{
    const point=checks[a], [state,temporal,alt,note,authority]=audit[a]||[], current=parts.filter(p=>!p.historical), historical=parts.filter(p=>p.historical);
    const messages={compared:'O texto extraído coincide na conferência técnica. Isso não confirma vigência.',difference:'A cópia e a extração da fonte apresentam diferença. Confira a redação oficial; a comparação não determina sua causa.',not_extracted:'O dispositivo não foi localizado na extração de conferência; isso não indica revogação.'};
    const description=messages[state]||'Não houve comparação textual para este artigo.';
    const official=alt&&own(K.sources,alt)?external(K.sources[alt].url,'Abrir fonte oficial usada na comparação'):'';
    const label=temporal==='vetado'?'Marcado como vetado na cópia. ':temporal==='revogado'?'Marcado como revogado na cópia. ':'';
    return `<article class="legal-article" id="law-${esc(a)}"><h2>Artigo ${esc(a)}</h2>${ref({source:id,article:a},false)}
    <p class="ref-note">${esc(label+(note?'Conferência técnica no recorte indicado. Isso não confirma vigência geral.':description))} ${official}</p>
    ${note?`<div class="notice legal-status"><strong>O que a conferência encontrou</strong><p>${esc(note)}</p>${authority?external(authority.url,authority.title):''}</div>`:''}
    ${point&&mode!=='history'?`<div class="notice"><strong>Ponto de leitura</strong><p>${esc(point[0])}</p>${sectionLink(point[1])}</div>`:''}
    ${current.length&&mode!=='history'?`<details><summary>Ver cópia local preliminar</summary>
      <p class="muted">A ausência de marcação histórica não confirma a vigência.</p>
      ${current.map(p=>`<p>${esc(p.text)}</p>`).join('')}</details>`:''}
    ${historical.length?`<details><summary>Ver redações históricas marcadas na cópia</summary>
      ${historical.map(p=>`<p class="historical">${esc(p.text)}</p>`).join('')}</details>`:''}</article>`;
  }).join('')||'<p>Tente mostrar todos os artigos da cópia ou consulte o link oficial no topo.</p>';
 }
 $('#law-filter').oninput=$('#law-mode').onchange=()=>{limit=18;draw();};
 $('#law-more').onclick=()=>{const previous=limit;limit+=18;draw();const h=$('#law-list').children[previous]?.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}};
 draw();
}

function hydrate(root){
 for(const a of root.querySelectorAll('a[data-doc]')){
   a.href=Portal.route(a.dataset.doc);a.removeAttribute('data-doc');
 }
}
const {kind,item}=document.body.dataset;
const actions={multas:fines,prazos:dates,custos:costs,comparar:compare,violacao:violation,acervo:inventory,'mapa-dados':mapaDados};
if(main){
 const observer=new MutationObserver(()=>hydrate(main));observer.observe(main,{childList:true,subtree:true});
 if(kind==='tool'&&own(actions,item)) actions[item]();
 if(kind==='space') space();
 if(kind==='law') renderLaw(item);
 hydrate(main);
}
})();
