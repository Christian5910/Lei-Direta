/* Lei Direta 2.6 — recuperação e verificação editorial separadas, sem rede. */
(function(g,f){
  const api=f();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.Search26Evidence=api;
})(typeof window==='object'?window:globalThis,()=>{
  'use strict';
  const plain=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z\d]+/g,' ').trim();
  const stop=new Set('a o as os e ou no na nos nas seu sua seus suas meu minha meus minhas nosso nossa de des das da do dos um uma que qual quais como saber sobre fazer ter por para pelo pela com preciso posso dever deve nao sem mesmo apenas so pode posso meu minha ate tudo isso esse essa nestes nesse nesta foi forem foram primeiro segundo tambem quando depois antes levar caso quais entre pela entao esta este outro outra sempre ainda exist algum tipo'.split(' '));
  const generic=new Set('assunto guia projeto servico documento coisa pessoa empresa regra informacao prazo regra geral lei direito criterios condicao procedimento processo pedido prazo ato ver verificar aplicavel informar consta precisa pode possivel registro'.split(' '));
  const word=x=>x.endsWith('coes')&&x.length>6?x.slice(0,-3)+'ao':x.endsWith('oes')&&x.length>5?x.slice(0,-3)+'ao':x.length>4&&x.endsWith('s')?x.slice(0,-1):x;
  const toksPlain=s=>s.split(' ').filter(x=>x.length>2&&!stop.has(x)).map(word);
  const toks=s=>toksPlain(plain(s));
  const join=(...parts)=>parts.filter(Boolean).join(' ');
  const asArray=x=>Array.isArray(x)?x:x==null?[]:[x];
  const cueText=x=>typeof x==='object'&&x!==null ? x.text??x.label??x.name??x.value??x.term??x.id??'' : String(x??'');
  const each=(x)=>asArray(x).map(cueText).join(' ');
  const ids=r=>r.parent||r.id;

  // Broad object families. They are features, not proof or accept latches.
  const families={
    privacy:/\b(?:lgpd|anpd|privacidade|tratamento de dados|dados pessoais?|titular de dados|controlador|encarregado|dpo|cadastro(?:s)?|consentimento|titulares|anonimi\w*|pseudonimi\w*|biometri\w*|dados sensiveis|banco de dados|incidente de seguranca)\b/,
    copyright:/\b(?:direitos? autora\w*|lda|obras? intelectua\w*|capa(?:s)?|ilustra\w*|imagens?|fotos?|fotografi\w*|musica\w*|fonogra\w*|podcast\w*|livros?|texto autoral|e book|ebook|video\w*|licen[cs]a autoral|criacao artistica)\b/,
    software:/\b(?:softwares?|codigo fonte|codigo(?:s)? de programa\w*|program[aa]s? de computador|aplicativ\w*|app\b|desenvolvedor|dependencia(?:s)?|bibliotecas? de codigo|repositorio|inpi software)\b/,
    patent:/\b(?:patente(?:s)?|patentea\w*|invent\w*|inova\w*|novidade tecnica|modelo(?:s)? de utilidade|anuidade(?:s)?|reivindica\w*|solucao tecnica|exame da patente)\b/,
    trademark:/\b(?:marcas?|marca figurativa|logotip\w*|logos?|sinal distintivo|classificacao de nice|caducidade de marca|certificado de marca|classe de marca)\b/,
    design:/\b(?:desenho industrial|forma ornamental|aparencia ornamental|forma visual|design industrial|configuracao ornamental)\b/,
    geo:/\b(?:indicac\w* geograf\w*|denominacao de origem|indicacao de procedencia)\b/,
    government:/\b(?:lai|fala br|lei de acesso a informacao|informacao publica|transparencia publica|habeas data|ouvidoria|sic)\b/,
    consumer:/\b(?:cdc|consumidor\w*|arrependimento|reembolso|loja online|comercio eletronico|vicio de produto)\b/,
    minors:/\b(?:eca(?: digital)?|crianca(?:s)?|adolescente(?:s)?|menores?|infancia|aferi\w* de idade|faixa etaria|melhor interesse)\b/,
    online:/\b(?:marco civil|aplicacao de internet|provedor\w*|embed\w*|player\w*|incorporad\w*|cookies?|logs?|registros? de conexao|redes sociais|plataforma digital)\b/,
    criminal:/\b(?:dia(?:s)? multa|codigo penal|pena criminal|crime de software|detencao|reclusao|dosimetria penal|juiz criminal)\b/,
    damages:/\b(?:indeniza\w*|dano civil|reparacao civil|lucros? cessantes?|perdas e danos)\b/,
  };
  const fineObjects={
    dataRights:/\b(?:titular\w*|meus? dados|corrig\w*|eliminacao|anonimizacao|retificacao|portabilidade|tratados? sobre mim)\b/,
    processing:/\b(?:coleta\w*|tratamento|dados? sensiveis|base legal|finalidade|cpf|cadastro|consentimento|necessidade)\b/,
    incident:/\b(?:incidente\w*|vazamento\w*|falha de seguranca|exposicao de dados|aviso aos titulares)\b/,
    childData:/\b(?:criancas?|adolescentes?|menores?|infantil|jovens)\b/,
    ageCheck:/\b(?:aferi\w*|faixa etaria|data de nascimento|declaracao de idade)\b/,
    credit:/\b(?:autoria|autor\w*|titularidade|contratant\w*|colabora\w*|empre[gq]ad\w*|encomend\w*)\b/,
    version:/\b(?:versao|versoes|hash|arquivo exato|historico de alteracao|codigo entregue|resumo digital|commit\w*)\b/,
    permissions:/\b(?:licen[cs]\w*|permiss\w*|autoriza\w*|cessao|reprodu\w*|redistribu\w*)\b/,
    footage:/\b(?:musica\w*|trilha\w*|fonograma\w*|composicao|arranjo|audio\w*|podcast\w*)\b/,
    reuse:/\b(?:citat\w*|citac\w*|citar|trechos?|pequeno trecho|parodia|parafrase|excecao autoral|uso privado)\b/,
    hosting:/\b(?:provedor\w*|hosped\w*|servidor\w*|armazen\w*|anotacao local|cache)\b/,
    link:/\b(?:link\w*|apontar|hiperlink\w*|incorpora\w*|embed\w*|player\w*)\b/,
    transfer:/\b(?:transferencia internacional|exterior|estrangeir\w*|europa|clausula padrao|outro pais|fora do pais)\b/,
    applied:/\b(?:licenciamento|concess\w*|defer\w*|indefer\w*|deposit\w*|protocol\w*|despach\w*)\b/,
    price:/\b(?:taxa\w*|retribuicao|custo\w*|valor\w*|gru|codigo de servico|cust\w*|tabela de retri\w*)\b/,
    approval:/\b(?:condic\w*|requisit\w*|pode registrar|registravel|impediment\w*|vedad\w*|classe|registro valido|validade)\b/,
    protocol:/\b(?:andamento|acompanh\w*|rpi|revista da propriedade industrial|notificac\w*|edicao da revista|consulta de processo)\b/,
    novelty:/\b(?:novidade|atividade inventiva|originalidade|modelo de utilidade|estado da tecnica|divulga\w* antes|metodo educacional)\b/,
    remedies:/\b(?:oposi\w*|nulidade|exigencia\w*|caducidade|contest\w*|defesa|recurs\w*|indeferimento)\b/,
    fine:/\b(?:multa\w*|sanc\w*|pena\w*|faturamento|indeniza\w*|tiragem|teto)\b/,
    publicAccess:/\b(?:lai|pedido de informacao|info\w* publica|negativa|omiss\w*|fala br|habeas data)\b/,
    calendar:/\b(?:prazo\w*|quando|validade|vigora\w*|venc\w*|dias?|semana(?:s)?|meses|ano(?:s)?|periodo)\b/
  };
  const actions={
    understand:/\b(?:explic\w*|conceito|diferenc\w*|o que e|criteri\w*|adequacao|defin\w*|requisit\w*)\b/,
    protect:/\b(?:proteg\w*|protecao|restric\w*|patentea\w*|direito de autor|direitos autorais|titulo)\b/,
    register:/\b(?:registr\w*|deposit\w*|pedido de registro|requer\w*|registro|aferir)\b/,
    monitor:/\b(?:acompanh\w*|andamento|despach\w*|rpi|notificac\w*|publicacao oficial|consult\w* processo|fases? do processo|situacao do pedido)\b/,
    compare:/\b(?:compar\w*|alternativ\w*|diferen\w*|disting\w*|separa\w*|distint\w*)\b/,
    use:/\b(?:usa\w*|uso\w*|usos?|incorpora\w*|embed\w*|reprodu\w*|republic\w*|publica\w*|distribu\w*|compartilha\w*|licenci\w*|link\w*|cit\w*|permiss\w*|autoriza\w*)\b/,
    collect:/\b(?:colet\w*|cadastr\w*|minimi\w*|trata\w*|guardar|retencao|recolh\w*|formulario)\b/,
    prove:/\b(?:prov\w*|comprov\w*|registros? de versao|termo de entrega|historico|autoria|hash|identific\w*|demonstr\w*|document\w*|evidencias?)\b/,
    appeal:/\b(?:contest\w*|recur\w*|impugn\w*|opos\w*|anular|nulidade|caducidade|defes\w*)\b/,
    calculate:/\b(?:calcu\w*|taxa\w*|retribuicao|orcament\w*|simul\w*|valores|valor|custo\w*|quanto|teto|multa)\b/,
    access:/\b(?:acess\w*|corrig\w*|ped\w*|solicita\w*|portabili\w*|elimin\w*|exer\w*|retific\w*|confirmacao|titular)\b/,
    time:/\b(?:prazo\w*|quando|vigencia|periodo|anos|meses|dias|venc\w*|data de inicio|cronograma|a partir de|marco)\b/,
    verify:/\b(?:confer\w*|comprov\w*|veja|verific\w*|chec\w*|examin\w*|cotej\w*|avali\w*|consult\w*)\b/,
    notify:/\b(?:notifi\w*|comunic\w*|orienta\w*|aviso\w*|avisa\w*|incidente\w*|denun\w*|remocao)\b/,
    keep:/\b(?:conserv\w*|retencao|guard\w*|delete\w*|descart\w*|apag\w*|elimin\w*|preserv\w*|retem|armazen\w*)\b/,
    renew:/\b(?:renov\w*|prorrog\w*|manutencao|anuidade|suspens\w*|desarquiva\w*)\b/,
  };
  const alias={
    explain:'understand',normative:'understand',norma:'understand',understanding:'understand',
    procedimento:'verify',procedure:'verify',plan:'verify',orientation:'verify',
    simular:'calculate',simulate:'calculate',simulation:'calculate',cost:'calculate',budget:'calculate',
    protection:'protect',registro:'register',registration:'register',file:'register',check:'verify',
    request:'access',edit:'verify',track:'monitor',follow:'monitor',prove:'prove'
  };
  const groups=[
   ['storage-limited',/\b(?:sem (?:guardar|armazenar|copiar|hospedar|salvar)|s[oó] por link|apenas (?:por )?link|somente (?:por )?link|link sem|nao (?:guardo|guarda|armazena|armazeno|copio|hospedo)|sem grava[cç])/,/\b(?:link|arquivo|copia|hosped\w*|local|servidor|extern\w*|armazen\w*)\b/],
   ['minor',/\b(?:criancas?|menores?|adolescentes?)\b/,/\b(?:criancas?|menores?|adolescentes?|infancia|melhor interesse|eca digital)\b/],
   ['third-party',/\b(?:de terceiros?|alheia[os]?|de outra(?: pessoa| empresa)|de um terceiro|fornecedor externo)\b/,/\b(?:terceir\w*|titular\w*|autor\w*|licen\w*|permiss\w*|fornecedor\w*|extern\w*|outr\w* (?:site|pesso\w*|servic\w*|autor\w*))\b/],
   ['international',/\b(?:fora do pais|exterior|estrangeir\w*|outro pais|internaciona\w*|uniao europeia)\b/,/\b(?:internaciona\w*|exterior|estrangeir\w*|pais|transferencia|adequacao)\b/],
   ['small-agent',/\b(?:pequeno porte|microempresa|startup|agente pequeno)\b/,/\b(?:pequeno porte|microempresa|startup|simplific\w*|prazo em dobro)\b/],
   ['private-basis',/\b(?:dados? sensiveis|biometr\w*|dado de saude)\b/,/\b(?:sensiv\w*|saude|biometr\w*|art 11|categorias)\b/],
   ['non-commercial',/\b(?:sem fins? lucrativos?|nao comercial|sem cobrar|gratuit\w*|sem lucro)\b/,/\b(?:gratuit\w*|lucro|economi\w*|comercial|nonprofit|fins)\b/],
   ['event-lapse',/\b(?:fora do prazo|apos o vencimento|depois de vencer|arquiv\w*|reincidencia)\b/,/\b(?:venc\w*|adicional|meses seguintes|restaur\w*|arquiv\w*|reincidencia|excepc\w*)\b/],
  ];
  // These are legal events/objects, not a list of prompts. When a query names the
  // event, evidence must mention the same event rather than only the broader domain.
  const focal=[
    ['opposition',/\boposi\w*\b/,/\boposi\w*\b/],
    ['renewal',/\b(?:renov\w*|prorroga\w*|decenio)\b/,/\b(?:renov\w*|prorroga\w*|decenio)\b/],
    ['annuity',/\banuidad\w*\b/,/\b(?:anuidad\w*|retribuicao anual|terceiro ano)\b/],
    ['patent-examination',/\b(?:exame (?:d[aoe] )?(?:patente|pedido|invent\w*)|requerer (?:o )?exame)\b/,/\b(?:exame|36 meses)\b/],
    ['administrative-invalidity',/\b(?:nulidade|invalidade)\b/,/\b(?:nulidade|invalidade|invalido)\b/],
    ['publication-notice',/\b(?:intimacao|publicacao na rpi|edicao da revista)\b/,/\b(?:intim\w*|publica\w*|revista|rpi)\b/],
    ['retention',/\b(?:descart\w*|retencao|quanto (?:tempo )?(?:guardar|conservar))\b/,/\b(?:descart\w*|retencao|conserv\w*|preserv\w*|guardar)\b/],
    ['correction',/\b(?:corrig\w*|retifica\w*)\b/,/\b(?:correcao|corrig\w*|retifica\w*|inexat\w*|desatualiz\w*)\b/],
    ['version',/\b(?:versoes|versao|hash|arquivo exato)\b/,/\b(?:versoes|versao|hash|arquivo exato|historico|entrega)\b/],
  ];
  const blockedKinds=new Set(['unavailable','indisponivel','lookup','outside','out-of-scope','fora-do-escopo','budget','over-limit','ambiguous','choose','historical','historical-device','unverified-subdivision','missing-device','not-in-corpus']);
  const localTopic={'lgpd':'privacy','direitos autorais':'copyright','direitos-autorais':'copyright','patentes':'patent','marcas':'trademark','software':'software','eca digital':'minors','marco civil':'online','lai':'government'};
  const companion={
    privacy:new Set(['minors','online','consumer','government']),copyright:new Set(['software','online']),software:new Set(['copyright','patent']),
    patent:new Set(['software','design']),trademark:new Set(['design','geo']),design:new Set(['trademark','patent']),
    minors:new Set(['privacy','online']),online:new Set(['copyright','privacy','minors']),
    government:new Set(['privacy']),consumer:new Set(['privacy']),geo:new Set(['trademark']),criminal:new Set(['damages']),damages:new Set(['criminal']),
  };
  const detect=(map,text)=>Object.keys(map).filter(k=>map[k].test(text));
  const overlap=(A,B)=>A.filter(a=>B.includes(a));
  const uniq=x=>[...new Set(x)];
  const simplifyKey=x=>plain(x).replace(/ /g,'-');
  const asRow=x=>x?.record??x?.doc??x;
  function cue(objective){
    const x=typeof objective==='string'?{text:objective}:objective??{};
    const own=cueText(x.text??x.original??x.query), context=cueText(x.research??'');
    const labels=[each(x.topic),each(x.object)].filter(Boolean).join(' ');
    const text=plain([own,context===own?'':context,labels].filter(Boolean).join(' '));
    const explicit=plain(own||context);
    const source=[...detect(families,explicit),...detect(families,plain(labels)),...detect(families,text)];
    for(const topic of asArray(x.topic).map(cueText))if(localTopic[plain(topic)])source.push(localTopic[plain(topic)]);
    const conditionText=plain([own,...asArray(x.conditions).map(cueText)].join(' '));
    let action=plain(x.action);
    action=alias[action]??action;
    if(!(action in actions))action='';
    const cues=detect(actions,explicit).filter(a=>a!=='understand');
    // The explicit question-word pattern narrows the task rather than making every
    // legal noun required; e.g. “quanto custa registrar” expects cost evidence.
    let decisive=action;
    if(/^quanto (?:custa|fica|pago)|\b(?:tabela de retribuicao|codigo de servico)\b/.test(explicit))decisive='calculate';
    else if(/^em quanto tempo|^qual (?:e )?(?:o |a )?(?:prazo|limite de tempo|validade)|\bquantos (?:dias|meses|anos)\b/.test(explicit))decisive='time';
    else if(/\b(?:comprov\w*|prov\w*) (?:a |minha )?(?:autoria|titularidade|versao)\b/.test(explicit))decisive='prove';
    else if(/\bcomo (?:eu )?(?:acompanho|acompanhar|monitorar)\b/.test(explicit))decisive='monitor';
    const strong=uniq([...detect(families,explicit),...detect(families,plain(labels))]);
    if(!strong.length&&source.length)strong.push(source[0]);
    return {own,text,explicit,source:uniq(source),strong,fine:detect(fineObjects,text),allActions:uniq([decisive,...cues].filter(Boolean)),focus:focal.filter(([,rx])=>rx.test(explicit)),
      action:decisive,requirements:groups.filter(([,rx])=>rx.test(conditionText)),conditionText,words:uniq(toks(text)),
      state:simplifyKey(x.state??x.kind??''),kind:simplifyKey(x.kind??''),declared:simplifyKey(x.action),reference:x.reference??x.citation};
  }
  function normalizeRefs(card){
    const raw=card.sourceRefs??(card.sourceRef?[card.sourceRef]:[]);
    return asArray(raw).map(x=>({source:String(x?.source??''),article:String(x?.article??''),locator:x?.locator??card.part,
       ...(x?.url?{url:x.url}:card.sourceURL?{url:card.sourceURL}:{})}))
      .filter(x=>/^[a-z][a-z0-9_]*$/.test(x.source)&&(!x.article||/^\d+(?:-[a-z])?$/.test(x.article)));
  }
  function counts(items){
    const m=new Map();for(const t of items)m.set(t,(m.get(t)||0)+1);return m;
  }
  function meta(card,parents){
    const parent=parents?.get(ids(card));
    const topic=plain([card.title,card.aliases,parent?.title??'',card.page??''].filter(Boolean).join(' '));
    const focus=plain([card.title,card.kind==='device'?'':card.aliases].join(' '));
    const body=plain(card.summary||card.text||'');
    const short=join(focus,body);
    const leaf=join(plain(card.title),body);
    const text=join(topic,(card.text||card.summary)===card.summary?body:plain(card.text));
    const topicWords=toksPlain(topic);
    const fullWords=toksPlain(text);
    const key=counts([...topicWords,...topicWords,...toksPlain(card.summary?body:'')]);
    const full=counts(fullWords);
    const lead=counts(toksPlain(short));
    const refs=normalizeRefs(card);
    const proof= Boolean(refs.length&&((card.kind==='section'&&card.parent)||(card.kind==='device'&&card.editorialState==='verified-device'||card.editorialState==='reviewed-summary')));
    return {card,group:ids(card),topic,focus,body,short,leaf,text,key,full,lead,refs,proof,length:Math.max(1,fullWords.length),
      strong:detect(families,focus),family:uniq([...detect(families,focus),...detect(families,body),...detect(families,topic)]),
      ownFamily:detect(families,leaf),fine:detect(fineObjects,short),actions:detect(actions,short)};
  }
  function prepare(records){
    const all=asArray(records).filter(r=>r?.id),parents=new Map(all.filter(r=>!r.parent).map(r=>[r.id,r]));
    const byId=new Map(),byGroup=new Map(),df=new Map(),evidence=[];
    for(const r of all){
      const m=meta(r,parents);byId.set(r.id,m);
      if(!byGroup.has(m.group))byGroup.set(m.group,[]);byGroup.get(m.group).push(m);
      if(m.proof)evidence.push(m);
      for(const word of m.full.keys())df.set(word,(df.get(word)||0)+1);
    }
    const avg=all.length?[...byId.values()].reduce((n,r)=>n+r.length,0)/all.length:1;
    const rarity=t=>Math.log(1+(all.length-(df.get(t)||0)+.5)/((df.get(t)||0)+.5));
    return {byId,byGroup,parents,evidence,df,avg,rarity};
  }
  function check(q,m,index){
    const want=q.strong.length?q.strong:q.source;
    const domain=overlap(want,m.ownFamily);
    const maybe=overlap(want,m.family);
    const bridging=want.filter(x=>m.ownFamily.some(y=>companion[x]?.has(y)));
    const fine=overlap(q.fine,m.fine);
    const required=q.requirements.filter(([,,rx])=>!rx.test(m.leaf)).map(x=>x[0]);
    const absentFocus=q.focus.filter(([,,rx])=>!rx.test(m.leaf)).map(x=>x[0]);
    const actions=overlap(q.allActions,m.actions);
    let actionOk=!q.action||q.action==='understand'||m.actions.includes(q.action);
    if(q.action==='verify'&&(m.actions.includes('monitor')||m.actions.includes('prove')||m.actions.includes('understand')))actionOk=true;
    if(q.action==='prove'&&m.fine.includes('version')&&/\b(?:historico|document|entrega|contribui)\w*\b/.test(m.leaf))actionOk=true;
    if(q.action==='protect'&&(m.actions.includes('register')||m.actions.includes('compare')))actionOk=true;
    if(q.action==='compare'&&!actionOk&&m.actions.includes('understand'))actionOk=true;
    const overlapTerms=q.words.filter(t=>m.lead.has(t)&&!generic.has(t)&&!/^\d+$/.test(t));
    const rarer=overlapTerms.filter(t=>(index?.df.get(t)||1) <= ((index?.byId.size||220)*.19));
    const parentProof=maybe.length>0&&(fine.length>0||q.action==='prove'&&m.fine.includes('version'))&&(rarer.length>0||q.action==='prove');
    const objectOk=want.length?domain.length>0||parentProof||(!m.ownFamily.length&&maybe.length>0&&rarer.length>0)
      ||(bridging.length>0&&fine.length>0&&rarer.length>=2):fine.length>0&&rarer.length>=1||rarer.length>=2;
    return {domain,maybe,bridging,fine,conditionsMissing:required,focusMissing:absentFocus,parentProof,actions,actionOk,objectOk,terms:overlapTerms,rare:rarer};
  }
  function scoring(q,m,index){
    const x=check(q,m,index);
    let lexical=0, lead=0;
    for(const w of q.words){
      const idf=index?.rarity(w)??1;
      const f=m.full.get(w)||0;const h=m.lead.get(w)||0;const k=m.key.get(w)||0;
      if(f)lexical+=idf*(f*2.25)/(f+1.25*(.68+.32*m.length/(index?.avg||72)));
      if(h||k)lead+=idf*((Math.min(h,3)*.7)+(Math.min(k,4)*.24));
    }
    const qTitle=plain(m.card.title), exact=q.explicit===qTitle||q.explicit.length>7&&(' '+qTitle+' ').includes(' '+q.explicit+' ');
    const quality=Math.min(x.domain.length,2)*.25+(x.objectOk ? .18 : 0)+Math.min(x.fine.length,4)*.065
      +Math.min(x.actions.length,3)*.06+(x.actionOk ? .085 : 0)+(m.proof ? .07 : 0)+(exact ? .19 : 0)
      -(x.conditionsMissing.length*.18)-(x.focusMissing.length*.24)-(q.strong.length&&!x.domain.length&&!x.maybe.length?.29:0);
    return {lexical,lead,quality,signals:x};
  }
  function rerank(objective,cards,opts={}){
    const {index,variant='fusion',expand=false}=opts;
    const q=cue(objective);
    if(blockedKinds.has(q.state)||blockedKinds.has(q.kind)||q.declared==='lookup')return [];
    const base=asArray(cards).map(asRow).filter(x=>x?.id);
    const limit=Number.isInteger(opts.limit)&&opts.limit>=0?opts.limit:base.length;
    if(!limit)return [];
    if(variant==='baseline'||!q.words.length)return base.slice(0,limit);
    const list=base.map((r,i)=>({r,i,m:index?.byId.get(r.id)??meta(r)}));
    const occupied=new Set(base.map(r=>r.id));
    if(expand&&index&&(q.strong.length||q.fine.length>=2)){
      const additions=[];
      for(const m of index.evidence){
        if(occupied.has(m.card.id))continue;
        const ss=scoring(q,m,index);const d=ss.signals;
        if(d.objectOk&&d.actionOk&&!d.conditionsMissing.length&&!d.focusMissing.length&&(d.rare.length>=2||d.rare.length>=1&&d.fine.length>0)&&ss.lead>0)
          additions.push({r:m.card,i:base.length+index.evidence.indexOf(m),m,ss});
      }
      additions.sort((a,b)=>b.ss.lead+b.ss.quality-a.ss.lead-a.ss.quality||a.i-b.i);
      list.push(...additions.slice(0,opts.expansionLimit??5));
    }
    for(const x of list)x.ss??=scoring(q,x.m,index);
    const sortedBy=f=>[...list].sort((a,b)=>f(b)-f(a)||a.i-b.i);
    const orders=[sortedBy(x=>x.ss.lexical),sortedBy(x=>x.ss.lead),sortedBy(x=>x.ss.quality+Math.log1p(x.ss.lead)*.11)];
    const rk=orders.map(rows=>new Map(rows.map((x,i)=>[x.r.id,i])));
    const policy={passage:[.61,0,.39,0],fusion:[.61,.14,.15,.1],concept:[.62,0,0,.38]};
    const mix=policy[variant]??policy.fusion;
    const score=x=>{
      const prev=x.i<base.length?1/(10+x.i):0.014;
      return mix[0]*prev + mix[1]/(10+rk[0].get(x.r.id))+mix[2]/(10+rk[1].get(x.r.id))+mix[3]/(10+rk[2].get(x.r.id));
    };
    return sortedBy(score).slice(0,limit).map(x=>x.r);
  }
  function restrictionSet(x){return x instanceof Set?x:new Set(asArray(x));}
  function legalKey(r){return r.article?r.source+'/'+r.article:'';}
  function findRef(q,pass,r){
    const d=q.reference;
    if(!d||!(d.law??d.source)||!(d.article??d.a??d.num))return true;
    const law=d.law??d.source, art=String(d.article??d.a??d.num).toLowerCase();
    if(r.source!==law||r.article!==art)return false;
    if(d.historical||d.status==='historical')return false;
    const locator=cueText(d.locator??d.part??'');
    if(!locator)return true;
    const fixed=s=>plain(String(s??'').replace(/§+/g,' paragrafo '));
    const requested=fixed(locator);
    return Boolean(requested)&&(' '+fixed(r.locator)+' ').includes(' '+requested+' ');
  }
  function verify(objective,card,opts={}){
    const q=cue(objective), r=asRow(card);
    const base={state:'missing-evidence',reason:'no-candidate',passage:null,signals:null};
    if(!r?.id)return base;
    if(blockedKinds.has(q.state)||blockedKinds.has(q.kind)||q.declared==='lookup')return {...base,state:'restricted',reason:'objective-outside-affirmative'};
    if((q.state==='individual'||q.kind==='individual'||q.declared==='decide')&&!opts.conditional)
      return {...base,state:'restricted',reason:'individual-not-decided-by-acervo'};
    const index=opts.index, restricted=restrictionSet(opts.restrictedAffirmative), passageList=[];
    const item=index?.byId.get(r.id)??meta(r);
    if(item.proof)passageList.push(item);
    else for(const p of index?.byGroup.get(item.group)??[])if(p.proof)passageList.push(p);
    const best=[];
    for(const p of passageList){
      const s=scoring(q,p,index);const x=s.signals;
      const exact=q.reference&&(q.reference.law??q.reference.source)&&(q.reference.article??q.reference.a??q.reference.num);
      const refs=p.refs.filter(s=>findRef(q,p,s));
      const allowed=refs.filter(x=>!restricted.has(legalKey(x)));
      const passage={id:p.card.id,parent:p.group,title:p.card.title,text:p.card.summary||p.card.text,refs:allowed};
      let state='context',reason='insufficient-specific-overlap';
      if(!refs.length&&exact){state='missing-evidence';reason='unverified-reference-or-subdivision';}
      else if(!allowed.length){state='restricted';reason='only-restricted-source';}
      else if(x.conditionsMissing.length){reason='condition-not-covered';}
      else if(x.focusMissing.length){reason='different-legal-event';}
      else if(!x.objectOk&&!exact){reason='different-object';}
      else if(!x.actionOk&&!exact){reason='different-action';}
      else if(exact||x.rare.length>=2||x.rare.length>=1&&x.fine.length>0
        ||x.domain.length>0&&x.fine.length>=2&&x.actions.length>0
        ||q.action==='prove'&&x.parentProof&&p.fine.includes('version')){
        state='supported';reason=exact?'reviewed-exact-reference':'editorial-passage-with-action-object-conditions';
      }
      best.push({state,reason,passage,signals:x,value:s.lead*.19+s.quality,
        sourceScope:allowed.length<refs.length?'restricted-references-omitted':'reviewed-passage'});
    }
    best.sort((a,b)=>Number(b.state==='supported')-Number(a.state==='supported')||b.value-a.value);
    if(best.length){const {value,...one}=best[0];return one;}
    return {...base,state:'context',reason:'related-card-without-reviewed-passage'};
  }
  return Object.freeze({prepare,rerank,verify});
});
