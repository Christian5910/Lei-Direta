(function(g){
  'use strict';
  const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const frames=[
    ['clause', /^(?:se|caso|quando houver|quando for|quando acabar|embora|mesmo (?:se|que|sem)|desde que|salvo|exceto|com a condicao|sem que|a menos que|na hipotese|considerando|supondo|sabendo|dado que|antes de|depois de|sem|ao|para (?:abrir|publicar|lancar|montar|criar)\b)\b/],
    ['frame', /^(?:(?:eu|a gente)\s+)?(?:tenho|temos|tinha|fiz|fizemos|recebi|recebemos|comprei|comecamos|publiquei|enviei|protocolei|pretendemos|vou|vamos|achamos|achei|era|foi|perdi|sou|estou|segue|uso|gravei|um|uma|o meu|a minha)\b/],
    ['negative', /^(?:nao (?:me )?(?:diga|calcule|busque|confira|consulte|pesquise|decida|calcular)|sem calcular)\b/],
    ['question', /^(?:(?:eu|a gente|me|tambem|ainda|depois|ja|agora)\s+)*(?:como|qual|quais|quanto|quando|quem|onde|que(?= (?:tipo|direitos|cuidado|prazo|contrato|fonte|informacao|prova))|voces? (?:determina|decide|consegue|pode)|isso (?:inclui|permite|significa)|posso|podemos|devo|devemos|preciso|podem|pode|da (?:pra|para)|e possivel|tem como|o que|em que|por que|sera (?:que|possivel)|queria|quero|gostaria|pretendo|e legal|e permitido|e obrigatorio)\b/],
    ['imperative', /^(?:me\s+)?(?:explique|explica|explicite|mostra|d[eê] (?:um|uma)|ensine|diga|informe|veja|verifique|confira|certifi(?:que|ca)|descubra|decida|mostre|consulte|confirme|busque|procure|diferencie|compare|encontre|separe|julgue|ateste|antecipe|determine|carimbe|garanta|demonstre|calcule|fa[cç]a|abra|passe|devolva|retorne|ajude|liste|cite|localize|puxe|traga|pesquise|organize|atualize|indique|leia|esclare[cç]a|acrescente|inclua|continue)\b/],
    ['infinitive', /^(?:analisar|achar|regularizar|acompanhar|acessar|aprender|apagar|arquivar|avaliar|averbar|cadastrar|calcular|citar|classificar|coletar|comercializar|comunicar|comprovar|conferir|confirmar|conservar|contestar|corrigir|criar|defender|definir|descartar|descobrir|distribuir|documentar|editar|arquivar|embutir|entender|estudar|explicar|guardar|identificar|incluir|especificar|compreender|indicar|licenciar|mapear|notificar|obter|organizar|pagar|patentear|pedir|pesquisar|preparar|proteger|provar|reconhecer|recorrer|registrar|renovar|responder|revisar|saber|separar|solicitar|tratar|usar|validar|verificar)\b/]
  ];
  const categories=[
    ['marks',/\b(?:marca(?:s)?|logotipo\w*|nome fantasia|rpi|rotulo\w*)\b/],
    ['patent',/\b(?:patente\w*|inven\w*|novidade|modelo de utilidade|metodo\b.{0,18}\b(?:didatic\w*|educacion\w*|de ensino)|atividade inventiva)\b/],
    ['design',/\b(?:desenhos? industria\w*|aparencia|forma (?:decorativa|da|do)|caixa (?:estetica|decorativa)|ornamen\w*)\b/],
    ['software',/\b(?:codigo(?:-fonte)?|software|instalador|dependencias|bibliotecas? (?:externa|de codigo)|repositorio|programa(?: de computador)?|versoes? (?:do aplicativo|do codigo))\b/],
    ['author',/\b(?:autora?l|autoria|direitos autorais|licenca|licencas|cessao|dominio publico|citacao|trecho|ler|foto\w*|imagen\w*|imagens|musica\w*|trilha\w*|traducao|material didatic\w*|obra\w*|capas?|manga\w*|cartaz|livro|fonograma|gravacao|capitulos?|ilustracao|permissao)\b/],
    ['privacy',/\b(?:dados|lgpd|anpd|cpf|consentimento|cadastro|prontuario|e-?mails?|incidente|vazamen\w*|anonim\w*|pseudonim\w*|biometri\w*|retencao|encarregado|operador|controlador|fornecedor estrangeiro|crianca\w*|menore?s|aluno\w*|titular)\b/],
    ['internet',/\b(?:internet|player|embed|incorporad\w*|log\b|logs\b|ip\b|registros? de acesso|provedor|offline|cookies|plataforma|responsabilidade)\b/],
    ['public',/\b(?:lai|habeas data|acesso a informacao|informacao publica|tribunal|governo|prefeitura|servidores? public\w*)\b/],
    ['consumer',/\b(?:cdc|consumidor\w*|compra\w*|arrependimento|produto defeituoso|vicio\b)\b/],
    ['indication',/\b(?:selo de procedencia|indicacao geografica|produto regional)\b/],
    ['procedure',/\b(?:inpi|pedido de exame|prazo|protocolo|certidao|taxa\w*|anuidade\w*|boletim|guia de recolhimento)\b/]
  ];
  const actionMap={
    monitor:/acompanh|andament|publicacao|despacho|boletim|estado do pedido/, register:/registr|deposit|patentea|requer|protocol/, prove:/comprov|document|prova|evidenc|versao/, 
    protect:/proteg|defend/, use:/usa|cit(ar|acao)|incorpor|reprodu|copi|embut|inclu|distribu/, collect:/colet|tratar|guardar|armazen|retenc/, compare:/diferenc|compar|distingu|separ/,
    explain:/explic|entend|aprender|estudar|saber/, calculate:/calcul|custa|quanto|multa/, verify:/verific|confirm|confer|chec|avali/, access:/acess|obter|localiz/,
    lookup:/busc|consult|descobr|procur|mostr|informe/, decide:/decid|julgu|ateste|garanta|veredito/, renew:/renov|prorrog/, appeal:/recorr|contest|oposi|impugn/, time:/prazo|venc|validade|vigencia|dura/,
    license:/licen|ceder|cedo|cessao|autoriz/, notify:/notific|comunic|avis|report|denunc/, delete:/apag|elimin|descart|exclu|retenc/, correct:/corrig|retific|atualiz/
  };
  const clean=s=>fold(s).replace(/^\s*(?:(?:a seguir|tambem|alem disso|ja|por fim|depois|separadamente|em seguida|mas antes|para completar|e|mas|entao|ok)\s*[,;:]?\s+|[\s()\d.]+[)\].]\s*)+/,'').trim();
  const head=(s,type)=>frames.find(([t,r])=>(!type||type===t)&&r.test(clean(s)))?.[0];
  const topicOf=s=>categories.filter(([,r])=>r.test(fold(s))).map(([t])=>t);
  const hasObject=s=>topicOf(s).some(t=>!['procedure'].includes(t))||/\b(?:prazo|despacho|protocolo|multa\w*|taxas?|preco|garantia|frete|licenca\w*|passaporte|leis?|artigo)\b/.test(fold(s));
  const actionOf=s=>{
    const q=clean(s).replace(/^(?:(?:quero|preciso|gostaria de|queria|pode|posso|devo|da pra|como|onde|quanto|quais|qual|para|quando|o que|passos? para)\s+){1,4}/,'');
    if(/^quanto (?:custa|vale)/.test(clean(s)))return 'calculate';
    const tokens=q.match(/[a-z]+/g)?.slice(0,8)||[];
    for(const k of tokens)if(k.length>3)for(const [a,r] of Object.entries(actionMap))if(r.test(k))return a;
    for(const [a,r] of Object.entries(actionMap))if(r.test(q))return a;
    return 'explain';
  };
  const span=(s,a,b)=>{
    while(a<b&&/\s/u.test(s[a]))a++;
    while(b>a&&/\s/u.test(s[b-1]))b--;
    return {start:a,end:b,text:s.slice(a,b)};
  };
  function lexicalSpans(text){
    const masked=text.replace(/"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|\([^()\n]{2,}\)/gu,m=>m.replace(/[^\s]/gu,c=>'\u0001'.repeat(c.length)))
        .replace(/\b(?:art(?:s|igos?)?|n|inc|al|ex|prof|dr|dra)\.(?=\s*[\p{L}\p{N}º])/giu,m=>m.slice(0,-1)+'\u0001')
        .replace(/\d[.](?=\d)/g,m=>m[0][0]+'\u0001');
    const re=/(?:[;!?]+(?=\s|$)|\.(?=\s|$)|\n+|:\s+|,\s+(?:(?:e|mas|ou)\s+)?|\s+(?:e também|e ainda|bem como|além de|além disso|por outro lado|mas antes|ou então|e depois|enquanto|mas|e|ou)\s+)/giu;
    const chunks=[];let pos=0;for(const m of masked.matchAll(re)){
      const x=span(text,pos,m.index),sep=span(text,m.index,m.index+m[0].length);
      if(x.text)chunks.push({...x, sep:sep.text});
      else if(chunks.length)chunks.at(-1).sep+=' '+sep.text;
      pos=m.index+m[0].length;
    }
    if(pos<text.length){const x=span(text,pos,text.length);if(x.text)chunks.push({...x,sep:''});}
    return chunks;
  }
  const hard=s=>/[;.!?\n:]/.test(s);
  const directive=s=>['question','imperative','infinitive'].some(t=>head(s,t));
  const inquiry=s=>Boolean(head(s,'question')||head(s,'imperative')||
    /^(?:voce|da pra|e |isso |a regra |qual |quais )|\b(?:esta certo|tem direito|eu posso|eu preciso|preciso mesmo|exige|podem ser)\b/.test(clean(s)));
  const summaryAsk=s=>/^(?:(?:mesmo sem [^,]+,? )?)(?:o que (?:eu )?(?:devo |posso )?estudar|onde estudar (?:os (?:dois|tres|quatro|cinco|seis|sete|oito) pontos|esses pontos|os pontos)|por onde (?:devo )?comecar|quais cuidados devo considerar)$/i.test(clean(s));
  const isSetup=s=>/^(?:quero|queria|preciso|pretendo)\s+(?:entender|saber|estudar|esclarecer|montar (?:um |o )?dossie|perguntar)(?:\s+(?:sobre|de))?$|^(?:duas questoes|tres coisas|os pontos sao|eis os pontos)$/i.test(clean(s));

  const possessive=/^(?:meu|minha|meus|minhas|este|esta|esse|essa|aquele|aquela|o meu|a minha|o nosso|nosso|nossa)\b/;
  const linkConstraint=/^(?:sem\b|apenas\b|s[oó]\b|exclusivamente\b|ao inv[eé]s\b|em vez\b|desde que\b|mesmo que\b|exceto\b|salvo\b)/i;
  const examples=/^(?:por exemplo|como por exemplo|isto e|isto significa|tais como|seja |inclusive\b)/;
  const numbered=/^\s*\((?:[0-9]{1,2}|[a-h])\)/i;
  function sharedPrefix(s){
    const q=String(s).trim();
    const m=q.match(/^(.{0,45}?\b(?:proteger|registrar|documentar|analisar|comparar|tratar|revisar|explicar|conhecer|estudar|coletar|verificar|usar|licenciar|entender|guardar|pedir|mapear|saber|buscar|identificar|pagar|confirmar|organizar)\b)\s+/i);
    if(m)return m[1];
    const m2=q.match(/^(.{0,35}?\b(?:prazo(?:s)?|regras?|cuidados?|requisitos?|diferen[cç]as?)\s+)(?:para|sobre|d[aeo]s?)\b/i);
    return m2?m2[1].trim():'';
  }
  function objective(original,start,end,extras={}){
    const s=span(original,start,end);
    return {...s,label:s.text,research:s.text,spans:[s],conditions:[],inherited:[],...extras};
  }
  function legacyBySpans(text,legacy){
    return legacy(text).filter(x=>Number.isInteger(x.start)&&Number.isInteger(x.end)&&x.end>x.start&&x.end<=text.length)
      .map(x=>objective(text,x.start,x.end,{...x,spans:[span(text,x.start,x.end)],provenance:'compatibility'}));
  }
  function parse(text,{legacy=()=>[],article=()=>null,strategy='clauses'}={}){
    const old=legacyBySpans(text,legacy);
    if(strategy==='legacy'&&old.length)return finish(text,old,lexicalSpans(text),[]);
    const refList=/\barts?\.?\s*(?:\d+[º°]?\s*(?:,|e|ou)\s*)+\d+/i;
    if(old.length>1&&(refList.test(text)||old.filter(o=>article(o.research)).length>=2))return finish(text,old,lexicalSpans(text),[],true);
    if(article(text)&&old.length<=1&&!/[;!?]\s*(?:como|confirme|procure|compare|explique|quais)/i.test(text)&&
        !/[,;]\s*(?:e )?(?:diga|veja|explique|confirme)\s+(?!a (?:redacao|versao))/i.test(text)&&
        !/\b(?:tamb[eé]m|depois|e diga)\b/i.test(text)){
      const all=lexicalSpans(text);
      return finish(text,[objective(text,0,text.length)],all,[]);
    }
    const chunks=lexicalSpans(text);
    if(!chunks.length)return finish(text,text.trim()?[objective(text,0,text.length)]:[],chunks,[]);
    const seenQuestion=chunks.some(x=>directive(x.text)||x.sep.includes('?'));
    const questionCount=chunks.filter(x=>x.sep.includes('?')).length;
    const blocks=[], contexts=[], unresolved=[];
    let current=null,pending=[], global=[], previousSep='';
    const close=()=>{if(current){blocks.push(current);current=null;}};
    const leftOf=i=>chunks[i-1]?.sep||'';
    for(let i=0;i<chunks.length;i++){
      const s=chunks[i], b=clean(s.text), prev=leftOf(i), qhead=head(s.text), future=chunks.slice(i+1).some(x=>directive(x.text)), qu=s.sep.includes('?');
      const condition=head(s.text,'clause')&& !/^quando (?:posso|devo|podem|pode|deve|um |uma |o |a )/.test(b), negative=head(s.text,'negative');
      const statedGoal=/^(?:[a-z]+\s*){1,5}\b(?:quero|queremos|quer|pretendo|preciso|gostaria)\s+(?:entender|estudar|saber|descobrir|contestar|ler|proteger|pesquisar|registrar|verificar|acompanhar|analisar|comparar|corrigir)\b/.test(b);
      const effectiveDirective=(directive(s.text)||statedGoal)&&!condition||Boolean(qu&&inquiry(s.text));
      const next=chunks[i+1], prevChunk=chunks[i-1];
      const intro=(!current||hard(prev))&&i===0&&chunks.length>1&&!effectiveDirective&&
        (questionCount||chunks.slice(i+1).some(x=>head(x.text,'imperative')));
      const opener=(!current)&&Boolean(isSetup(s.text)&&next);
      const writtenEnumerative=/^(?:[a-z]+ (?:de |do |da |dos |das ))?(?:acao|prazo|custo|pagamento|preco|protocolo|autoria|prote[cç]ao|responsabilidade|uso|prova|resposta|pacote|catalogo|coleta|regras|retencao)\b/.test(b);
      const enumLike=numbered.test(s.text)||/^\d{1,2}[.)] /.test(s.text);
      const topical=topicOf(s.text), inheritedAction=current?.prefix||blocks.at(-1)?.prefix;
      const isCitation=Boolean(article(s.text));
      const hasSubdivider=/^(?:\d+[º°]?|§|inc(?:iso)?\.?\s|al[ií]nea|par[aá]grafo|caput|[IVXLCDM]+(?:\b|,))/i.test(s.text);
      const sameReference=current&&article(current.research)&&(!isCitation||hasSubdivider)&&
        (!effectiveDirective||/^onde (?:leio|vejo|acho)\s+(?:o|a)\s+(?:paragrafo|alinea|inciso|caput)/.test(b))&&
        (!hard(prev)||prev===':'||prev===',');
      const isStory=(qhead==='frame'||intro)&&!qu&&!effectiveDirective;
      const preamble=!seenQuestion?false:(isStory&&!current&&future)||!current&&future&&!/\b(?:quero|queria|preciso|gostaria)\b/.test(b)&&/^(?:num\b|numa\b|n[oa]\s+(?:guia|projeto|caso)\b|para\b|tr[eê]s coisas|duas quest\w*|eis\b)/i.test(s.text);
      if(summaryAsk(s.text)&&((current&&blocks.length)||blocks.length>=2)){
        close();contexts.push({...s,role:'context'});continue;
      }
      if(opener||intro&&s.sep===':'&&!isCitation||!b&&/^(?:al[eé]m disso|separadamente|por fim|a seguir)$/iu.test(s.text)){
        contexts.push({...s,role:'context'});global.push(s);continue;
      }
      if(negative&&!isCitation&&!qu&&(future||current)){
        // A negative instruction is not a request to perform the denied action.
        if(current&&hard(prev))close();
        contexts.push({...s,role:'restriction'});
        if(current){current.conditions.push(s);current.end=s.end;current.text=text.slice(current.start,current.end);current.research=current.text;}
        else pending.push({...s,role:'restriction'});
        if(/^ou$/.test(s.sep)&&next&&!directive(next.text)){
          contexts.push({...next,role:'restriction'});pending.push({...next,role:'restriction'});i++;
        }
        previousSep=s.sep;continue;
      }
      if(condition&&!effectiveDirective&&!isCitation&&(future||current)){
        if(!current&&next&&/^(?:,\s*)?(?:e|mas|ou|enquanto)$/.test(s.sep)&&!directive(next.text)){
          contexts.push({...next,role:'condition'});pending.push({...next,role:'condition'});i++;
        }
        contexts.push({...s,role:'condition'});
        if(current&&(hard(prev)||chunks[i+1]&&directive(chunks[i+1].text)&&s.sep===',')){
          close();pending.push(s);
        }else if(current){current.end=s.end;current.conditions.push(s);}
        else pending.push(s);
        previousSep=s.sep;continue;
      }
      if((preamble||(!current&&seenQuestion&&isStory&&!isCitation&&future)||
       !current&&prevChunk&&global.length&&/^(?:e|ou|mas)$/.test(prev)&&!effectiveDirective&&!qu&&future)&&!qu){
        global.push(s);contexts.push({...s,role:'context'});previousSep=s.sep;continue;
      }
      const newVerb=effectiveDirective||enumLike||isCitation&&current&&article(current.text)&&
        (article(s.text)?.a!==article(current.text)?.a||article(s.text)?.law!==article(current.text)?.law);
      const boundary=hard(prev)||/tamb|além|enquanto|por outro lado|depois|antes/iu.test(prev);
      const listPart=Boolean(current&&inheritedAction&&hasObject(s.text)&&
        !isStory&&!linkConstraint.test(s.text)&&!examples.test(b)&&!/^(?:e?m|com|por|dentro|contra|no|na|nos|nas)\s+/i.test(s.text)&&
        (!current.topics.some(t=>topical.includes(t))||/^(?:do|da|dos|das|para)\s+/i.test(s.text)||enumLike||
          /\b(?:preco|prazos?|documentos?|taxas?|usuario|pagamento|endereco|telefone|nome)\b/.test(b))&&
        !/^(?:e|ou)\s+(?:quando|se)\b/.test(b));
      const descriptiveClaim=(qu||possessive.test(b)||hard(prev))&&/\b(?:ja (?:foi|saiu|esta|consta)|foi (?:defer|conced|public|aprova)|pode ser|e (?:valido|legal|permitido))\w*\b/.test(b);
      const nounAct=/^(?:(?:a|o|as|os)\s+)?(?:atualizacao|tramitacao|preservacao|correcao|exclusao|guarda|analise|retencao|divulgacao|cessao|solicitacao)\b/.test(b);
      const offshoot=(boundary||current?.prefix&&/^(?:,|e|ou)$/.test(prev)&&!/^(?:para o|de que|que )/.test(b))&&hasObject(s.text)&&!isStory&&!linkConstraint.test(s.text)&&(!hasSubdivider||isCitation);
      const actionPair=newVerb&&(!current||!/^ou$/.test(prev)||
        topicOf(s.text).some(t=>!current.topics.includes(t)));
      const inSentence=Boolean(current&&(!hard(prev)||prev===':')&&/^(?:que|de |do |da |dos |das |no |na |em |com |por |num |numa |e a |e o )/.test(b)&&!newVerb);
      const recitesSame=Boolean(current&&(
        /\b(?:autoria|documentar|comprov|prova)\b/.test(fold(current.text))&&/^(?:a |as )?vers(?:ao|oes)\b/.test(b)||
        /\b(?:fotos|imagens|arquivos|conteudo)\b/.test(fold(current.text))&&/^(?:a |as )?(?:musica|trilha)\w*\b/.test(b)||
        current.topics.some(t=>topical.includes(t))&&
        ['prove','document','explain','protect'].includes(actionOf(current.text))&&
        /^(?:a |o |as |os )?(?:versao|versoes|sequencia|permissao|licenca|autoria|titularidade|data da criacao)\b/.test(b)&&!newVerb));
      const sameAsk=Boolean(current&&(
        /^nao (?:o|a|os|as|quero|pretendo|uma|um)\b/.test(b)&&!directive(b)||/^(?:preciso de um|quero (?:um|uma) (?:sim|nao|resposta)|responda (?:sim|nao)|(?:ja )?indique a obriga)/.test(b)||
        /\b(?:declar[eoa]|certifiqu\w*|veredito)\b/.test(fold(current.text))&&/^a (?:culpa|responsabilidade|licitude)\b/.test(b)||
        /\b(?:exame|anuidade)\b/.test(fold(current.text))&&/\b(?:exame|anuidad\w*)\b/.test(b)&&!newVerb&&
          !/\b(?:diferenc|compare|diferencie)\b/.test(fold(current.text))));
      const qualifiedObject=Boolean(current&&(/^(?:so depois|depois de|antes de|sem |para sempre|sem olhar|sem examinar)/.test(b)||recitesSame));
      const complementary=linkConstraint.test(s.text)||examples.test(b)||/^(?:sem|com|desde|contra|por|em vez|antes de|depois de)\b/.test(b) && !newVerb||
        /^(?:para o processo|do mesmo|da mesma)\b/.test(b)&&!writtenEnumerative;
      const proposedAsk=Boolean(current&&directive(s.text)&&!complementary&&
        /\b(?:e necessario|exige|o que|quais situacoes)\b/.test(fold(current.text))&&/^,?$/.test(s.sep));
      const split=!sameReference&&!sameAsk&&!qualifiedObject&&(!complementary||actionPair)&&
        (actionPair||proposedAsk||descriptiveClaim||listPart||nounAct&&hasObject(s.text)&&Boolean(current?.prefix)||!inSentence&&offshoot||isCitation&&hard(prev));
      if(!current||split){
        const shared=!newVerb&&(listPart||offshoot)?(inheritedAction||''):'';
        const nearby=(current||blocks.at(-1));
        const sourceConditions=pending.map(x=>({...x,role:x.role||'condition'}));
        const inherited=global.concat(sourceConditions);
        if(nearby&&!inherited.length&&(!topical.length||/\b(?:dess[ae]|disso|dele|dela|do mesmo|tambem|a mesma|por la)\b/.test(b)))
          inherited.push(span(text,nearby.start,nearby.end));
        close();current=objective(text,s.start,s.end,{prefix:sharedPrefix(s.text)||shared,topics:topical,
          contextSpans:inherited,conditions:sourceConditions.filter(x=>x.role!=='restriction'),shared,provenance:'clause'});
        if(shared&&blocks.at(-1)){
          const prior=blocks.at(-1), m=prior.text.indexOf(shared);
          if(m>=0)current.contextSpans.push(span(text,prior.start+m,prior.start+m+shared.length));
        }
        pending=[];
      }else if(boundary&&!hasObject(s.text)&&!complementary&&!sameReference&&!sameAsk&&!qualifiedObject&&current){
        // Lexically unclaimed material is carried verbatim and explicitly pending.
        unresolved.push({...s,reason:'oração sem vínculo claro'});close();
      }else{
        current.end=s.end;current.text=text.slice(current.start,current.end);
        current.research=current.text;current.topics=[...new Set([...current.topics,...topical])];
        current.prefix=current.prefix||sharedPrefix(current.text);
        if(complementary||qualifiedObject&&!recitesSame)current.conditions.push(s);
      }
      previousSep=s.sep;
    }
    close();
    for(const x of pending)if(!blocks.some(b=>b.conditions?.includes(x)))unresolved.push({...x,reason:'restrição sem objetivo ligado'});
    if(!blocks.length&&text.trim())blocks.push(objective(text,0,text.length,{topics:topicOf(text),contextSpans:[],conditions:[],provenance:'clause'}));
    // Union only adds a boundary between independently directed acts; overlap or
    // same action/object never proves duplication merely because pages coincide.
    if(strategy==='union')for(const o of old){
      const i=blocks.findIndex(b=>o.start>b.start&&o.start<b.end&&o.end<=b.end);
      if(i<0||!directive(o.text))continue;
      const parent=blocks[i], rest=span(text,parent.start,o.start);
      if(!directive(rest.text)||actionOf(rest.text)===actionOf(o.text)&&topicOf(rest.text).join()===topicOf(o.text).join())continue;
      blocks.splice(i,1,{...parent,...rest},{...parent,start:o.start,end:o.end,text:o.text,shared:''});
    }
    return finish(text,blocks,chunks,contexts,false,unresolved);
  }
  function finish(text,blocks,chunks,contexts,refs=false,unresolved=[]){
    const objs=blocks.map((b,i)=>{
      const s=span(text,b.start,b.end);
      const cx=b.contextSpans||[], current= b.shared?b.shared+' '+s.text:s.text;
      const history=[...new Set((b.inherited||[]).concat(cx.map(x=>x.text)))];
      const scopedConditions=Array.from(new Map((b.conditions||[]).filter(x=>typeof x==='object').map(x=>[x.start,x])).values());
      for(const m of s.text.matchAll(/\b(?:sem|n[aã]o|s[oó]|apenas|exceto|salvo|desde que|antes de|depois de|mesmo que|caso|se)\s+[^,;.?!]{1,90}/giu)){
        const c=span(text,s.start+m.index,s.start+m.index+m[0].length);
        if(!scopedConditions.some(x=>x.start===c.start))scopedConditions.push(c);
      }
      const topic=topicOf(current).find(t=>!['procedure','internet'].includes(t))||topicOf(current)[0]||'';
      const object=clean(s.text).replace(/^(?:(?:eu|quero|posso|preciso|gostaria de|como|qual|quais|quando|podemos|devo|onde|pretendo|saber se)\s+){1,4}/,'')
        .replace(/^(?:[a-z]+(?:ar|er|ir)|(?:explique|veja|confira|indique|revise|entenda|mostre|calcule))\s+/,'').slice(0,180).trim();
      const directResearch=refs||b.provenance==='compatibility'?b.research:current;
      const useContext=cx.length&&(!topic||/^\s*(?:por que|como|qual|quem|o que)\b/.test(fold(current))&&current.length<45||cx.some(x=>x.role==='condition'||head(x.text,'clause'))||!hasObject(current)||/\b(?:isso|disso|nesse|dessa|dele|dela|tambem|canal|depois|o que muda|a mesma|quatro pontos)\b/.test(fold(current)));
      const appendix=useContext?cx.filter(x=>x.role!=='restriction').map(x=>x.text).join(' ').slice(0,250):'';
      return {...b,...s,id:'o'+(i+1),spans:[s],label:b.provenance==='compatibility'?b.label:current,research:directResearch,
        queryContext:appendix||'',topic:topic||topicOf(appendix)[0]||'',object,action:actionOf(current),inherited:history,conditions:scopedConditions,ambiguity:!topic&&blocks.length>1?'objeto não determinado':'',contextSpans:cx};
    });
    const ledger=chunks.map(c=>{
      const covered=objs.filter(o=>o.spans.some(s=>s.start<=c.start&&s.end>=c.end)||
        refs&&o.spans.some(s=>s.start>=c.start&&s.end<=c.end));
      const context=contexts.find(x=>x.start===c.start);
      const has=unresolved.find(x=>x.start===c.start);
      return {...c,role:covered.length?'objective':context?.role||'unresolved',objectives:covered.map(o=>o.id),...(has?{reason:has.reason}:{})};
    });
    for(const x of ledger)if(x.role==='unresolved'&&!unresolved.some(u=>u.start===x.start))unresolved.push({...x,reason:'trecho não associado'});
    return {objectives:objs,segments:ledger,unresolved:unresolved.sort((a,b)=>a.start-b.start)};
  }
  function reviewed(original,items,options){
    const source=String(original??''), full=items.filter(x=>x&&typeof x.text==='string'&&x.text.trim()).map(x=>({text:x.text.trim(),context:String(x.context||'').trim()}));
    return {segments:[],unresolved:[],objectives:full.map(({text,context},i)=>{
      const base=finish(text,[objective(text,0,text.length)],[],[]).objectives[0], at=source.indexOf(text);
      return {...base,id:'o'+(i+1),start:at<0?null:at,end:at<0?null:at+text.length,
        spans:at<0?[]:[span(source,at,at+text.length)], conditions:base.conditions.map(c=>at<0?{text:c.text,start:null,end:null}:span(source,at+c.start,at+c.end)),
        inherited:context?[context]:[],queryContext:context,contextSpans:[],provenance:'review'};
    })};
  }
  g.Search26Planner=Object.freeze({parse,reviewed,lexicalSpans,actionOf,topicOf,fold});
})(typeof window==='undefined'?globalThis:window);
