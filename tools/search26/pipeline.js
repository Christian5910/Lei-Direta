(function(g){
  'use strict';
  const prior=g.LocalSearch,R=g.__LeiReference,P=g.Search26Planner,C=g.Search26Policy,E=g.Search26Evidence;
  const cap=g.LeiCapability;
  const {maxQuery,maxSuggest}=prior, maxAspects=8, limit=18;
  let evIndex; const evidenceIndex=()=>evIndex??=E?.prepare(g.SEARCH_INDEX.records);
  const noAnswers=['unavailable','individual','outside','budget','unsupported'];
  const trim=s=>String(s??'').trim();
  const maps={marks:'marcas',patent:'patentes',design:'desenho-industrial',software:'software',author:'direitos-autorais',
    privacy:'lgpd',internet:'internet',public:'acesso-informacao',consumer:'consumidor',indication:'marcas'};
  function unit(text){
    const end=text.length;
    return {start:0,end,text,label:text,research:text,queryContext:'',id:'o1',spans:[{start:0,end,text}],
      topic:P.topicOf(text)[0]||'',action:P.actionOf(text),object:text,conditions:R.qualifiers25(text),inherited:[],ambiguity:''};
  }
  function config(v){
    if(v&&typeof v==='object')return {...config(v.variant||'hybrid'),review:v.review,selected:v.selected};
    // Named lab lanes are only diagnostic. None can be selected by external URL.
    return {strat:v==='legacy-planner'?'legacy':v==='union-planner'?'union':'clauses',
      method:v==='lexical' || v==='bm25'?'bm25':'hybrid',
      intent:v==='linear-intent'?'linear':v==='rule-intent'?'rule':'hybrid',
      split:v!=='no-segmentation',guard:v!=='no-scope',evidence:v==='passage-retrieval'?'passage':v==='legacy-evidence'?'baseline':'fusion',
      legacy:v==='legacy-intent',raw:v};
  }
  function literal(o){
    const d=R.article(o.research);
    if(d?.law&&/\b(?:como (?:era|se lia|ficava)|em (?:sua|a) (?:primeira |antiga )?redacao|na epoca|quando (?:foi|ainda)|texto (?:de|antes de) (?:19|20)\d{2}|o que dizia|o que constava antes)\b/.test(R.norm(o.research)))d.historical=true;
    return d;
  }
  function classify(o,cfg,d){
    if(!cfg.guard)return {kind:'normative',reasons:['policy-disabled']};
    if(cap.factual(o.research,o.queryContext)){const original=C.classify(o,{R,variant:cfg.intent,citation:d});return {...original,kind:'unavailable',reasons:['capability-no-record-access']};}
    if(cfg.legacy){
      const x=R.evidenceScope(o.research,[],{legacyIntent:true});
      if(x.mode==='unavailable')return {kind:'unavailable',reasons:x.reasons,reference:x.reference};
    }
    return C.classify(o,{R,variant:cfg.intent,citation:d});
  }
  const groups=rr=>new Set(rr.map(R.group));
  function rrf(lists){
    const rows=new Map();
    for(const [list,w] of lists)list.forEach((v,i)=>{
      let r=rows.get(v.id);
      if(!r){r={card:v,weight:0};rows.set(v.id,r);}
      r.weight+=w/(12+i);
    });
    return [...rows.values()].sort((a,b)=>b.weight-a.weight).map(r=>r.card);
  }
  function recover(o,role,cfg,d,multiple){
    const direct=o.research;
    const contextual=o.queryContext && !d ? (direct+' '+o.queryContext).slice(0,1200):direct;
    const product=R.norm(direct);
    const ctx=R.norm(o.queryContext||'');
    const hint=topicHint(product, ctx,o.action);
    const refPlan=role.referencePlan;
    const focus=!d?R.refine25(contextual,{...role,action:o.action,object:o.object},multiple):null;
    const expansions=[direct,focus?.expansion,hint?.terms].filter(Boolean).join(' ');
    const ranked=R.rank(expansions,limit,cfg.method);
    const source=refPlan?.records?.length&&!multiple&&!d&&!cfg.selected?refPlan.records:ranked;
    const scope=R.evidenceScope(direct,source,{policy:cfg.guard,legacyIntent:cfg.legacy});
    if(scope.mode==='none'&&contextual!==direct){
      const inheritedScope=R.evidenceScope(contextual,source,{policy:cfg.guard});
      if(inheritedScope.mode==='results')Object.assign(scope,inheritedScope);
    }
    const topic=focus?.domain;
    if(topic)scope.focus=topic;
    if(!['results','exact','article-choice'].includes(scope.mode)||d?.historical)return {records:[],scope,focus,ranked};
    let records=source;
    if(!d&&(multiple||focus||R.signalList(R.norm(direct)).some(([k])=>k==='data.necessity'||k==='software.proof'||k==='industrial.design'&&role.kind==='procedure'))){
      records=R.prioritizeAspect(expansions,records);
      if(topic){
        const byTopic=r=>Number(R.group(r).startsWith(topic+'/'));
        records=[...records].sort((a,b)=>byTopic(b)-byTopic(a));
      }
    }
    if(!d&&o.queryContext&&trim(o.queryContext).length>5&&(multiple||!refPlan?.records?.length)){
      const contextual=R.rank((expansions+' '+o.queryContext).slice(0,1200),limit,cfg.method);
      // Context has a lower vote than the requested act; it may recover omitted nouns,
      // but a prior sentence may mention several objects unrelated to this act.
      records=rrf([[records,1],[contextual,(!o.topic||o.ambiguity)? .55:.28]]).slice(0,limit);
    }
        if(!d&&hint){
      const directCandidates=R.rank(direct+' '+hint.terms,limit,cfg.method);
      const top=directCandidates.filter(r=>hint.head.test(R.norm(R.recordBodies.get(R.group(r))?.title||r.title)));
      if(top.length){
        records=rrf([[records,1],[top,multiple?.78:.46]]).slice(0,limit);
        scope.focus=hint.domain;
      }
    }
    return {records,scope,focus,ranked,hint};
  }
  // Fielded query expansion over topics and requested operation. Headings select
  // existing editorial blocks, not fixture answers or generated legal conclusions.
  const topics=[
    [/\b(?:acompanh\w*|onde (?:ver|pesquisar|olhar|consultar))\b.*\b(?:pedido|despacho|inpi|rpi|publicacao|exigencia)\b/,'acompanhar decisões e prazos oficiais RPI despacho',/acompanhar decisoes e prazos oficiais|prova do marco/,'procedimentos'],
    [/\b(?:obrigatori\w*|exig\w*|obrigatoriedade)\b(?=.*(?:cpf|endereco|formulario|cadastro))|\b(?:cpf|endereco)\b(?=.*(?:obrigatori\w*|exig\w*|finalidade|necessidade))/,'princípios finalidade necessidade minimização dados pessoais',/principios e bases legais|finalidade muda/,'lgpd'],
    [/\b(?:proteg\w*|protecao)\b.*\b(?:codigo|programa|software|app|aplicativo)\b/,'proteção autoral e prazo do software programa de computador',/protecao autoral e prazo|protecao e solucao tecnica/,'software'],
    [/\b(?:registr|deposit)\w*\b.*\b(?:marcas?|logotipo|sinal)\b/,'pedido oposição e recurso registro marca',/pedido, oposicao e recurso/,'marcas'],
    [/\b(?:trilha|fonograma|arranjo|podcast|musica)\w*\b(?=.*(?:som|faixa|letra|audio))|\b(?:revisar|licenciar|licenca|uso|permissao)\b.*\b(?:trilha|fonograma|musica)\w*\b/,'música composição fonograma licença',/musica, composicao|musicas e gravacoes|camadas de direitos|musica e fonograma/,'direitos-autorais'],
    [/\b(?:capas?|cartaz|manga|fotografia)\w*\b(?=.*(?:terceir|autoriz|licen|catalog))|\b(?:capas?|cartaz|manga)\w*\b.*\b(?:obra|livro|manga|foto|imagem)\w*\b/,'uso de imagens capas permissões de catálogo',/uso de imagens, textos|conferir as permissoes de um catalogo/,'direitos-autorais'],
    [/\b(?:dados sensiveis|dado sensivel|dados? de saude)\b/,'dados pessoais sensíveis tratamento definição saúde biometria',/dados pessoais e tratamento|bases legais e legitimo interesse/,'lgpd'],
    [/\b(?:transferenc|fornecedor estrangeiro|fora do pais|servidor estrangeiro)\w*\b/,'transferência internacional de dados pessoais condições',/transferencia internacional/,'lgpd'],
    [/\b(?:operador|controlador)\b/,'controlador operador papéis tratamento de dados',/controlador, operador|controlador e operador/,'lgpd'],
    [/\b(?:multa administrativa)\b.*\b(?:reparacao|dano civil|indenizacao)\b|\bdiferenc\w*\b.*\b(?:multa|pena)\b.*\bindeniza\w*\b/,'multa pena indenização reparação diferença',/multa, pena e indenizacao|ato ilicito, dano/,'responsabilidade'],
    [/\b(?:ofensa|calunia|reparacao civil|dano civil)\b/,'responsabilidade reparação dano civil',/ato ilicito, dano/,'responsabilidade'],
    [/\b(?:vic[io]{2}|defeit|reclamac)\w*\b(?=.*(?:digital|consum|compra))/,'compra pela internet reclamação vício consumo',/consumo online|venda pela internet|compras pela internet/,'procedimentos'],
    [/\b(?:logs?|registros? de acesso|ip)\b(?=.*(?:guard|preserv|divulg|retenc|servid|fornec|obrig|quanto|fundamento))/,'registros de conexão acesso guarda logs Marco Civil',/registros de conexao/,'internet'],
    [/\b(?:metodo|tecnica)\b(?=.*(?:patent|ensino|didati|educa))|\bpatentea\w*\b(?=.*(?:metodo|ensino|aula))/,'requisitos patenteabilidade método de ensino LPI art 10',/novidade, atividade|requisitos da patente|o que pode ser patenteado/,'patentes'],
    [/(?:^|\b)(?:link|imbut|embut|incorpor|player|iframe|embed|mapa externo|carrega(?:r|mento))\w*\b(?=.*(?:cookies?|terceir|dados|provedor|servidor|extern|video|antes de clicar))/,'recursos de terceiros privacidade carregamento',/recursos de terceiros e privacidade|cookies, estatisticas/,'internet'],
    [/\b(?:offline|sem rede|sem conexao|instalador|pacote)\b(?=.*(?:incluir|inclus|guard|pacote|foto|autoriz|licen|offline|cat[aá]logo|redistribu|distribu|levado))/,'permissões acervo catálogo pacote offline uso e cópia',/conferir as permissoes de um catalogo|permissoes de um catalogo/,'direitos-autorais'],
    [/\b(?:software|codigo|instalador|programa)\b(?=.*(?:autoria|document|versao|prova|registro))|\b(?:autoria|comprov|document|prova|versao)\w*\b(?=.*(?:software|codigo|instalador|programa))/,'comprovar autoria provas de versão hash software',/provas de versao e cadeia|registro no inpi: e-software/,'software'],
    [/\b(?:licenc|ceder|cessao|vender direitos)\w*\b(?=.*(?:software|programa|codigo|cessao|vender direitos))/,'licença cessão e limites contratos tecnológicos software',/licenca, cessao e limites|licenca, autorizacao e cessao/,'software'],
    [/\b(?:marca|logotipo|sinal)\b(?=.*(?:buscar|busca|pesquis|parecid|classifica|colis))|\b(?:buscar|pesquis|parecid|classifica|colis)\w*\b(?=.*(?:marca|logotipo|sinal))/,'pesquisar marcas busca prévia classificação sinais parecidos',/busca previa e classificacao/,'marcas'],
    [/\b(?:oposic|oposi[cç]|oposic|contest|impugn)\w*\b(?=.*(?:marca|publicacao|pedido|prazo|sinal))/,'pedido oposição recurso de marca publicação prazo',/pedido, oposicao e recurso de marca/,'marcas'],
    [/\b(?:anuidade|pedido de exame)\w*\b(?=.*(?:patente|pagamento|exame|taxa|prazo))/,'pedido de exame e anuidades patente',/pedido de exame e anuidades/,'patentes'],
    [/\b(?:aparencia|forma da|forma do|ornament|decorativ)\w*\b(?=.*(?:protec|proteg|funcao|tecnic|caixa|produto))/,'desenho industrial forma visual função técnica',/desenho industrial/,'marcas'],
    [/\b(?:crianc|adolesc|aluno|menor)\w*\b(?=.*(?:lgpd|escola|dados|guard|colet|aluno|perfil|app))/,'dados de crianças e adolescentes melhor interesse',/dados de criancas e adolescentes/,'lgpd'],
    [/\b(?:ficha|dados|cadastro)\b(?=.*(?:solicit|ped|confirma|acess|corrig))|\b(?:ped|acess|corrig|exerc|solicit)\w*\b(?=.*(?:ficha|dados pessoais|cadastro))/,'direitos do titular acessar confirmação correção',/direitos do titular/,'lgpd'],
    [/\b(?:encarregad|dpo)\w*\b/,'encarregado canal localização contato',/encarregado e canal/,'lgpd'],
    [/\b(?:automatic|automat|algoritm)\w*\b(?=.*(?:decisa|contest|revisa|resultad))|\b(?:decisa|contest|revisa|resultad)\w*\b(?=.*(?:automatic|automat|algoritm))/,'revisão decisões automatizadas critérios e direitos',/decisoes automatizadas/,'lgpd'],
    [/\b(?:dados sensive|dado sensive|dados de saude|biometri)\w*\b/,'dados pessoais sensíveis tratamento definição saúde biometria',/dados pessoais e tratamento|bases legais e legitimo interesse/,'lgpd'],
    [/\b(?:pseudonim|anonim)\w*\b/,'anonimização e pseudonimização possibilidade reversão',/anonimizacao e pseudonimizacao/,'lgpd'],
    [/\b(?:depois que|apos|retenc|descart|conserv|guardar|guardad|ficar)\w*\b(?=.*(?:cadastro|encerr|guardar|dados|conta|apagar))|\b(?:retencao|dados)\b(?=.*(?:encerram|descarte|exclu|conserva))/,'por quanto tempo guardar os dados retenção descarte conservação',/por quanto tempo guardar os dados/,'lgpd'],
    [/\b(?:dominio publico|prazo propr)\w*\b/,'domínio público prazo de proteção edições e traduções',/prazo de protecao, edicoes/,'direitos-autorais'],
    [/\b(?:foto|imagem|texto|livro|trecho)\w*\b(?=.*(?:critica|coment|citac))|\b(?:critica|cita|coment)\w*\b(?=.*(?:foto|imagem|texto|livro|trecho))/,'limites citação exata finalidade crítica trechos',/citacao, ensino|citacao e limites|citacao de/,'direitos-autorais'],
    [/\b(?:dias?-multa|dia multa|pena-multa)\b/,'dia-multa penal pena cálculo faixa',/pena de multa|pena-multa|dia-multa/,'responsabilidade'],
    [/\b(?:multa|sancao)\w*\b(?=.*(?:anpd|lgpd|dados))/,'ANPD multa administrativa LGPD dosimetria educacional limite',/fiscalizacao, sancoes|teto da multa simples|sancao administrativa/,'lgpd']
  ];
  function topicHint(q,context,action){
     for(const [rx,terms,head,domain] of topics)if(rx.test(q))return {terms,head,domain};
     if(q.split(/\s+/).length<=12&&context&&['correct','explain','collect','verify','prove','monitor','time'].includes(action))
       for(const [rx,terms,head,domain] of topics)if(rx.test(q+' '+context))return {terms,head,domain};
     if(context&&/\b(?:cpf|cadastro)\b/.test(context)&&/\b(?:obrigat|exig|informar)\w*\b/.test(q))
      return {terms:'princípios finalidade necessidade minimização dados pessoais CPF',head:/principios e bases legais|finalidade muda/,domain:'lgpd'};
    return null;
  }
  function compose(o,role,rec,cfg,d,category,multiple){
    const annotated={...o,citation:d,kind:role.kind,scope:rec.scope.mode,reason:role.reasons[0],intentReasons:role.reasons};
    const bare=(mode,state,extra={})=>({...annotated,mode,state,records:[],sections:[],evidence:[],...extra});
    if(role.kind==='outside'||rec.scope.mode==='out-of-scope')
      return bare('out-of-scope','outside',{...role.legacyScope,mode:'out-of-scope',state:'outside',reference:role.legacyScope?.reference||role.reference,subject:role.legacyScope?.subject});
    if(role.kind==='unavailable')return bare('unavailable','unavailable',{reference:role.reference});
    if(role.kind==='individual'){
      const factors=['Qual é o ato, o objeto e a data relevante?', 'Que documentos e fatos podem mudar a aplicação da regra?'];
      const context=o.topic?rec.ranked.filter(r=>r.sourceRef||r.sourceRefs?.length||r.sourceArticles?.length).slice(0,1):[];
      return bare('individual','individual',{reference:role.reference,contextRecords:context,missingFacts:factors,
        reasons:['O portal não conhece os documentos e não pode decidir o caso.']});
    }
    const candidates=rec.records.filter(r=>!category||r.category===category);
    const ref=R.describe25({...o,research:d?.historical&&!R.article(o.research)?.historical?o.research+' redação histórica':o.research,
      kind:role.kind,state:rec.scope,records:candidates,citation:d},category);
    if(d?.law&&!d.historical&&(g.SEARCH_INDEX.restrictedAffirmative||[]).includes(d.law+'/'+d.a))
      return bare('unverified-subdivision','unsupported',{device:d,reason:'dispositivo requer consulta ao leitor e ao estado de vigência'});
    if(d||['choose','ambiguous-article'].includes(ref.mode)&&!rec.hint&&
        !(multiple&&(o.topic||o.queryContext)&&(!o.ambiguity||o.queryContext)&&role.kind!=='unknown')){
      return {...annotated,...ref,id:o.id,spans:o.spans,contextSpans:o.contextSpans,topic:o.topic,ambiguity:o.ambiguity,
        reference:role.reference,evidence:ref.records.map(r=>({id:r.id,title:r.title,text:r.summary||r.text,refs:r.sourceRefs??[],role:'literal'}))};
    }
    if(!candidates.length)return bare('none','unsupported',{reasons:['Nenhuma fonte pertinente no acervo.']});
    // Ranking cards remain browseable, but do not grant the reply a supporting citation.
    const shortlist=rec.hint?[...candidates].sort((a,b)=>Number(rec.hint.head.test(R.norm(R.recordBodies.get(R.group(b))?.title||b.title)))-
      Number(rec.hint.head.test(R.norm(R.recordBodies.get(R.group(a))?.title||a.title)))).slice(0,9):candidates.slice(0,9);
    const fn=o.action==='lookup'?(role.kind==='procedure'?'verify':'explain'):o.action==='delete'?'keep':o.action==='license'?'use':o.action==='correct'?'access':
      rec.hint?.head?.source?.includes('pseudonimizacao')?'explain':
      /decisoes automatizadas/.test(rec.hint?.head?.source||'')?'access':o.action;
    const contextual=o.queryContext&&(!o.topic||o.text.split(/\s+/).length<=4)?o.queryContext:'';
    const objective={...annotated,action:fn,topic:rec.hint?.domain||rec.focus?.domain||maps[o.topic]||o.topic,
      text:o.research,requestText:o.text,research:[o.research,contextual||(/principios e bases legais/.test(rec.hint?.head?.source||'')?o.queryContext:'')].filter(Boolean).join(' ')};
    if(E&&cfg.evidence!=='baseline'){
      const reranked=E.rerank(objective,shortlist,{index:evidenceIndex(),expand:false,limit:9,variant:cfg.evidence});
      const reviewed=reranked.map(card=>({card,result:E.verify(objective,card,{index:evidenceIndex(),restrictedAffirmative:g.SEARCH_INDEX.restrictedAffirmative})}));
      const best=reviewed.find(x=>x.result.state==='supported'&&
        (!rec.hint||rec.hint.head.test(R.norm(R.recordBodies.get(R.group(x.card))?.title||x.card.title))))||
        (!rec.hint?reviewed.find(x=>x.result.state==='supported'):null);
      if(best){
        const direct=R.recordBodies.get(best.result.passage?.id);
        const view={...(direct?{...best.card,...direct}:best.card),sourceRefs:best.result.passage.refs};
        return bare('answer','supported',{records:[view],sections:[R.group(view)],
          evidence:[{...best.result.passage,role:'direct',reason:best.result.reason}],reason:best.result.reason});
      }
      // Keep old vetted pathways while testing evidence, but never answer from an
      // explicitly rejected/flagged passage or merely because a plausible card exists.
      const scopedRules=reviewed.find(x=>rec.hint&&rec.hint.head.test(R.norm(R.recordBodies.get(R.group(x.card))?.title||x.card.title))&&
        x.result.passage?.refs?.length&&x.result.signals?.actionOk&&!x.result.signals?.conditionsMissing?.length&&
        !x.result.signals?.focusMissing?.length&&(
          x.result.signals?.objectOk||fn==='monitor'&&/acompanhar decisoes/.test(rec.hint.head.source)||
          /principios e bases legais/.test(rec.hint.head.source)&&/\b(?:cpf|cadastro|formulario)\b/.test(R.norm(o.queryContext||o.text))
        )&&x.result.state!=='restricted');
      if(scopedRules){
        const r=R.recordBodies.get(scopedRules.result.passage.id)||scopedRules.card;
        const shown={...r,sourceRefs:scopedRules.result.passage.refs};
        return bare('answer','supported',{records:[shown],sections:[R.group(shown)],
          evidence:[{...scopedRules.result.passage,role:'direct',reason:'recorte editorial pertinente à ação e aos limites'}],
          reason:'recorte editorial pertinente à ação e aos limites'});
      }
      const selected=reviewed.find(x=>!x.card.parent&&(!rec.hint||rec.hint.head.test(R.norm(x.card.title)))&&
        x.result.state==='context'&&x.result.reason==='insufficient-specific-overlap'&&x.result.signals?.objectOk&&
        x.result.signals?.actionOk&&x.result.signals?.rare?.length>=1&&o.conditions.length===0);
      if(selected){
        const r=selected.card;
        return bare('answer','supported',{records:[r],sections:[R.group(r)],
          evidence:[{id:r.id,parent:R.group(r),title:r.title,text:r.summary,refs:selected.result.passage?.refs||[],role:'direct'}],
          reason:'resumo editorial com correspondência de ação, objeto e fonte'});
      }
      const direct=reviewed.find(x=>x.card.id===ref.records[0]?.id);
      const flagged=reviewed.some(x=>x.result.state==='restricted'&&x.card.id===ref.records[0]?.id);
      if(!flagged&&direct?.result.state!=='restricted'&&ref.mode==='answer'&&
        (ref.records[0].exactTitle||ref.records[0].intent>=.75||ref.records[0].conceptual>=.78||
         rec.hint?.head.test(R.norm(R.recordBodies.get(R.group(ref.records[0]))?.title||ref.records[0].title))&&
         direct?.result.reason==='insufficient-specific-overlap'&&!o.conditions.length)&&
        (ref.records[0].sourceRefs?.length||ref.records[0].sourceArticles?.length||ref.records[0].sourceRef)&&
        role.kind!=='unknown'){
        const r=ref.records[0];
        return bare('answer','supported',{records:[r],sections:[R.group(r)],reason:'vínculo direto com o objeto e referência do acervo',
          evidence:[{id:r.id,parent:R.group(r),title:r.title,text:r.summary||r.text,refs:r.sourceRefs??[],role:'direct'}]});
      }
      return bare('none','unsupported',{candidates,contextRecords:reviewed.filter(x=>x.result.state==='context').map(x=>x.card).slice(0,2),
        reasons:['O catálogo recuperou leituras, mas nenhuma sustentou esta parte com clareza.']});
    }
    return role.kind==='unknown'&&multiple?bare('none','unsupported',{candidates,contextRecords:shortlist.slice(0,1)}):{...annotated,...ref};
  }
  function evaluate(o,cfg,category,multiple,ref){
    const d=literal(o), role=classify(o,cfg,d);
    if(ref&&cfg.guard&&!multiple&&cfg.method!=='bm25'&&
       !['unavailable','individual','outside'].includes(role.kind))role.referencePlan=ref;
    const rec=role.kind==='unavailable'||role.kind==='outside'?{scope:{mode:role.kind==='outside'?'out-of-scope':role.kind},records:[],ranked:[]}:
      role.kind==='individual'?{scope:{mode:role.kind},records:[],ranked:o.topic?R.rank(o.research,4,cfg.method):[]}:
      recover(o,role,cfg,d,multiple);
    const p=compose(o,role,rec,cfg,d,category,multiple);
    return {part:p,records:noAnswers.includes(role.kind)?[]:rec.records};
  }
  function run(input,cfg,category=''){
    const query=String(input??'');
    if(query.length>maxQuery&&!Array.isArray(cfg.review)){
      const safe=Math.min(maxQuery,query.slice(0,maxQuery).search(/\s+\S*$/)>Math.floor(maxQuery*.6)?query.slice(0,maxQuery).search(/\s+\S*$/):maxQuery);
      let cut=safe||maxQuery;
      if(/[\uD800-\uDBFF]/.test(query.charAt(cut-1)))cut--;
      return {query,mode:'over-limit',state:{mode:'over-limit',reasons:['input-limit']},aspects:[],objectives:[],records:[],segments:[],
        unresolved:[{start:0,end:query.length,text:query,reason:'limite de 720 unidades UTF-16'}],
        needsReview:true,continuation:{text:query,initial:query.slice(0,cut),remaining:query.slice(cut),start:0,end:query.length},
        budget:{characters:maxQuery,aspects:maxAspects,remaining:true}};
    }
    if(cfg.guard&&!Array.isArray(cfg.review)&&cap.factual(query)){
      const o=unit(query),role=C.classify(o,{R,variant:cfg.intent,citation:literal(o)}),part={...o,reference:role.reference,kind:'unavailable',state:'unavailable',mode:'unavailable',scope:'unavailable',records:[],sections:[],evidence:[],reason:'O portal não tem acesso a registros ou dados reais.'};
      return {query,mode:'unavailable',state:{mode:'unavailable',reasons:['capability-no-record-access']},aspects:[part],objectives:[part],records:[],segments:[],unresolved:[],needsReview:false,budget:{characters:maxQuery,aspects:maxAspects,remaining:false}};
    }
    const p=Array.isArray(cfg.review)?P.reviewed(query,cfg.review):cfg.split?P.parse(query,{
      strategy:cfg.strat,article:R.article,legacy:q=>R.separateQuery(q)}):{objectives:trim(query)?[unit(query)]:[],segments:[],unresolved:[]};
    const valid=p.objectives.slice(0,maxAspects);
    const over=p.objectives.slice(maxAspects);
    const fallback=Array.isArray(cfg.review)||!cfg.guard||!cfg.split||!valid.length?null:prior.plan(query);
    const whole=cfg.guard&&!Array.isArray(cfg.review)?R.evidenceScope(query,[]):{mode:'none'};
    const shareContext=whole.mode==='out-of-scope'&&valid.length>1&&
      valid.filter(x=>!x.queryContext&&x.inherited?.length===0).length<=1&&valid.every(o=>{
      const x=R.evidenceScope(o.research,[]);
      return x.mode==='out-of-scope'||(!o.topic||['public','procedure'].includes(o.topic))&&
        !topicHint(R.norm(o.research),'' ,o.action);
    });
    const items=valid.map((o,i)=>{
      const preceding=i?C.classify(valid[i-1],{R,variant:'rule',citation:literal(valid[i-1])}):null;
      if(preceding?.kind==='unavailable'&&!P.topicOf(o.text).length&&
        /\b(?:diga|confirme|exiba|abra|mostre|verifique|retorne|resultado|o texto|pelo sistema)\b/.test(R.norm(o.text))&&
        !/\b(?:como|onde|passos|direito|conceito|lei)\b/.test(R.norm(o.text))){
        return {records:[],part:{...o,kind:'unavailable',mode:'unavailable',state:'unavailable',scope:'unavailable',
          reason:'continuação do pedido por registro concreto',reference:preceding.reference,records:[],evidence:[]}};
      }
      if((o.research+' '+(o.queryContext||'')).length>maxQuery&&o.provenance==='review'){
        return {records:[],part:{...o,mode:'budget',state:'budget',reason:'parte editada acima de 720 unidades UTF-16',records:[],evidence:[]}};
      }
      if(shareContext){
        const x={...o,scope:'out-of-scope',kind:'outside',mode:'out-of-scope',state:'outside',records:[],sections:[],evidence:[],
          reason:'contexto compartilhado fora do acervo',reference:whole.reference,subject:whole.subject};
        return {records:[],part:x};
      }
      return evaluate(o,cfg,category,valid.length>1,fallback);
    });
    const aspects=items.map(x=>x.part), nParts=aspects.length;
    const unresolved=[...p.unresolved];
    for(const o of over)unresolved.push({text:o.text,start:o.start,end:o.end,reason:'objetivo além do limite desta rodada',id:o.id});
    unresolved.sort((a,b)=>(a.start??Infinity)-(b.start??Infinity));
    const overflow=p.objectives.length>maxAspects;
    // Use the original tail for continuation. Manual rows have no fabricated offsets.
    const start=overflow?over[0].start:unresolved[0]?.start;
    const continuation=(overflow||unresolved.length)?{
      text:Number.isInteger(start)?query.slice(start):unresolved.map(x=>x.text).join('\n'),
      start:start??null,end:Number.isInteger(start)?query.length:null,
      review:overflow?over.map(o=>({text:o.label,context:o.queryContext||''})):[]}:null;
    if(overflow)aspects.push({id:'budget',mode:'budget',state:'budget',label:continuation?.text,text:continuation?.text,
      start:continuation?.start,end:continuation?.end,spans:[],records:[],reason:'até oito objetivos por rodada',inherited:[],conditions:[]});
    const merged=new Map();
    for(let i=0;i<limit&&merged.size<limit;i++)for(const x of items){
      const r=x.records[i];if(r&&!merged.has(R.group(r)))merged.set(R.group(r),r);
    }
    let records=nParts===1?items[0].records:[...merged.values()].slice(0,limit);
    // When all requested operations are educational, give the historical
    // retriever one additional vote. It must not add cards for blocked aspects.
    const cleanScope=aspects.length>1&&aspects.every(x=>!['outside','unavailable','individual','budget'].includes(x.state));
    if(cleanScope&&fallback?.records?.length){
      records=rrf([[fallback.records,.94],[records,1]]).slice(0,limit);
    }
    const allSame=nParts>1&&aspects.every(a=>a.state===aspects[0].state);
    const rootLimit=allSame&&['outside','unavailable','individual'].includes(aspects[0].state);
    const mode=rootLimit?(aspects[0].state==='outside'?'out-of-scope':aspects[0].state):
      nParts>1||overflow?'compound':nParts?aspects[0].scope||aspects[0].mode:'none';
    const ambiguous=aspects.some(x=>x.state==='ambiguous'||x.ambiguity);
    const needsReview=Boolean(unresolved.length||ambiguous||aspects.some(x=>x.state==='budget')||
      !Array.isArray(cfg.review)&&(nParts>=3||nParts>=2&&aspects.some(x=>x.state==='unsupported')));
    return {query,mode,state:{mode,reasons:[nParts>1?'distinct-objectives':'policy-and-evidence']},records,
      aspects,objectives:aspects,segments:p.segments,unresolved,needsReview,continuation,
      budget:{characters:maxQuery,aspects:maxAspects,remaining:Boolean(overflow||items.some(x=>x.part.state==='budget'))}};
  }
  let lastQ,lastMode,lastPlan;
  function plan(q,v='hybrid'){
    if(v==='v25')return cap.factual(q)||run(q,config('hybrid')).aspects.some(a=>a.state==='unavailable')?run(q,config('hybrid')):prior.plan(q);
    if(typeof v==='object')return run(q,config(v),v?.selected||'');
    const value=String(q??'');
    if(value===lastQ&&v===lastMode)return lastPlan;
    lastPlan=run(value,config(v));lastQ=value;lastMode=v;
    return lastPlan;
  }
  function explain(q,records,category='',split=true,v='hybrid'){
    if(v==='v25'){const p=plan(q,v);if(p.aspects?.some(a=>a.state==='unavailable'))return p.aspects.length>1?{mode:'compound',records:p.aspects.flatMap(a=>a.records||[]),aspects:p.aspects}:p.aspects[0];return prior.explain(q,records,category,split);}
    const p=category||!split?run(q,config(split?v:'no-segmentation'),category):plan(q,v);
    if(p.aspects.length>1)return {mode:'compound',records:p.aspects.flatMap(x=>x.records),aspects:p.aspects,
      needsReview:p.needsReview,unresolved:p.unresolved};
    return p.aspects[0]||{mode:p.mode,records:[],unresolved:p.unresolved};
  }
  function suggest(q){
    const text=trim(q);
    if(!text||text.length>maxSuggest||cap.factual(text))return [];
    const o=unit(text), role=classify(o,config('hybrid'),literal(o));
    if(['individual','unavailable','outside'].includes(role.kind))return [];
    return prior.suggest(text);
  }
  g.LocalSearch=Object.freeze({...prior,plan,explain,suggest,search:q=>plan(q).records,parts:q=>plan(q).aspects.map(x=>x.label),
    citations:q=>{const p=plan(q),fresh=p.aspects.map(x=>x.citation).filter(Boolean),old=prior.citations(q);
      const key=d=>[d.law||'',d.a,d.locator||'',Boolean(d.historical)].join('/');
      if(old.length>fresh.length||old.filter(x=>x.law).length>fresh.filter(x=>x.law).length)return old;
      return [...new Map(fresh.map(x=>[key(x),x])).values()];},
    variant:(q,name,num=limit)=>plan(q,name).records.slice(0,num),assess:(q,v)=>plan(q,v).state,
    study:Object.freeze({interpret:(q,v='hybrid')=>P.parse(String(q??''),{strategy:config(v).strat,article:R.article,legacy:R.separateQuery}),
      classify: (o,v='hybrid')=>classify(o,config(v),literal(o)),
verify:(o,card,opts={})=>E?.verify(o,card,{index:evidenceIndex(),...opts})})});
  delete g.Search26Planner; delete g.Search26Policy; delete g.__LeiReference;
})(typeof window==='undefined'?globalThis:window);
