  // Classifica o objetivo de UM aspecto; não consulta registros nem julga
  // cobertura, vigência ou suficiência da evidência. Todas as saídas são chaves fixas.
  const intent25Lex = {
    process:/\b(?:processos?|protocolos?|expedientes?|pedidos?|requerimentos?|autos|despachos?|andamento|status|situacao|tramite|tramitacoes?|movimentacoes?|petico(?:es|ao)|oposicao|recursos?|sentencas?|acordaos?|exigencias?)\b/,
    register:/\b(?:marcas?|patentes?|desenho industrial|nome comercial|registrad[oa]s?|registros?|concessoes?|concessao|licitaco(?:es|ao))\b/,
    private:/\b(?:cpf|rg|cnh|pis|telefone|celular|e[- ]?mail|whatsapp|contato|endereco|cep|nascimento|identidade|senha|renda|prontuario|ficha medica|diagnostico|nome completo|dados? (?:pessoais?|bancarios?|sigilosos?|privados?)|historico (?:medico|escolar)|cadastro|logs?|ip|placa)\b/,
    own:/\b(?:meu|minha|meus|minhas|nosso|nossa|nossos|nossas|sobre mim|a meu respeito|em meu nome|deste|desse|daquele|ness[ea]|nest[ea]|ja enviei|ja fiz|que enviei|que protocolei|que fiz)\b/,
    specific:/\b(?:d[eo] (?:vizinh\w*|pacient\w*|client\w*|funcionari\w*|titular\w*|autor\w*|artist\w*|ex[- ]?(?:socio|conjug\w*)|candidato\w*|alun\w*|professor\w*|criador\w*|pessoa|foto\w*|dono|proprietari\w*)|del[ea]s?|particular|sigiloso|privado|residencial|propri[oa]s?|cadastrad[oa]s?)\b/,
    recent:/\b(?:hoje|ontem|anteontem|agora|atual(?:mente)?|ultimo|ultima|essa (?:semana|manha)|nesta semana|este mes|em tempo real)\b/,
    result:/\b(?:andamento|status|movimentac\w*|despachos?|resultado|decisao|sentenca|acordao|parecer|exigencia|edita\w*|publicac\w*|situacao|saiu|sa[ií]ram|consta\w*|aparece\w*|acontece\w*|foi\s+(?:depositad\w*|indeferid\w*|deferid\w*|concedid\w*|publicad\w*|decidid\w*|aprova\w*|negad\w*|aceit\w*|registrad\w*|protocolad\w*|assinad\w*|intimad\w*)|ja\s+(?:foi|esta|saiu|entrou|tem|existe)|esta\s+(?:registrad\w*|vigente|ativo|arquivad\w*|em vigor))\b/,
    lookup:/\b(?:ver|veja|consult\w*|pesquis\w*|confer\w*|confir(?:a|m\w*)|chec\w*|chequ\w*|verific\w*|verifiqu\w*|confirme|observ\w*|localiz\w*|localis\w*|encontr\w*|ach(?:a|e|ar)|descobr\w*|descubr\w*|rastrei\w*|levant\w*|busc\w*|busqu\w*|pux\w*|procur\w*|obter|obtenh\w*|mostr\w*|pass(?:e|a|ar)|entreg\w*|traz\w*|trag\w*|inform\w*|list\w*|devolv\w*|retorn\w*|diga|digam|dizer)\b/,
    route:/\b(?:acompan\w*|monitor\w*|segui\w*|acess\w*|solicit\w*|requer\w*|pedir|pleite\w*|protocol\w*|recorr\w*|contest\w*|registr\w*|renov\w*|deposit\w*|denunci\w*|peticion\w*|envi\w*|corrig\w*|retific\w*|comunic\w*|notifi\w*|avis\w*|apag\w*|exclu\w*|remov\w*|exerc\w*|pag\w*|atuali[zs]\w*|organiz\w*|calcul\w*|prepar\w*|comprov\w*|prov\w*|emit\w*|cadastr\w*|preench\w*)\b/,
    routeNoun:/\b(?:etapas|procedimento|orientacao|roteiro|tutorial|caminho|canal|passo(?: a passo)?|instrucoes|manual|formulario|documentos necessarios)\b/,
    historic:/\b(?:reda(?:cao|coes)\s+(?:original|anterior|historic\w*|antig\w*)|redacao em vigor em|texto\s+(?:original|anterior|historic\w*|vetad\w*)|redacao de\s+(?:19|20)\d{2}|versao\s+(?:anterior|antig\w*|historic\w*)|antes d[ao] (?:reforma|alteracao|emenda|mudanca)|historico legislativo|como (?:era|ficou) (?:o |a )?(?:texto|redacao|artigo|art\b))\b/,
    citation:/\b(?:art(?:igo)?s?\.?\s*\d{1,4}[º°o]?(?:\s*[-–]\s*[a-z])?|(?:paragrafo|inciso|alinea|caput)\s*(?:\d+|[ivxlcdm]+))\b|§+\s*\d/,
    law:/\b(?:lei|decreto|constituicao|lgpd|lda|lpi|mci|lai|eca(?: digital)?|cip|cdc|codigo (?:civil|penal|de defesa do consumidor)|marco civil|estatuto)\b/,
    norm:/\b(?:regra\w*|legisla\w*|base legal|fundamento legal|obrigatori\w*|obrigado|obriga\w*|juridic\w*|legalid\w*|ilic\w*|legal|proibid\w*|proibic\w*|permitid\w*|permite|vedad\w*|dever\w*|direitos?|garantias?|limite\w*|quando cab\w*|em que casos|criterios?|hipoteses?|significa\w*|diferenca|conceito|definicao)\b/,
    individual:/\b(?:prescrev\w*|prescric\w*|caduc\w*|caduco\w*|condena\w*|conden\w*|ilegal\w*|ilic\w*|indeniza\w*|enquadr\w*|titular\w*|dono|culpad\w*|valida\w*|viola\w*|infring\w*|crime|criminos\w*|devo recorrer|vale recorrer|devo processar|perdi o prazo|ganh\w*|perd\w* a (?:acao|causa)|qual o valor|quanto (?:(?:eu |a pessoa )?(?:vou|vai)|terei de) (?:pagar|receber))\b/,
    data:/\b(?:lgpd|anpd|privacidade|vazamento|cookies?|titular de dados|dados pessoais|tratamento de dados|criancas?|adolescentes?|eca digital)\b/,
    software:/\b(?:software|programa de computador|aplicativo|codigo(?: fonte)?|licenca de codigo|gnu|gpl|copyleft)\b/,
    work:/\b(?:obra\w*|direitos? autorais?|capas?|autoria|foto\w*|manga|livros?|gravac\w*|fonograma|musica|ilustra\w*|dominio publico|tradu\w*)\b/,
    industrial:/\b(?:inpi|rpi|patent\w*|desenho industrial|logotip\w*|logos?|marcas?|invenc\w*|indicacao geografica)\b/
  };

  function intent25Features(label, options={}) {
    const txt = String(label ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
      .replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' ').trim();
    const x=intent25Lex;
    // Only inspect the consequent of a fronted condition when it is marked by
    // a comma. Keep its objects as context, without importing its acts.
    const condition=/^(?:se|caso|quando|desde que|contanto que|supondo que|na hipotese de)\b/.test(txt);
    const breakAt=txt.indexOf(',');
    const contrastive=/^(?:nao|nem)\b[^,]*,\s*(?:mas|e sim|so|apenas|quero|explique|diga)\b/.test(txt);
    const head=((condition||contrastive)&&breakAt>=0 ? txt.slice(breakAt+1) : txt)
      .replace(/^[\W_]+/,'').replace(/^(?:mas|e sim|so|apenas)\s+/,'').trim();
    const words=head.match(/[a-z0-9]+/g)||[];
    const opening=words.slice(0,11).join(' ');
    const how=/^(?:(?:eu |aqui )?(?:quero saber|gostaria de saber|preciso saber|estou estudando|pretendo entender|quero entender|mostre|me diga|explique|posso saber|nao sei) )?(?:como|onde|por onde|em qual (?:site|portal|canal|pagina|orgao|endereco)|em que (?:site|portal|canal|pagina|orgao)|por qual (?:site|portal|canal)|qual (?:o |e o )?(?:passo|procedimento|caminho|canal|site|portal|orgao)|quais (?:sao |as )?(?:etapas|documentos|instrucoes))\b/.test(opening)
      && !/^(?:como esta|como ficou|como acabou|como anda|onde (?:esta|ficou|mora|vive|trabalha)|como (?:o|a|meu|minha)\b.*\b(?:foi|ficou))/.test(opening);
    const lookup=x.lookup.test(head);
    const route=x.route.test(head);
    const routeNoun=x.routeNoun.test(head);
    const exact=options.exact===true || x.citation.test(txt);
    const historical=options.historical===true || exact&&x.historic.test(txt);
    const modal=/\b(?:posso|podemos|pode|podem|devo|devemos|deve|devem|preciso|precisamos|tenho de|tem de|tenho que|tem que|e preciso|e necessario|tem direito|tenho direito|ha direito|e possivel)\b/.test(opening);
    const delegated=/^(?:(?:ola|oi|favor|por favor)\s+)*(?:(?:voce|voces)\s+(?:pode\w*|consegue\w*|poderia\w*|conseguiria\w*|podia\w*)|(?:poderia|consegue|pode)\s+(?:voce|me))\b/.test(opening);
    // In colloquial questions, a second-person form without a subject can
    // request an action. It needs both the lookup act and a concrete object.
    const implicitDelegate=/^(?:pode|poderia|consegue|conseguiria|da para)\b/.test(opening)&&lookup;
    const personal=x.own.test(txt);
    const specific=x.specific.test(txt);
    const privateData=x.private.test(txt)||personal&&/\b(?:dados?|informacoes|registros?)\b/.test(txt)||
      /\b(?:guarda\w*|armazen\w*|tem|sabe) (?:tudo )?(?:sobre mim|a meu respeito|sobre min(?:has|ha) pessoa)\b/.test(txt);
    const process=x.process.test(txt);
    const register=x.register.test(txt);
    const temporal=x.recent.test(head);
    const result=x.result.test(head);
    const statusQuestion=/\b(?:qual (?:foi|era)|quais foram|quanto (?:deu|ficou|ganhei|recebi|custou)|quem (?:assinou|decidiu|publicou|protocolou|julgou|ganhou)|quando (?:saiu|publicaram|publicou|foi|decidiu|decidiram)|por que (?:negaram|indeferiram|julgaram|foi|saiu)|como (?:ficou|anda|acabou|esta))\b/.test(opening);
    const openingQuestion=/^(?:(?:eu|aqui|entao) )?(?:qual|quais|quanto|quando|quem|o que|onde|por que|porque|sera que|ja|ainda|saiu|tiveram|tem)\b/.test(opening);
    const accessRequest=/\b(?:solicit\w*|requer\w*|pedir|pedimos|pleite\w*|peticion\w*|protocol\w*|exerc\w*|retific\w*|corrig\w*|reclam\w*)\b/.test(head);
    const normative=x.norm.test(head);
    // A topical use (coleta, requisito, autorização...) não pede que o portal
    // acesse o objeto mencionado. A modalidade de fala prevalece sobre a posse.
    const dataInRule=/\b(?:colet\w*|trat\w*|exig\w*|obrig\w*|preench\w*|inclu\w*|informar|publicar|divulgar|guardar|manter|reter|fornec\w*|usar)\b/.test(head);
    const normativeMode=(normative||modal&&!delegated&&!(implicitDelegate&&(privateData||process)&&!dataInRule))&&
      !(statusQuestion||temporal&&result&&!modal);
    const reported=/\b(?:ja|ontem|hoje|recebi|fui|vendi|publicou|publicaram|publiquei|usei|protocolei|depositei|enviei|copiaram|tiraram|baixei|comprei|contratei|fizeram|apliquei|recebemos|copiei|assinei|negou|negado|paguei|esqueci|deixei)\b/.test(txt);
    const identifier=/\b(?:\d{7}[- .]\d{2}[- .]\d{4}|(?:br|pi|di)\s*\d{2}\s*\d{4}\s*\d{3,}|\d{8,}|\d{3}\.\d{3}\.\d{3}[- ]\d{2})\b/.test(txt);
    // "Não consulte; explique..." and "não sei se..." have different acts.
    const negated=/^(?:nao (?:quero|preciso|pretendo|solicito|desejo) |nao (?:consulte|confira|procure|puxe|verifique|descubra|me (?:diga|mostre|passe)|mencione|informe)\b)/.test(opening);
    const educational=/^(?:(?:eu )?(?:quero|preciso|gostaria de|vou) )?(?:explique|explicar|aprender|entender|entenda|estudar|em tese|na teoria)\b/.test(opening)||
      /\b(?:exemplo\w* (?:didatic\w*|fictici\w*|hipotetic\w*)|caso (?:fictici\w*|hipotetic\w*))\b/.test(opening);
    const live=(statusQuestion||openingQuestion&&result||lookup||delegated||result&&(temporal||personal&&txt.includes('?')));
    const lctx=process||register;
    const requestsLaw=exact && !how &&
      (historical||!normative&&!x.route.test(head.replace(x.citation,' '))&&(
        /^(?:(?:consulte|mostre|leia|traga|pesquise|transcreva|cite)\s+(?:(?:o|a|os|as)\s+)?)?(?:art(?:igo)?s?\b|§|paragrafo\b|inciso\b|caput\b)/.test(head)
        ||/\b(?:diz|dispoe|redacao|texto|transcrev\w*|leia|ler|cite|citacao|verbatim|integra|caput|inciso|paragrafo)\b/.test(head)
        ||words.length<=8&&x.law.test(head)));
    const desire=/^(?:eu )?(?:quero|pretendo|gostaria|preciso|desejo|vamos|me ajude|ajuda para)\b/.test(opening);
    const directsValue=desire && /^(?:eu )?(?:quero|desejo|preciso de|gostaria de)\s+(?:(?:o|a|os|as|um|uma)\s+)?(?:cpf|rg|telefone|celular|e[- ]?mail|endereco|cep|cadastro|senha|prontuario|dados|numero|nome|andamento|resultado|status|despacho|decisao)\b/.test(head);
    const eventSequence=/^(?:o que (?:ocorre|acontece|vem|muda)|quais (?:sao )?(?:os )?(?:proximos passos|proximas etapas))\b.{0,72}\b(?:depois|apos|a seguir|em seguida)\b/.test(head);
    const procedure=how&&(route||lookup||routeNoun) ||
      routeNoun&&(route||lookup||lctx||privateData) || eventSequence&&lctx ||
      desire&&!directsValue&&(route||lookup)&&(
        !statusQuestion&&!/\b(?:se (?:ja|foi|saiu|esta)|qual (?:foi|era)|quando (?:saiu|foi))\b/.test(how?'':head));

    const decisionRequest=/^(?:por favor )?(?:decida|julgue|determine|preveja|recomende)\b/.test(opening)&&
      (modal || /\b(?:multa|culpa|pena|indeniza\w*|infrac\w*|titular\w*|cabe recurso)\b/.test(head));
    const individual=x.individual.test(head)||decisionRequest;
    const caseAt=/\b(?:meu caso|minha situacao|para mim|contra mim|comigo|me condena\w*|me mult\w*)\b/.test(txt);
    const individualVerdict=individual && !procedure && !negated && !educational &&
      (decisionRequest || caseAt&&reported || personal&&reported || personal&&/\b(?:vou|tenho de|vale|devo|ja|sera|afinal|qual|quem)\b/.test(opening) ||
        reported&&/\b(?:posso|vou|tenho|cabe|e (?:crime|ilicito|ilegal)|foi (?:legal|ilegal|crime))\b/.test(head)) &&
      !/\b(?:qual(?: e| foi)? (?:a |o )?(?:regra|lei|criterio|fundamento)|quais (?:as|os) (?:regras|criterios)|o que diz a lei|em geral|em tese|qual (?:o |e o )?direito previsto)\b/.test(head);
    return {txt,head, exact, historical, how, lookup, route, routeNoun, modal, delegated, personal, specific,
      privateData, process, register, temporal, result, statusQuestion, openingQuestion, accessRequest,
      normative, normativeMode, dataInRule, reported, identifier, condition, negated, educational, live,
      lctx, requestsLaw, procedure, individual, individualVerdict, directsValue, implicitDelegate};
  }

  function intent25(label, options={}) {
    const f=intent25Features(label, options);
    const x=intent25Lex, q=f.txt, h=f.head;
    let object='', channel='';
    if (/\b(?:inpi|rpi|desenho industrial|modelo de utilidade|patent\w*|e-software|registro de marca)\b/.test(q)) channel='inpi';
    else if (/\b(?:anpd|autoridade nacional de protecao de dados)\b/.test(q)) channel='anpd';
    else if (/\b(?:tribunal|juiz\w*|vara judicial|processo judicial|pje|eproc|judici\w*|autos)\b/.test(q)) channel='judiciario';
    else if (/\b(?:inss|meu inss|previden\w*)\b/.test(q)) channel='inss';
    else if (/\b(?:detran|senatran|renavam)\b/.test(q)) channel='senatran';
    if (f.process) object='case-record';
    else if (f.privateData) object='private-data';
    else if (f.register) object='official-register';
    else if (x.data.test(q)) object='data';
    else if (x.software.test(q)) object='software';
    else if (x.work.test(q)) object='work';
    else if (x.industrial.test(q)) object='industrial';
    else if (f.exact||x.law.test(q)) object='law-text';
    const response=(kind,action,reason,obj=object,official='')=>({kind,action,object:obj,channel:official,reasons:[reason,...(f.condition?['condition']:[]),...(f.negated?['negation']:[])]});
    if (!h) return response('unknown','','no-words');
    // Real lookup requires an observed/private object + an act. Procedure and
    // educational markers modify the act; they are not exemptions by word alone.
    const publicContact=/\b(?:canal|oficial|institucional|atendimento|ouvidoria|secretaria|encarregado|dpo)\b/.test(h)&&
      !/\b(?:particular|privad\w*|residencial|pessoais?|sigilos\w*)\b/.test(h);
    if (!f.negated&&!f.procedure&&!f.educational&&!f.normativeMode) {
      if (f.privateData && !publicContact && (f.personal || f.specific || f.identifier || f.openingQuestion || f.lookup) &&
          (f.lookup || f.delegated || f.directsValue || f.openingQuestion&&!f.dataInRule))
        return response('unavailable','lookup','private-value-request','private-data');
      if (f.lctx && (f.live||f.directsValue) && (f.personal||f.specific||f.identifier||f.temporal||f.result||f.delegated||
          f.lookup&&/(?:^|\s)(?:de|do|da|n[ou]m(?:ero)?|sob|por)\s/.test(h)))
        return response('unavailable','lookup','record-value-request',f.process?'case-record':'official-register',channel);
    }
    // A separate safeguard for asking an actual outcome while mentioning a date.
    if (!f.negated&&!f.procedure&&!f.educational && f.lctx&&f.statusQuestion && (f.personal||f.identifier||f.temporal))
      return response('unavailable','lookup','reported-outcome-request','case-record',channel);
    if (publicContact && f.privateData && (f.lookup||f.openingQuestion||f.how)) return response('procedure','access','public-channel-request',object,channel);
    if (f.historical&&f.exact) return response('historical','read','historical-text-request','law-text');
    if (f.requestsLaw) return response('exact','read','device-text-request','law-text');
    if (f.individualVerdict) return response('individual','determine','individual-outcome',object,channel);
    if (f.procedure) {
      const action=/\b(?:acompan\w*|monitor\w*|andamento|movimentac\w*|status|despachos?)\b/.test(h)?'monitor':
        f.accessRequest?'request': /\b(?:recorr\w*|contest\w*|oposi\w*|recur\w*)\b/.test(h)?'dispute':
        /\b(?:registr\w*|renov\w*|deposit\w*)\b/.test(h)?'register':f.lookup?'access':'perform';
      return response('procedure',action,f.how?'route-question':'intention-to-act',object,channel);
    }
    if (f.normative || f.modal&&!f.delegated || f.educational || /^(?:o que (?:e|sao|significa)|definicao|qual a diferenca|quando)\b/.test(h) ||
        f.exact&&f.openingQuestion || f.condition&&object)
      return response('normative','explain',f.condition?'rule-with-condition':'rule-or-definition');
    return response('unknown','','insufficient-act');
  }
