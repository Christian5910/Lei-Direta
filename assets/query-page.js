(function(){
  'use strict';
  const initial=Portal.takeQuery()||{text:''},
    out=document.querySelector('#search-results'),info=document.querySelector('#results-info'),
    filter=document.querySelector('#search-category'),control=document.querySelector('#research-controls'),
    answer=document.querySelector('#answer-box'),toggle=document.querySelector('#answer-toggle'),
    overview=document.querySelector('#query-overview'),editor=document.querySelector('#query-editor'),
    edit=document.querySelector('#query-edit'),counter=document.querySelector('#query-count');
  const maxChars=720,maxParts=8,valid=s=>(s.match(/[\p{L}\p{N}]/gu)||[]).length>=3;
  let q='',enginePromise,turn=0,activeReview=null,previous=null,reviewDraft=null,sequence=0,lane='hybrid',experimentalReview=null;
  editor.hidden=false;
  const make=(tag,t,cls)=>{const el=document.createElement(tag);if(t)el.textContent=t;if(cls)el.className=cls;return el;};
  const anchor=(to,t)=>{const a=make('a',t);a.href=to;return a};
  const external=(to,label)=>{const a=anchor(to,label);a.target='_blank';a.rel='noopener noreferrer';return a;};
  const k=window.KNOWLEDGE;
  function source(r){
    const s=LegalRefs.resolve(k,r);if(!s)return null;
    const li=make('li');li.append(external(s.url,s.label));
    if(s.articleURL)li.append(' · ',external(s.articleURL,'Artigo no texto com histórico'));
    if(r.locator)li.append(make('small','Trecho indicado: '+r.locator+'.','ref-note'));
    if(s.warning)li.append(make('small',s.warning,'ref-note'));
    return li;
  }
  function editorial(id){
    const [p,n]=id.split('/');
    return p==='glossario'?k.glossary[Number(n)]:k.pages.find(s=>s.id===p)?.sections.find(s=>s.id===n);
  }
  function refs(rs){
    const links=(rs||[]).map(source).filter(Boolean);
    if(!links.length)return null;
    const list=make('ul','','references');list.append(...links);return list;
  }
  function indexedRefs(record,parent){
    const proposed=record.sourceRefs?.length?record.sourceRefs:record.sourceRef?[record.sourceRef]:parent?.refs||[];
    const restricted=new Set(k.restrictedAffirmative||[]);
    return proposed.filter(r=>r?.source&&!restricted.has(r.source+'/'+r.article));
  }
  function lawChoices(art){
    const list=make('ul','','references');
    for(const [id,articles] of Object.entries(k.localArticles||{})){
      if(!articles.includes(art))continue;
      const title=k.sources[id]?.title;if(!title)continue;
      const li=make('li');li.append(anchor(Portal.route('legislacao/'+id+'/'+art),title+' · art. '+art));
      list.append(li);
    }
    return list;
  }
  function excerpt(text){
    const p=make('p'),keys=new Set((q.match(/[\p{L}\p{N}]+/gu)||[]).map(x=>x.toLocaleLowerCase('pt-BR')).filter(x=>x.length>=4));
    for(const t of text.split(/([\p{L}\p{N}]+)/u)){
      p.append(keys.has(t.toLocaleLowerCase('pt-BR'))?make('mark',t):t);
    }
    return p;
  }
  function drawRecord(r){
    const a=make('article','','result-card'),h=make('h2');h.append(anchor(Portal.result(r.id),r.title));
    const kind=r.kind==='device'?'Dispositivo':r.category==='Ferramentas'?'Ferramenta':r.category==='Glossário'?'Glossário':'Leitura';
    a.append(make('p',kind+' · '+r.page,'kicker'),h,excerpt((r.summary||r.text).slice(0,300)));
    const list=refs(indexedRefs(r,editorial(r.parent||r.id)).slice(0,2));
    if(list)a.append(list);
    return a;
  }
  const statuses={supported:'Leitura encontrada',ambiguous:'Precisa de contexto',unsupported:'Sem fonte suficiente',
    outside:'Fora do acervo',unavailable:'Consulta não realizada',individual:'Depende do caso',historical:'Redação histórica',budget:'Não pesquisada'};
  const stateModes={supported:'answer',ambiguous:'choose',unsupported:'none',outside:'out-of-scope',unavailable:'unavailable',
    individual:'individual',historical:'historical-device',budget:'budget'};
  const btn=(label,action,cls)=>{const b=make('button',label,cls);b.type='button';b.onclick=action;return b;};
  const note=(t)=>make('p',t,'muted');
  const noticeRoot=make('div');out.before(noticeRoot);
  const compare=make('section','','panel query-lane');compare.id='query-engine-choice';compare.hidden=true;
  const engineControl=make('select'),engineLabel=make('label','Versão da busca nesta página');
  const engineStatus=note('');engineStatus.setAttribute('role','status');
  engineControl.id='query-engine-lane';engineLabel.htmlFor=engineControl.id;
  engineControl.setAttribute('aria-describedby','query-engine-status');engineStatus.id='query-engine-status';
  engineControl.append(new Option('Experimental 2.6','hybrid'),new Option('Comparar com a busca 2.5 (protegida)','v25'));
  compare.append(engineLabel,engineControl,engineStatus);
  overview.before(compare);
  engineControl.onchange=()=>{
    if(engineControl.value===lane)return;
    if(engineControl.value==='v25'){experimentalReview=activeReview;review.hidden=true;}
    lane=engineControl.value;
    updateQuery(q,lane==='v25'?null:experimentalReview,{local:true});
  };
  const review=make('section','','panel query-review');review.id='query-review';review.hidden=true;
  const reviewTitle=make('h2','Revisar partes da pergunta');reviewTitle.id='query-review-heading';reviewTitle.tabIndex=-1;
  review.setAttribute('aria-labelledby',reviewTitle.id);
  const help=make('p','Edite a intenção, não dados pessoais. Para dividir, posicione o cursor entre os trechos e use “Dividir no cursor”. Você pode pesquisar uma parte sem descartar as demais.');
  const list=make('ol');list.className='review-rows';
  const reviewStatus=make('p');reviewStatus.id='query-review-status';reviewStatus.setAttribute('role','status');
  const actionBox=make('div','','toolbar');
  const add=btn('Acrescentar uma parte',()=>addRow());add.id='query-review-add';
  const runAll=btn('Pesquisar partes revisadas',()=>runDraft());runAll.id='query-review-run';
  const reset=btn('Restaurar partes identificadas',()=>{reviewDraft=null;drawReview(true);});
  const closeReview=btn('Fechar revisão',()=>{
    review.hidden=true;
    const entry=document.getElementById('query-review-toggle');
    if(entry){entry.setAttribute('aria-expanded','false');entry.focus({preventScroll:true});}
    else edit.focus({preventScroll:true});
  });
  actionBox.append(add,runAll,reset,closeReview);review.append(reviewTitle,help,list,actionBox,reviewStatus);
  overview.after(review);
  let currentPlan=null,lastAutoPlan=null;
  const planParts=(p)=>p?.objectives||p?.aspects||[];
  const extra=(x)=>Array.isArray(x)?x.map(extra).filter(Boolean).join('; '):typeof x==='string'?x:typeof x==='object'&&x?(x.text||x.label||x.title||''):'';
  const copyPart=x=>({key:++sequence,text:x.text||x.label||'',context:extra(x.inherited),original:x});
  function count(){
    const n=edit.value.length;
    counter.textContent=n+' de '+maxChars+' caracteres'+(n>maxChars?' · divida a pergunta.':'');
    edit.setCustomValidity(n>maxChars?'A consulta não foi cortada. Divida a pergunta para continuar.':'');
  }
  edit.addEventListener('input',count);
  const queryForm=document.querySelector('#query-editor-form');
  const clear=btn('Limpar consulta e revisão',()=>{
    Portal.clearQuery();previous=null;activeReview=null;experimentalReview=null;reviewDraft=null;lastAutoPlan=null;currentPlan=null;
    updateQuery('',null,{local:true});editor.open=true;edit.focus({preventScroll:true});
  });
  clear.id='query-clear';queryForm.append(clear,note('O texto não entra no endereço nem em um histórico de perguntas. Ao sair desta tela para estudar num dossiê, a opção de voltar à consulta fica disponível nesta aba por cinco minutos.'));
  queryForm.addEventListener('submit',e=>{
    e.preventDefault();count();
    if(!valid(edit.value))edit.setCustomValidity('Digite pelo menos três letras ou números.');
    if(edit.reportValidity())updateQuery(edit.value,null,{focus:true});
  });
  function drawReview(focus=false){
    if(!reviewDraft)reviewDraft=planParts(lastAutoPlan||currentPlan).filter(x=>x.state!=='budget').map(copyPart);
    if(!reviewDraft.length)reviewDraft=[copyPart({text:q})];
    list.replaceChildren();
    review.hidden=false;
    document.getElementById('query-review-toggle')?.setAttribute('aria-expanded','true');
    reviewDraft.forEach((r,i)=>{
      const li=make('li','','review-objective'), before=make('label','Texto da parte '+(i+1)), input=make('textarea');
      li.dataset.reviewKey=r.key;input.id='review-text-'+r.key;input.rows=2;input.autocomplete='off';input.value=r.text;before.htmlFor=input.id;
      const around=make('label','Contexto a levar junto (opcional)'), context=make('input');
      context.type='text';context.id='review-context-'+r.key;context.value=r.context;
      context.autocomplete='off';around.htmlFor=context.id;
      const limit=note(''); 
      const tally=()=>{limit.textContent=input.value.length+context.value.length+' de '+maxChars+' caracteres nesta parte.';};
      input.oninput=()=>{r.text=input.value;tally();};context.oninput=()=>{r.context=context.value;tally();};tally();
      const buttons=make('div','','toolbar');
      const control=(id,title,fn)=>{const b=btn(title,fn);b.dataset.reviewAction=id;return b;};
      buttons.append(
        control('run','Pesquisar só esta parte',()=>runDraft(r.key)),
        control('split','Dividir no cursor',()=>{
          const at=input.selectionStart,v=input.value;
          if(input.selectionEnd!==at||at<=0||at>=v.length||!v.slice(0,at).trim()||!v.slice(at).trim()||
            /[\uD800-\uDBFF]/.test(v[at-1])&&/[\uDC00-\uDFFF]/.test(v[at])){
            reviewStatus.textContent='Posicione o cursor entre duas partes do texto, sem selecionar palavras.';input.focus({preventScroll:true});return;
          }
          if(reviewDraft.length>=maxParts){reviewStatus.textContent='O rascunho já tem oito partes. Pesquise uma ou retire uma antes de dividir.';return;}
          const next=copyPart({text:v.slice(at).trim(),inherited:r.context});
          r.text=v.slice(0,at).trim();reviewDraft.splice(i+1,0,next);drawReview();
          document.getElementById('review-text-'+next.key).focus({preventScroll:true});reviewStatus.textContent='Parte dividida. Revise os dois textos e seus contextos.';
        }),
        ...(i<reviewDraft.length-1?[control('join','Juntar com a próxima',()=>{
          const other=reviewDraft[i+1];r.text=[r.text.trim(),other.text.trim()].filter(Boolean).join('; ');
          r.context=[...new Set([r.context.trim(),other.context.trim()].filter(Boolean))].join('; ');
          reviewDraft.splice(i+1,1);drawReview();document.getElementById(input.id).focus({preventScroll:true});
          reviewStatus.textContent='Partes reunidas. Confira o texto e o contexto antes de pesquisar.';
        })]:[]),
        control('remove','Retirar esta parte',()=>{
          reviewDraft.splice(i,1);if(!reviewDraft.length)reviewDraft=[copyPart({text:''})];
          drawReview();document.getElementById('review-text-'+reviewDraft[Math.min(i,reviewDraft.length-1)].key).focus({preventScroll:true});
          reviewStatus.textContent='Parte retirada da revisão. A pergunta original não mudou.';
        })
      );
      li.append(before,input,around,context,limit,buttons);list.append(li);
    });
    if(focus)reviewTitle.focus({preventScroll:true});
  }
  function addRow(text=''){
    if(!reviewDraft)drawReview();
    const blank=reviewDraft.find(x=>!x.text&&!x.context);
    if(blank&&text){
      blank.text=text;drawReview();document.getElementById('review-text-'+blank.key).focus({preventScroll:true});return;
    }
    if(reviewDraft.length>=maxParts){reviewStatus.textContent='O rascunho já tem oito partes. Retire uma ou pesquise este trecho separadamente.';return;}
    const row=copyPart({text});reviewDraft.push(row);drawReview();
    document.getElementById('review-text-'+row.key).focus({preventScroll:true});
  }
  function runDraft(only){
    const chosen=only?reviewDraft.filter(x=>x.key===only):reviewDraft;
    const parts=chosen.map(x=>({text:x.text.trim(),...(x.context.trim()?{context:x.context.trim()}:{}),key:x.key}));
    const bad=parts.find(x=>!valid(x.text)||x.text.length+(x.context?.length||0)>maxChars);
    if(bad){reviewStatus.textContent='Cada parte precisa de pelo menos três letras ou números e não pode ultrapassar 720 caracteres com seu contexto.';document.getElementById('review-text-'+bad.key)?.focus({preventScroll:true});return;}
    if(parts.reduce((n,x)=>n+x.text.length+(x.context?.length||0),0)>maxChars){
      reviewStatus.textContent='As partes e os contextos, juntos, ultrapassam 720 caracteres. Nada foi cortado. Pesquise uma parte por vez ou reduza o texto.';return;
    }
    const revised=parts.map(({key,...x})=>x);
    reviewStatus.textContent=only?'Pesquisando apenas esta parte. As demais continuam no rascunho.':'Pesquisando o rascunho revisado.';
    updateQuery(q,revised,{local:true,focus:true,single:Boolean(only)});
  }
  function continueWith(text){
    if(!text||typeof text!=='string')return;
    previous={text:q,review:activeReview};
    updateQuery(text,null,{focus:true});
  }
  const again=d=>btn('Pesquisar esta parte separadamente',()=>continueWith(d.text||d.label),'chip');
  function updateQuery(text,revised=null,opts={}){
    const own=++turn;
    if(!opts.local){reviewDraft=null;lastAutoPlan=null;experimentalReview=null;review.hidden=true;}
    q=String(text??'');activeReview=Array.isArray(revised)?revised:null;
    edit.value=q.length<=4000?q:'';count();
    const header=document.getElementById('query');if(header&&q.length<=4000)header.value=q;
    out.replaceChildren();info.textContent='';noticeRoot.replaceChildren();answer.replaceChildren();answer.hidden=true;toggle.setAttribute('aria-expanded','false');overview.replaceChildren();overview.hidden=true;control.hidden=true;
    filter.replaceChildren(new Option('Todos os temas',''));
    if(q.length>maxChars&&!activeReview){
      editor.open=true;
      info.textContent='A consulta não foi cortada nem executada. O limite é de 720 caracteres. Edite ou divida a pergunta.';
      if(q.length>4000)info.textContent+=' O texto excedeu também o tamanho do campo de edição. Reenvie um trecho menor.';
      currentPlan=null;
      const chunks=btn('Revisar o texto informando as partes',()=>{drawReview(true);});
      let cut=q.slice(0,maxChars+1).search(/\s+[^\s]*$/);
      if(cut<maxChars/2)cut=maxChars;
      if(/[\uD800-\uDBFF]/.test(q[cut-1]))cut--;
      const initial=q.slice(0,cut),rest=q.slice(cut);
      overview.hidden=false;
      const pieces=make('details','','panel query-breakdown');
      pieces.append(make('summary','Separar o texto sem perder o restante'),
        make('p','O corte entre trechos é só uma sugestão. Confira se as condições continuam ligadas à pergunta certa.'),
        make('h3','Trecho inicial'),make('p',initial),btn('Pesquisar o trecho inicial',()=>continueWith(initial)),
        make('h3','Texto restante'),make('p',rest),btn('Continuar com o texto restante',()=>continueWith(rest)));
      if(lane==='hybrid')pieces.append(chunks);
      overview.append(pieces);
      return;
    }
    if(!valid(q)&&!activeReview){info.textContent='Digite pelo menos três letras ou números na barra de pesquisa.';return;}
    info.textContent='Carregando a busca local…';
    enginePromise??=loadPortalSearch().catch(e=>{enginePromise=null;throw e;});
    enginePromise.then(engine=>{
      if(own!==turn)return;
      draw(engine,opts);
    }).catch(()=>{if(own===turn)info.textContent='A pesquisa local não carregou. Consulte o índice de temas ou tente recarregar a página.';});
  }
  function draw(engine,opts){
    const canCompare=Boolean(engine.study);
    compare.hidden=!canCompare;
    engineStatus.textContent=lane==='v25'?'Comparação com a 2.5, sujeita à barreira atual de capacidade. A revisão de partes fica disponível na Experimental 2.6.':
      'A busca 2.6 é experimental. Confira as partes e as fontes; para usar a busca anterior com a mesma pergunta, escolha a 2.5.';
    let plan=activeReview?engine.plan(q,{review:activeReview}):engine.plan(q,lane);
    if(activeReview&&(!plan.objectives||plan.mode==='over-limit')){
      // A stale/offline v2.5 engine still supports independent searches. Treat each
      // edited row as such, never pass the original plan off as a reviewed result.
      const items=activeReview.map(x=>{
        const part=engine.plan([x.text,x.context].filter(Boolean).join(' '));
        const provisional=part.aspects?.[0];
        return {state:'unsupported',mode:part.mode,records:[],...provisional,text:x.text,label:x.text,inherited:x.context||'',records:provisional?.records||[]};
      });
      const hits=new Map();for(const part of items)for(const r of part.records)if(!hits.has(r.id))hits.set(r.id,r);
      plan={mode:items.length>1?'compound':items[0]?.scope||items[0]?.mode||'none',records:[...hits.values()],aspects:items,needsReview:items.some(x=>x.state!=='supported')};
    }
    currentPlan=plan;if(!activeReview&&lane==='hybrid')lastAutoPlan=plan;
    const objectives=planParts(plan), records=plan.records||[],
      state=plan.assessment||plan.state||(!activeReview?engine.assess(q,lane):{mode:plan.mode}),
      isCompound=state.mode==='compound'||objectives.length>1,
      article=isCompound||['out-of-scope','unavailable','individual'].includes(state.mode)?null:engine.article(activeReview?(objectives[0]?.text||activeReview[0].text):q);
    const safeKinds=new Set(['out-of-scope','unavailable','individual','budget','unverified-subdivision','historical-device']);
    function explanationLimit(d, heading="h3"){
      const box=make('div','','scope-limit');
      const isHistory=d.mode==='historical-device',isLocator=d.mode==='unverified-subdivision';
      const caption=d.mode==='unavailable'?'Não consultamos dados ou casos reais':
        d.mode==='individual'?'A decisão depende do caso concreto':
        d.mode==='budget'?'Partes ainda não pesquisadas':
        isHistory?'Consulta de redação histórica':
        isLocator?'Trecho específico a confirmar':'Fora do alcance deste acervo';
      box.append(make(heading,caption));
      if(d.mode==='unavailable')box.append(make('p','Não consultei nenhum dado, registro ou processo. A Lei Direta não tem acesso a essas consultas. Não informe CPF, protocolo ou documentos aqui.'));
      else if(d.mode==='individual'){
        box.append(make('p','A biblioteca não confirma fatos nem decide o resultado de um pedido ou processo. Se quiser estudar a regra, pergunte quais são as condições gerais, sem incluir documentos pessoais.'));
        if(d.missingFacts?.length){const ul=make('ul');for(const z of d.missingFacts)ul.append(make('li',z));box.append(ul);}
      }
      else if(d.mode==='budget'){
        box.append(make('p','Uma consulta pode avaliar até oito partes. As restantes não foram pesquisadas.'),btn('Pesquisar as partes restantes',()=>continueWith(d.text||d.label)));
      }else if(isHistory||isLocator){
        const a=d.device||d.citation||{};
        box.append(make('p',isHistory?
          'Não usamos redações anteriores como resposta vigente. Use o histórico identificado na fonte e confirme a data aplicável.':
          'O acervo reconhece o artigo'+(a.locator?' e a menção a '+a.locator:'')+', mas não confirma uma resposta para essa subdivisão. Confira o trecho no texto oficial.'));
        const list=a.law?refs([{source:a.law,article:a.a,locator:a.locator}]):null;if(list)box.append(list);
        if(k.localArticles?.[a.law]?.includes(a.a))box.append(anchor(Portal.route('legislacao/'+a.law+'/'+a.a)+(a.historical?'&historico=1':''),'Ver artigo e estado da cópia no leitor'));
      }else {
        box.append(make('p','Este acervo não cobre este pedido. A Lei Direta reúne principalmente proteção de dados, propriedade intelectual e direitos na internet.'));
        if(d.subject)box.append(make('p','Assunto identificado: '+d.subject+'.'));
      }
      if(d.reference){
        const [label,url]=d.reference;
        box.append(make('p','Canal oficial separado da pesquisa local:'),external(url,label));
      }
      return box;
    }
    if(['out-of-scope','unavailable','individual'].includes(state.mode)){
      const detail=objectives.length===1?{...state,...objectives[0],mode:state.mode}:state;
      noticeRoot.append(explanationLimit(detail,'h2'));
    }
    const unresolved=plan.unresolved?.length?plan.unresolved:objectives.filter(p=>p.state==='budget');
    const openReview=btn('Revisar partes da pergunta',()=>drawReview(true),'chip');openReview.id='query-review-toggle';
    openReview.setAttribute('aria-controls',review.id);
    openReview.setAttribute('aria-expanded',String(!review.hidden));
    if(objectives.length||unresolved.length||plan.needsReview){
      const header=make('section','','panel query-breakdown');
      const uncertain=objectives.some(p=>['unsupported','ambiguous','historical','budget'].includes(p.state));
      if(isCompound||plan.needsReview||unresolved.length||uncertain||!!activeReview){
        const headerTitle=make('h2','Partes da pergunta');headerTitle.id='query-plan-heading';headerTitle.tabIndex=-1;header.append(headerTitle);
        if(opts.single)header.append(note('Foi pesquisada somente a parte escolhida. As demais não foram confirmadas nem descartadas.'));
        else if(activeReview)header.append(note('Resultado da revisão manual. A pergunta original permanece no editor.'));
        else if(plan.needsReview||unresolved.length)header.append(make('p','Há lacunas ou incertezas na interpretação. Revise os trechos antes de considerar a pergunta toda atendida.','scope-limit'));
        const ol=make('ol');
        for(const part of objectives){
          if(part.state==='budget'&&unresolved.some(x=>(x.text||x.label)===(part.text||part.label)))continue;
          const li=make('li'), t=make('b',statuses[part.state]||'A conferir');
          const literal=part.spans?.filter(x=>x&&x.text).map(x=>x.text).join(' … ')||part.text||part.label;
          li.append(t,document.createTextNode(': '+literal));
          const meta=[['Ação',part.action],['Objeto',part.object],['Tema',part.topic],['Condições',part.conditions],['Contexto recuperado',part.inherited],['Ambiguidade',part.ambiguity]].map(([key,val])=>[key,extra(val)]).filter(x=>x[1]);
          if(meta.length){
            const details=make('details'),dl=make('dl');details.append(make('summary','O que foi interpretado'));
            for(const [key,val] of meta)dl.append(make('dt',key),make('dd',val));
            const reason=extra(part.reason);
            if(reason&&!/^[a-z0-9-]+$/.test(reason))details.append(dl,note(reason));else details.append(dl);
            li.append(details);
          }
          ol.append(li);
        }
        if(ol.childElementCount)header.append(ol);
        if(unresolved.length){
          const pending=make('section','','scope-limit');pending.id='query-unresolved';
          pending.append(make('h3','Trechos ainda sem cobertura'));
          const ul=make('ul');
          for(const p of unresolved){
            const tx=p.text||p.label;if(!tx)continue;
            const li=make('li',tx);
            li.append(' ',btn('Acrescentar este trecho à revisão',()=>addRow(tx)),' ',again({text:tx}));ul.append(li);
          }
          pending.append(ul);
          if(plan.continuation?.text&&valid(plan.continuation.text))
            pending.append(btn('Continuar com o texto restante',()=>continueWith(plan.continuation.text)));
          header.append(pending);
        }
      }
      if(lane==='hybrid')header.append(openReview);
      const picks=new Map();
      for(const part of objectives){
        if(part.state!=='supported')continue;
        for(const id of part.sections||[]){
          const [chapter,section,...more]=id.split('/'),obj=editorial(id);
          if(!obj||more.length||!k.pages.some(p=>p.id===chapter&&p.sections.some(s=>s.id===section)))continue;
          if(!picks.has(id))picks.set(id,obj);
        }
      }
      const available=[...picks].slice(0,maxParts);
      if(available.length){
        const privatePart=objectives.some(p=>p.state==='unavailable')||/\b(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|[^\s@]+@[^\s@]+\.[^\s@]+)\b/u.test(q);
        const makeNext=ids=>{
          const u=new URL(Portal.route('ferramentas/casos'));
          u.hash=new URLSearchParams({leituras:ids.join(',')}).toString();return u.href;
        };
        const keep=(a,ids)=>{
          a.href=makeNext(ids);
          if(privatePart){a.target='_blank';a.rel='noopener noreferrer';return;}
          a.addEventListener('click',()=>{
            if(Portal.holdQuery(q,activeReview)){
              const u=new URL(makeNext(ids)),p=new URLSearchParams(u.hash.slice(1));p.set('voltar','1');u.hash=p.toString();a.href=u.href;
            }
          });
        };
        const to=anchor(makeNext(available.map(([id])=>id)),'Revisar leituras num dossiê');
        keep(to,available.map(([id])=>id));
        if(privatePart)header.append(note('O dossiê abrirá em outra aba. A consulta original não será guardada para retorno.'));
        const choice=make('details','','query-to-case');choice.append(make('summary','Escolher leituras para levar'),
          note('Só as leituras que confirmar no dossiê entrarão no rascunho. Nenhuma afirmação sobre o projeto será preenchida.'));
        const boxes=available.map(([id,obj])=>{
          const label=make('label','','check'),input=make('input');input.type='checkbox';input.value=id;input.dataset.readingCandidate=id;
          label.append(input,obj.title);choice.append(label);return input;
        });
        const next=btn('Revisar apenas as selecionadas no dossiê',()=>{
          const ids=boxes.filter(b=>b.checked).map(b=>b.value);if(!ids.length)return;
          const u=new URL(makeNext(ids));
          if(privatePart){window.open(u.href,'_blank','noopener,noreferrer');return;}
          if(Portal.holdQuery(q,activeReview)){const p=new URLSearchParams(u.hash.slice(1));p.set('voltar','1');u.hash=p.toString();}
          location.assign(u.href);
        });
        const refresh=()=>{next.disabled=!boxes.some(x=>x.checked);};boxes.forEach(x=>x.onchange=refresh);refresh();
        choice.append(next);header.append(' ',to,choice);
      }
      if(previous)header.append(' ',btn('Voltar à consulta anterior',()=>{
        const old=previous;previous=null;updateQuery(old.text,old.review,{focus:true});
      }));
      overview.replaceChildren(header);overview.hidden=false;
    }
    const doc=article?.law&&k.sources[article.law];
    if(doc){
      const art=article.a, local=k.localArticles?.[article.law]?.includes(art);
      const marked=doc.anchors?.includes('art'+art)||doc.article_anchors?.includes('art'+art);
      const indexed=records.some(r=>r.sourceArticles?.includes(article.law+'/'+art));
      const panel=make('section','','panel exact-result');
      const restricted=(k.restrictedAffirmative||[]).includes(article.law+'/'+art);
      if(local||marked||indexed){
        panel.append(make('p','Consulta por artigo','kicker'),make('h2',doc.title+' · art. '+art+(article.locator?' · '+article.locator:'')));
        const links=refs([{source:article.law,article:art}]);if(links)panel.append(links);
        if(local)panel.append(anchor(Portal.route('legislacao/'+article.law+'/'+art)+(article.historical?'&historico=1':''),'Abrir dispositivo no leitor'));
        if(restricted)panel.append(make('p','Há um limite de conferência neste dispositivo. Abra o leitor para ver o motivo e confira o texto oficial.','scope-limit'));
        if(article.locator)panel.append(make('p','A presença do artigo não confirma o teor da subdivisão. Consulte o trecho na fonte.'));
        if(article.historical)panel.append(make('p','Pedido de redação histórica. No leitor, redações anteriores ficam separadas da cópia principal quando catalogadas.'));
      }else{
        panel.append(make('h2','Dispositivo não localizado no acervo'),
          make('p','Confira o número e a redação na fonte oficial. A ausência no acervo não significa que o artigo não exista.'));
        panel.append(external(doc.url,'Conferir a fonte oficial'));
      }
      noticeRoot.append(panel);
    }
    if(article&&!article.law){
      const panel=make('section','','panel exact-result');
      panel.append(make('h2','De qual lei é o artigo '+article.a+'?'),make('p','Diversas leis usam o mesmo número. Escolha a lei; a lista indica cópias do acervo, não confirmação de vigência.'));
      const ls=lawChoices(article.a);if(ls.childElementCount)panel.append(ls);
      else panel.append(anchor(Portal.route('legislacao'),'Abrir legislação e fontes'));
      noticeRoot.append(panel);
    }
    for(const c of new Set(records.map(r=>r.category))){const opt=make('option',c);opt.value=c;filter.append(opt);}
    control.hidden=false;filter.disabled=!records.length;
    function all(){return records.filter(r=>!filter.value||r.category===filter.value);}
    function renderAnswer(){
      const parts=objectives.map(o=>({
        ...o,label:o.label||o.text,mode:o.mode||stateModes[o.state]||'none',
        records:(o.records||[]).filter(r=>!filter.value||r.category===filter.value)
      })).map(o=>o.mode==='answer'&&!o.records.length?{...o,mode:'none'}:o);
      const integrated=Boolean(activeReview||plan.objectives);
      const usePart=parts.length===1&&(activeReview||!['choose','ambiguous-article'].includes(parts[0].mode));
      const decision=integrated&&parts.length>1?{mode:'compound',aspects:parts}:
        integrated&&usePart?parts[0]:engine.explain(q,all(),filter.value,true,lane);
      const panel=make('section','','panel local-answer');
      panel.append(make('h2','Tira-dúvidas local'),make('p','Trechos da biblioteca, não uma conclusão sobre seu caso. Nenhum texto é enviado para fora do navegador.'));
      function block(r, nested=false){
        const parent=editorial(r.parent||r.id);
        const group=make('section');
        group.append(make(nested?'h4':'h3',r.title),make('p',r.summary||parent?.definition||r.text));
        const list=refs(indexedRefs(r,parent));
        if(list)group.append(list);
        if(nested&&r.kind!=='device'&&r.kind!=='section')group.append(make('p','A explicação descreve a regra geral. Confira se as condições da fonte se aplicam à sua situação.','ref-note'));
        if(r.part)group.append(make('p','Recorte conferido: '+r.part+'. A explicação não é uma transcrição.'));
        if(!nested&&r.kind!=='device'&&r.kind!=='section'&&parent?.steps?.length&&list){
          const ol=make('ol');for(const step of parent.steps.slice(0,3))ol.append(make('li',step));
          group.append(make('h4','Próximos passos do guia'),ol,list.cloneNode(true));
        }
        group.append(anchor(Portal.result(r.id),r.kind==='device'?'Ler no acervo local':r.kind==='section'?'Abrir este trecho no objeto de estudo':'Ler a explicação completa'));
        return group;
      }
      function absent(){
        return make('p','Não encontrei uma resposta com base suficiente. Isso não indica que o direito ou a regra não exista.');
      }
      function context(o){
        const links=Array.isArray(o.contextRecords)?o.contextRecords.filter(r=>r&&r.id&&r.title):[];
        if(!links.length)return null;
        const wrap=make('div','','context-readings'),list=make('ul');
        wrap.append(make('p','Leituras de contexto, não uma resposta para este caso.'));
        for(const r of links.slice(0,3)){
          const li=make('li');li.append(anchor(Portal.result(r.id),r.title));
          const listRefs=refs(indexedRefs(r,editorial(r.parent||r.id)).slice(0,2));if(listRefs)li.append(listRefs);
          list.append(li);
        }
        wrap.append(list);return wrap;
      }
      if(decision.mode==='choose'){
        panel.append(make('h3','Qual é o contexto?'),make('p','A pesquisa reúne mais de um contexto. Escolha o tema que corresponde à sua dúvida.'));
        for(const category of decision.choices||[]){
          const b=make('button',category,'chip');b.type='button';
          b.addEventListener('click',()=>{filter.value=category;update(true);filter.focus({preventScroll:true});});
          panel.append(b,' ');
        }
      }else if(decision.mode==='answer'){
        panel.append(block(decision.records[0]));
      }else if(decision.mode==='compound'){
        panel.append(make('p','A pergunta tem mais de uma parte. Confira cada ponto; se não houver base suficiente, tente pesquisar a parte separadamente.'));
        for(const part of decision.aspects){
          const group=make('section','','compound-scope');
          group.append(make('h3',part.label));
          if(part.mode==='answer')group.append(block(part.records[0],true));
          else if(safeKinds.has(part.mode))group.append(explanationLimit(part,'h4'));
          else if(part.mode==='shared')group.append(make('p','Este ponto remete ao mesmo trecho já mostrado. Compare a fonte acima; não há uma segunda conclusão independente.'));
          else if(part.mode==='ambiguous-article')group.append(make('p','Indique a lei a que o artigo pertence.'),lawChoices(part.article));
          else if(part.mode==='choose'){
            group.append(make('p','Este ponto depende do contexto. Temas próximos: '+(part.choices||[]).join(', ')+'.'),again(part));
          }
          else group.append(absent(),again(part));
          const sources=context(part);if(sources&&part.mode!=='answer')group.append(sources);
          panel.append(group);
        }
      }else if(decision.mode==='ambiguous-article'){
        panel.append(make('h3','Indique a lei do artigo '+decision.article),lawChoices(decision.article));
      }else if(safeKinds.has(decision.mode)){
        panel.append(explanationLimit(decision));
      }else{
        panel.append(absent(),anchor(Portal.route('legislacao'),'Legislação e fontes'));
      }
      const sources=context(decision);if(sources&&decision.mode!=='answer')panel.append(sources);
      answer.replaceChildren(panel);
    }
    function update(keep=false){
      answer.hidden=!keep;toggle.setAttribute('aria-expanded',String(keep));
      const result=(article&&!article.law?[]:all()).slice(0,10);out.replaceChildren(...result.map(drawRecord));
      info.textContent=['out-of-scope','unavailable','individual'].includes(state.mode)?'Nenhum resultado do acervo exibido. Consulte o limite acima.':
        result.length?(result.length===1?'1 resultado':result.length+' resultados')+(activeReview?' para a revisão.':' para “'+q+'”.'):(activeReview?'Nenhuma correspondência suficiente para a revisão.':'Nenhuma correspondência suficiente para “'+q+'”. Tente outro termo ou indique o nome da lei.');
      if(keep)renderAnswer();
    }
    filter.onchange=()=>update(!answer.hidden);
    toggle.onclick=()=>{
      const open=answer.hidden;answer.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
      if(open)renderAnswer();
    };
    update();
    if(opts.focus){
      const target=overview.querySelector('#query-plan-heading')||info;target.tabIndex=-1;target.focus({preventScroll:true});
    }
  }
  addEventListener('hashchange',()=>{
    const p=new URLSearchParams(location.hash.slice(1));if(p.has('q')||p.has('retomar')){
      const incoming=Portal.takeQuery();if(incoming)updateQuery(incoming.text,incoming.review);
    }
  });
  addEventListener('lei-query',e=>{if(typeof e.detail?.text==='string')updateQuery(e.detail.text,null,{focus:true});});
  updateQuery(initial.text,initial.review);
  if(!initial.text&&location.hash!=='#guided-study')editor.open=true;
})();
