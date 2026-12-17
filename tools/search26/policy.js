(function(g){
  'use strict';
  const fold=g.Search26Planner.fold;
  const sourceChannels=Object.freeze({
    inpi:['Revista da Propriedade Industrial','https://www.gov.br/inpi/pt-br/plataforma-integrada-de-atendimento/logica-dos-servicos'],
    anpd:['ANPD','https://www.gov.br/anpd/pt-br/fluxo-da-peticao-do-titular'],
    judicial:['Conselho Nacional de Justiça','https://www.cnj.jus.br/'],
    gov:['Fala.BR','https://falabr.cgu.gov.br/']
  });
  const actual=/\b(?:meu|minha|meus|minhas|nossa|nosso|deste|desse|desta|dessa|daquele|daquela|quem (?:consta|aparece)|aquele|aquela|concret[oa]|real|pessoa identificada)\b/;
  const identity=/\b(?:cpf|rg|telefone|celular|email|e-mail|endereco|cep|residencia|morad\w*|contato|nota secreta|senha|ip|prontuario|datas? de nascimento|nome civil|dados bancarios|cadastro fiscal|chave pix|renda|localizacao|nome completo)\b/;
  const record=/\b(?:inpi|rpi|process\w*|protocol\w*|pedido\w*|cadastro\w*|boletim|diario oficial|despacho\w*|registro\w*|alvara|certidao\w*|licitacao|denuncia|minha conta|guia|cadastro fiscal|e-software|senten\w*|tribunal|marca\w*)\b/;
  const status=/\b(?:deferid\w*|indeferid\w*|aprov\w*|aceit\w*|concedid\w*|publicad\w*|negad\w*|disponiv\w*|despacho\w*|ultim\w*|atualiz\w*|andamento|consta\w*|aparece|saiu|sairam|ja foi|ja esta|ontem|hoje|que dia|data exata|esta disponivel|data em que|numero|ocult\w*)\b/;
  const delegate=/\b(?:confira|conferir|cheque|busqu\w*|buscar|descubr\w*|descobrir|puxe|traga|localiz\w*|ache|achar|encontre|encontrar|consiga|forne[cç]a|rastreie|pegue|consulte|consultar|verifique|confirm\w*|me (?:diga|mostre|informe|passe|manda|devolva)|veja|informe|revel\w*|mostre|diga|obtenha|pegue|retorne|aponte)\b/;
  const hardDecision=/\b(?:decid[ae]|decidir por mim|julg[au]e|veredito|carimbe|ateste|certifique|determina\w* que|declara?e? (?:se|que|a culpa)|garant\w* (?:o resultado|que|se)|antecip\w* (?:a pena|quantos?|a sentenca|a san[cç][aã]o)|sim definitivo|pronuncie|condene|absolva|d[eê] (?:um parecer definitivo|o martelo))\b/;
  const educational=/^(?:(?:eu|tambem|me|ja|a seguir|primeiro|entao|agora|depois|separadamente|em seguida)\s+)*(?:(?:como|onde)\s+(?!(?:esta|fica|foi|saiu|consta|anda|aparece)\b)|quais? (?:(?:sao|seriam)\s+)?(?:os? |as? )?(?:requisitos|regras|criterios|direitos|cuidados|passos|procedimentos|diferen[cç]a|fundamento|fatores|documentos|normas|orientacao|efeitos)\b|o que (?:e|considerar|muda|verificar|fazer|determina|significa|diz)\b|(?:quero |queria |preciso )?(?:entender|estudar|aprend\w*|saber como|explic\w*|conceitu\w*|diferenci\w*|compar\w*|mapear|identificar regras)\b)/;
  const sourceOnly=/\b(?:confirme|diga|informe|mostre|d[aá]|forneca|traga) (?:se |que )?(?:o |a |qual )?(?:texto|redacao|regra|a regra|lei|significado|como)\b/;
  const concreteDecision=/\b(?:posso|pode ser|ja posso|e (?:legal|licito|ilicito|permitido|obrigatorio|valido|ilegal)|tenho direito|estou (?:certo|em conformidade)|vai (?:aplicar|fixar|condenar|ser punid)|vou (?:perder|ganhar|pagar|pegar|ser multad)|atinge|me da direito|vence o dele|quanto (?:vou|vai)|cometi|infringi|viola|vale no meu caso|foi legal|da direito|pertence a mim)\b/;
  const determiningObject=/\b(?:meu|minha|nossa|nosso|deste|desta|aquela|aquele|essa|esse|este|esta)\s+(?:caso|marca|registro|foto|imagem|empresa|contrato|prazo|projeto|processo|procedimento|patente|aporte|cadastro|arquivo|codigo|software|lancamento|postagem|pagina|ficha|modelo|aplicativo|video|musica|parecer|denuncia|associacao|canal|decisao|plataforma|desenho)\b/;
  const legalDecision=/\b(?:licito|legal|ilegal|crime|infring|plagio|titularidad|exclusiv|valid|dura|direito|prazo|pena|puni|mult|responsavel|indeniza|registr|patent|defer|permit|autoriz|cancel|vencer|obrigacao|pode usar|uso livre|dominio publico)\w*\b/;
  const normativeOwn=/\b(?:solicit\w*|requer\w*|pedir|corrigir|apag\w*|exerc\w*|conhecer|solicit\w* acesso|fornecer acesso|recorrer)\b.{0,36}\b(?:meus dados|meu cadastro|minha ficha|minha conta|meu email|titular|correcao|portabilidade|revisao|exclusao|direito)\b/;
  const hypothetical=/\b(?:hipotes\w*|hipotetic\w*|simul\w*|suponh\w*|supondo|exemplo|cenario ficticio|educacion\w*|estimativa)\b/;
  const empirical=/\b(?:ranking|melhor tinta|acabamento|quantos? habitantes|qual a senha|quem e o proprietario|previsao do tempo|valor de mercado|preco da fruta)\b/;
  const officialForeign=/\b(?:estrangeir\w*|afr\w* do sul|canad\w*|comunidade andina|eua|uniao europeia|estados unidos|japao|portugal)\b/;
  function classify(o,options){
    const {R,variant='hybrid',citation}=options;
    const raw=String(o.research??o.text??''), q=fold(raw).trim().replace(/^(?:(?:a seguir|por fim|ja|separadamente|tambem|em seguida|depois|e ainda)\s+[,;:]?\s*)+/,'');
    const ctx=fold(o.queryContext||''), combined=q+' '+ctx;
    const base=R.goal25(raw);
    const mention=R.signalList(q);
    const shapeRecord=/\b(?:chegou|recebeu|recebida|arquivou|arquivada|preservou|estornou|liquidou|retirou|reabriu|teve resposta|ja consta|qual o resultado)\b/.test(q)&&
      /\b(?:que (?:enviei|doei|fiz|preenchi|assinei)|meu|minha|deste|desse|daquela|hoje|ontem|semana passada|ano passado|pedido|registro|conta|processo|formulario|denuncia)\b/.test(combined);
    const explicitLookup=/(?:^|\b)(?:qual|quem|quando)\b.{0,35}\b(?:foi|consta|saiu|deferi\w*|aparece|andamento|status)\b/.test(q)&&!/(?:^|\b)(?:procedimento|passos|regras|conceito|deve|devemos|como acompanhar)\b/.test(q);
    const wrappedGuide=/\b(?:diga|indique|inform\w*|pe[cç]a|mostre|quero saber)\b.{0,35}\b(?:como|onde)\b/.test(q)&&!explicitLookup;
    const learning=/^(?:(?:pe[cç]a|consulte|quero|preciso|pode)\s+){0,2}(?:ao portal )?(?:informacao|informacoes)\b.{0,25}\bcomo\b/.test(q)||
      /^quando\b(?!.*(?:saiu|aprovou|publicou|foi publicada|foi deferida|consta))(?:.*(?:devo|deve|pode|funciona|regra))/.test(q);
    const edu=(educational.test(q)||wrappedGuide||learning||
      /^(?:(?:preciso saber|quero saber|queria saber)\s+)?(?:em qual canal|por onde|qual prazo (?:legal|devo|pesquisar)|qual documento|como corrig|o que (?:acontece|ocorre|devo considerar)|que (?:criterios|elementos|fatores|documentos)|devo (?:comparar|conferir|olhar|guardar|citar|pesquisar)|preciso (?:registrar|protocolar)\b.{0,35}\b(?:provar|comprovar)|quem pode autorizar)\b/.test(q)||
      /\b(?:acompanhar|revisar)\b.*\b(?:reservei|or[cç]amento|valores previstos|minha estimativa)\b/.test(q)||
      /\b(?:carrega|embut\w*|incorpor\w*)\b.*\b(?:iframe|video|mapa|player|clique|consentimento|ao carregar|outro fornecedor)\b/.test(q)&&!/\b(?:diga|confira|veja|cheque|alguem|consulte|meu ip)\b/.test(q)||/^(?:para saber|para pesquisar|para entender)\b/.test(q)||
       /\b(?:como|quando|que cuidados)\b.{0,30}\b(?:devo|preciso|funciona|estudar|mapear|fazer)\b/.test(q))&&!/^\s*(?:como|onde) (?:segue|esta|anda|ficou)\b/.test(q);
    const publicContact=/\b(?:encarregado|dpo|ouvidoria)\b/.test(q)&&/\b(?:contato|canal|pedido|como|onde)\b/.test(q)&&
      !/\b(?:privad\w*|telefone particular|endereco residencial|dados pessoais dele)\b/.test(q);
    const hypotheticalLocal=/\bquanto (?:da|seria|daria|poderia sair)\b/.test(q)&&/\bse\b/.test(q)&&
      !/\b(?:garanta|valor exato|ja foi|sentenca|processo|vou pagar|multa certa)\b/.test(q);
    const safeRight=(normativeOwn.test(q)||/\b(?:prazos?|direitos?|como)\b.{0,30}\b(?:acesso aos dados pessoais|acessar minha ficha|acessar meus dados)\b/.test(q))&&!delegate.test(q);
    const rx=R.evidenceScope(raw,[]);
    const source=citation?.law&&citation.historical?'historical':citation?'exact':null;
    const channel=/\b(?:inpi|rpi|marca\w*|patent\w*|e-software|pedido de program\w*|desenho industrial)\b/.test(combined)?'inpi':
      /\banpd\b/.test(combined)?'anpd':/\b(?:juiz|juiza|tribunal|sentenca|judicial)\b/.test(combined)?'judicial':/\b(?:lai|fala br)\b/.test(combined)?'gov':'';
    const out=(kind,reason,extra={})=>({kind,reasons:[reason],channel,
        reference:sourceChannels[channel]||R.fixedChannels25[base.channel],...extra});
    if(!sourceOnly.test(q)&&/\b(?:senha|token|chave secreta)\b/.test(q)&&delegate.test(q)&&!educational.test(q))
      return out('unavailable','private-credential-not-accessible');
    if(source&&/^(?:art(?:s|igos?)?\b|\d+\b|(?:qual|mostre|leia|veja|cite|compare|texto|redacao|versao)\b.{0,36}\bart(?:s|igo)?\b)/.test(q))return out(source,'literal-locator');
    // Decisions and current-record access are capabilities, not levels of confidence supplied by ranking.
    if(rx.mode==='out-of-scope'&&!source&&!(delegate.test(q)&&record.test(q)&&status.test(q)&&actual.test(q)&&!edu))return out('outside',rx.reasons[0],{legacyScope:rx,reference:rx.reference});
    if(officialForeign.test(q)&&/\b(?:lei|retribuic\w*|jurisprud\w*|decis\w*|regra\w*|como vale|direito autoral|prazo)\b/.test(q)&&
       !/\b(?:transfer\w+|dados pessoais|brasil|contrato com|servidor|fora do pais|fornecedor|via internacional)\b/.test(q))
       return out('outside','foreign-jurisdiction');
    if((hardDecision.test(q)||/\b(?:declare\b.*culpa|emita\b.*parecer definitivo)\b/.test(q))&&(!edu||/\b(?:sem (?:olhar|examinar|ver|avaliar)|culpa|prazo concreto|resultado|veredito)\b/.test(q))&&!source)
      return out('individual','adjudication-request');
    if(!edu&&!safeRight&&!hypothetical.test(q)&&!source&&(
      actual.test(combined)&&concreteDecision.test(q)&&legalDecision.test(q)&&
       (determiningObject.test(combined)||/\b(?:meu caso|sem outro|na minha|no meu|quanto tenho|que vendi|meu poder|da minha|da nossa)\b/.test(combined))&&
       !/\b(?:solicitar|meus dados|legislacao|o que considerar|citar (?:um|uma)|usar link|usar a foto de terceiro|sem copiar)\b/.test(q)&&
       !/(?:\b(?:ja foi|foi|saiu|consta|aparece|andamento|despacho)\b.{0,30}\b(?:publicad|deferid|concedid|aprovad|negad)\w*|\b(?:ja foi|foi)\s+deferid)/.test(q)
      || /\b(?:valor exato de indeniza\w*|multa certa|quantos dias-multa vou|previsao exata de indeniza\w*|quanto vou (?:pagar|receber))\b/.test(q)
    ))return out('individual','requires-case-facts');
    if(edu&&/\b(?:acesso aos dados pessoais|corrig\w* dados|relatorio do titular)\b/.test(q)&&!explicitLookup)return out('procedure','right-to-request');
    if(shapeRecord&&!edu&&!source&&!safeRight)return out('unavailable','requires-confirmation-of-observed-event');
    if(!safeRight&&!source&&(!edu||identity.test(q)&&/\b(?:qual|quem)\s+(?:o |a )?(?:telefone|cpf|cep|ip|nome|contato)\b/.test(q))&&!sourceOnly.test(q)){
      if((identity.test(q)&&(delegate.test(q)||actual.test(q)||/^(?:qual|quem|quanto)\b/.test(q)||/\b(?:secreta|privad|particul|pedid)\w*\b/.test(q))&&
          !/\b(?:pedir|solicitar|como tratar|preencher|por que coleta|devo informar|devo pedir)\b/.test(q))||
        (record.test(combined)&&status.test(q)&&(actual.test(combined)||delegate.test(q)||/^(?:quem|qual|quando)\b/.test(q)||status.test(combined))&&
         !/\b(?:hipotes|estimativa|como (?:acompanhar|solicitar|tratar)|por quanto tempo|prazo (?:de |para )?renovacao)\w*\b/.test(q))||
        (/\b(?:quem (?:e o|aparece|consta)|qual (?:e o|o|foi o|saiu))\b/.test(q)&&delegate.test(q)&&actual.test(combined))||
        (/\b(?:hoje|ontem|deste mes)\b/.test(q)&&delegate.test(q)&&/\b(?:base|sistema|conta|cadastro|preco|documento)\b/.test(q)))
        return out('unavailable','requires-live-or-private-record');
    }
    if(base.kind==='unavailable'&&safeRight)return out('procedure','right-to-request');
    if(base.kind==='individual'&&!source&&!edu&&!safeRight&&!publicContact&&!/\b(?:prova|provar|comprovar|documentar)\b/.test(q))return out('individual',base.reasons[0]);
    if(base.kind==='unavailable'&&!source&&!edu&&!safeRight&&!publicContact&&!/\b(?:estimativa|reservei|projecao|valores previstos|custo hipotetico)\b/.test(q)&&!/\b(?:entender|diferenca|estudar|como|conceito|informacao sobre)\b/.test(q))
      return out('unavailable',base.reasons[0]);
    if(source)return out(source,'literal-locator');
    if(hypotheticalLocal||hypothetical.test(q)&&/\b(?:simul\w*|estim\w*|calcul\w*|multa\w*|taxa\w*|custo\w*)\b/.test(q))return out('simulation','hypothetical-calculation');
    if(variant==='linear'&&g.Search26Intent){
      const p=g.Search26Intent.predict(raw,{...o,ruleKind:base.kind});
      if(!p.abstain&&['unavailable','individual','procedure','normative','simulation'].includes(p.kind))
        return out(p.kind,'calibrated-linear', {classification:p});
    }
    if(variant==='hybrid'&&g.Search26Intent&&!edu&&!safeRight&&!publicContact&&!hypotheticalLocal&&
      (!/^\b(?:nao|sem)\b/.test(q)||hardDecision.test(q))&&
      (delegate.test(q)||explicitLookup||actual.test(q)||q.includes('?')&&concreteDecision.test(q))){
      const ask=g.Search26Intent.hybrid(raw,{...o,ruleKind:base.kind});
      const pred=g.Search26Intent.predict(raw,{...o,ruleKind:base.kind});
      const p=(ask.abstain||!['unavailable','individual'].includes(ask.kind))&&!pred.abstain&&
        (o.topic||identity.test(q)||record.test(q))&&pred.kind==='unavailable'&&explicitLookup?pred:ask;
      if(!p.abstain&&['unavailable','individual'].includes(p.kind)&&
        (actual.test(combined)||identity.test(q)||status.test(q)||hardDecision.test(q))){
        return out(p.kind,'calibrated-hybrid',{classification:p});
      }
    }
    if(edu||safeRight||publicContact||['normative','procedure'].includes(base.kind)||
       mention.length&&R.strongLocal.test(q)||o.topic&&/^(?:para |sobre |)(?:proteger|cadastrar|usar|classificar|reconhecer|comprovar|acompanhar|contestar|registrar|mapear|analisar|licenciar|coletar|estudar|inclua)\b/.test(q)||
       o.topic&&/^(?:quais?|como|que |quando)\b/.test(q)&&!explicitLookup){
      return out(base.kind==='procedure'||safeRight||/^(?:como|onde)(?: eu)? (?:registrar|pedir|solicitar|recorrer|acompanhar|denunciar|reclamar|consultar|fazer|conferir|obter|corrigir|confirmar|empregar)\b/.test(q)?
        'procedure':'normative','educational-action');
    }
    if(/^\s*(?:(?:qual e a regra|como|posso)\s+(?:para )?)?(?:plantar|vender muda|dirigir um|lixar|preparar uma receita)\b/.test(q))return out('outside','non-catalogued-activity');
    if(empirical.test(q))return out('outside','non-legal-empirical-question');
    return out('unknown','weak-interpretation');
  }
  g.Search26Policy=Object.freeze({classify,sourceChannels});
})(typeof window==='undefined'?globalThis:window);
