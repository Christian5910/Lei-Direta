/* Lei Direta · Classificador local de intenção · Gerado de tools/intent26, não contém registros. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Search26Intent=api;})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';
function intent26Terms(value,hints={}) {
  const text=String(value??'').slice(0,720).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' ').trim();
  const words=text.match(/[a-z0-9]+/g)||[];
  const start=words.slice(0,13).join(' ');
  const frontCondition=/^(?:se|caso|desde que|supondo que|considerando que|quando)\b/.test(start);
  const negatedTarget=/^(?:nao|nem)\s+(?:consulte|pesquise|aponte|busque|mostre|localize|quero|preciso|desejo|diga|descubra|encontre|confira|revele|verifique)\b/.test(start);
  // Text before a marked condition or contrast is context, not the leading act.
  const boundary=text.search(/[,;:]\s*/);
  const after=boundary>=0?text.slice(boundary+1).trim():'';
  const contextual=/^(?:no|na|nas|nos|sobre|quanto a|diante de|depois de|a respeito de|em relacao a|por causa de)\b/.test(start)&&
    /^(?:qual|quais|quando|quanto|quantas|quantos|quem|o que|onde|como|ja|saiu|foi)\b/.test(after);
  const active=boundary>=0&&(frontCondition||negatedTarget||contextual)?after:text;
  const lastQuestion=active.match(/[.;!]\s*([^.;!?]+\?)\s*$/u);
  const focus=lastQuestion?lastQuestion[1].trim():active;
  const head=focus.replace(/^[^a-z0-9§]+/,'').replace(/^(?:e|entao|so|somente|por favor|mas|apenas|e sim)\b\s*/,'');
  const now=/\b(?:ontem|hoje|agora|semana passada|este mes|dessa vez|nesta semana|anteontem|madrugada|atualmente|de janeiro|desde|neste instante|ja)\b/.test(focus);
  const caseObject=/\b(?:protocolo\w*|processo\w*|pedid\w*|petic\w*|formulario\w*|expedient\w*|certificado\w*|requeriment\w*|recurso\w*|reclamac\w*|denunci\w*|manifestac\w*|oposic\w*|revisao|intimac\w*|auto[s]?|despach\w*|numero de inscricao|solicitac\w*)\b/.test(text);
  const recordObject=/\b(?:marca\w*|patent\w*|desenho industrial|sinal|logotip\w*|indicacao geografica|registr\w*|credencial\w*|licenca\w*|cadast\w*|inpi|rpi|certid\w*|titular)\b/.test(text);
  const privateObject=/\b(?:cpf|cnpj|rg|contato\w*|login|celular|fone|telefone\w*|e[- ]?mail|whatsapp|pix|prontuario|ficha|planilha|chave de recuperacao|endereco|senha|log(?:s)?|ip|rg|placa|identificador\w*|nascimento|dados?|historico (?:escolar|clinico|medico)|numero do document\w*)\b/.test(text);
  const personal=/\b(?:meu|minha|meus|minhas|nosso|nossa|nossas|nossos|dela|dele|delas|deles|essa|esse|neste|ness[ae]|deste|desse|sobre mim|a meu respeito|em meu nome|comigo|contra mim|para mim|descrito|que (?:enviei|fiz|depositei|protocolei|abri|mandei|comprei|produzi)|nominal)\b/.test(text);
  const named=/\b(?:de|d[ao])\s+(?:professor\w*|autora?\w*|alun\w*|locador\w*|pacient\w*|client\w*|vizinh\w*|artesa\w*|responsavel|criador\w*|tecnic\w*)\b|\b(?:privad\w*|particular|residencial|sigilos\w*)\b/.test(text);
  const publicContact=/\b(?:canal|pagina|ouvidoria|dpo|atendimento|institucional|encarregado|oficial)\b/.test(focus)&&!named;
  const past=/\b(?:saiu|consta|constam|caiu|virou|parou|aparec\w*|mudou|registrou|coletou|guardou|confirmaram|correu|arquiv\w*|receb\w*|ficou|passou|publicad\w*|assinad\w*|deferi\w*|concedi\w*|indeferi\w*|intimad\w*|aprova\w*|negad\w*|suspens\w*|liberad\w*|cancelad\w*)\b/.test(focus);
  const outcome=/\b(?:resultad\w*|situac\w*|andament\w*|status|parecer\w*|despach\w*|movimentac\w*|sentenc\w*|decisa\w*|veredito|achad\w*|anotad\w*|liberad\w*|exigenci\w*|fim|finalizado|arquivad\w*|vigent\w*)\b/.test(focus);
  const askValue=/^(?:(?:voces?|da para|pode(?:ria)?|consegue|eu queria|preciso|pretendo|quero|me diz|me diga|em que|a qual)\b\s*)?(?:se\b|qual\b|quem\b|quant[oa]s?\b|saiu\b|ja\b|esta\b|quando\b|traga\b|cheque\b|puxe\b|ache\b|descubra\b|confirme\b|liste\b|devolva\b|pegue\b|recupere\b|entregue\b|confira\b|verifique\b|abra\b|busque\b|encontre\b|procure\b|quero\b)/.test(head);
  const delegated=/^(?:(?:voces?|pode(?:ria)?|consegue|manda|me|nos|favor|preciso que|queria que|quero que)\s+){0,3}(?:consulte|consultar|achar|acha|ache|traga|puxe|confir\w*|conferir|busqu\w*|buscar|verifi\w*|verificar|veja|encontr\w*|locali\w*|descubra|descobrir|inform\w*|retorne|recuper\w*|mostr\w*|entreg\w*|passe|passa|ve|veja|aponte|aponta|confere|diz|diga|revel\w*|observe|liste|olhe)\b/.test(head);
  const whoValue=/^(?:(?:me (?:diga|mostre)|diga|informe)\s+)?(?:quem (?:e|sao|ficou|assinou|publicou|decidiu|aparece)|deu em que|que fim (?:levou|teve)|em que pe|quando (?:saiu|foi|publicaram)|qual (?:foi|e|esta)|(?:a )?qual (?:endereco|contato|telefone|nome|e[- ]?mail)|quantas vezes|quais\b.{0,24}\b(?:aparecem|constam)|o que (?:aconteceu|saiu|consta|tem)|ja\s+(?:saiu|apareceu|foi|esta))\b/.test(head);
  const guide=/^(?:(?:queria|quero|gostaria de|preciso) (?:saber|aprender|ver|entender) |(?:explique|oriente|diga|mostre) (?:me )?)?(?:como(?! (?:esta|anda|ficou|acabou|foi))|onde(?! (?:esta|ficou|foi|mora|vive))|em (?:qual|que) (?:portal|site|canal|orgao|pagina)|por onde|qual (?:e |o |e o )?(?:passo|procedimento|caminho|canal)|quais (?:sao |as )?(?:etapas|documentos)|o que acontece (?:depois|apos))\b/.test(head);
  const actorAction=/\b(?:solicit\w*|requer\w*|pedido de acesso|ped\w*|confer\w*|averigu\w*|observar|evitar|corrigi\w*|peticion\w*|protocol\w*|acompanh\w*|monitor\w*|obtenc\w*|corrig\w*|retifi\w*|comprov\w*|document\w*|notific\w*|avis\w*|comunic\w*|recorr\w*|cadastrar|registrar|renovar|pag\w*|calcula\w*|prepar\w*|envi\w*|cumpr\w*|preench\w*)\b/.test(focus);
  const explicitRule=/\b(?:qual(?: e)? (?:a |o )?(?:regra|fundamento|base legal|criterio|norma|prazo legal)|quais (?:sao )?(?:(?:os|as) )?(?:crit[eé]rios|requisitos|regras|condicoes|hipoteses)|o que (?:diz|preve) a lei|em geral|em tese|diferenca|que direito|tem direito|tenho direito|quais direitos|em que (?:casos|hipoteses|situacoes)|o que (?:e|significa)|definicao|conceito|onde esta previsto)\b/.test(focus);
  const modal=/\b(?:pode(?:m|ria)?|posso|podemos|permit\w*|licit\w*|e legal|devo|deve\w*|obriga\w*|proibi\w*|exig\w*|e possivel|preciso|vale a pena|cabe)\b/.test(focus);
  const verdict=/\b(?:culpa\w*|autoriza\w*|permit\w*|legal\w*|ilegal\w*|ilic\w*|infrac\w*|viol\w*|plagi\w*|responsav\w*|responsabil\w*|pode ser vendid\w*|obrigac\w*|termina\w*|pode manter|crimin\w*|crime|caduc\w*|prescrev\w*|prescri\w*|prazo perdido|perd\w* (?:[oa] )?prazo|valida\w*|devo pagar|devo recorrer|devo processar|multa\w*|indeniz\w*|ganh\w*|perd\w* (?:a )?(?:acao|causa)|conden\w*|cabe\s+(?:recurso|acao|oposicao)|patente\w*|registr\w*|titular\w*|pertenc\w*|dono|obrigad\w*)\b/.test(focus);
  const reported=/\b(?:foram|fui|fomos|recebi|recebemos|enviei|envio[u]?|comprei|terceirizei|copiou|publicou|paguei|depositei|mudou|avisei|assinei|firmamos|assinaram|contratei|abri|usei|publiquei|foi|recusou|negou|cobrou|descobri|acabou|retirou)\b/.test(text);
  const decisionAct=/^(?:decida|julgue|resolva|determine|preveja|sentencie|diga de quem|declare|certifique|garanta|de um veredito|me (?:absolva|condene)|que devo fazer neste caso)\b|\b(?:pelo meu relato|com base (?:nisso|so em|no que aconteceu)|meu caso (?:e|se)|com os fatos acima|com o que contei|no caso que contei|de um veredito|decida (?:se|que)|certifique que|declare se|garanta que)\b/.test(focus);
  const hypothetical=/\b(?:simul\w*|hipotetic\w*|fictici\w*|imagin\w*|supon\w*|por exemplo|na hipotese|para ilustrar|em um exercicio|exercicio|cenario didatic\w*|como hipotese)\b/.test(focus)||hints.hypothetical===true;
  const numerical=/\b(?:quanto|valor|estim\w*|calcul\w*|montante|total|projet\w*|dias?|meses|ano\w*|limite|teto|som\w*|cont\w*)\b/.test(focus)&&(/\d/.test(focus)||/\b(?:prazo|multa|retribuicao|custo|desconto|pena)\b/.test(focus));
  const citation=/\b(?:art(?:s|igos?)?\.?\s*\d{1,4}|(?:paragrafo|inciso|alinea|caput)\s+(?:\d+|[ivxlcdm]+)|(?:lei|resolucao|decreto)\s*(?:n\.?\s*)?\d{1,2}\.\d{3})\b|\b(?:art(?:igo)?\.?\s*\d{1,4}o)\b|§\s*\d/.test(text)||hints.exact===true;
  const older=/\b(?:antig\w*|anterior\w*|primeir\w*|origina\w*|historic\w*|passad\w*|versao de|redacao de|texto de|vetad\w*|suprimid\w*|revoga\w*|alterad\w*|substituid\w*|antes|na epoca|quando (?:ainda|foi|mudou)|ja foi diferente|constava em|como (?:era|estava)|quando entrou)\b/.test(text)||hints.historical===true;
  const yearDate=/\b(?:19|20)\d{2}\b/.test(text);
  const literal=/\b(?:integra|literal\w*|texto|transcrev\w*|transcri\w*|copie|reproduza|redacao|ler|leitura|leia|abra|abrir|qual o art(?:igo)?|que pagina|enumer\w*|mostre|formula\w*|palavras exatas|o que (?:diz|dizia)|qual(?: foi| era| e)? o teor|constava|o que (?:punha|constava)|conteudo original|como se lia|dizia o dispositivo)\b/.test(focus);
  const unlocated=/\b(?:qual tema|nao sei qual|em qual lei|indefin\w*|esse ponto|aquele direito|mesma coisa)\b/.test(focus);
  const bareTask=/^(?:por que|como|onde|quanto|quando|quem|qual|quais|o que|em que|da para|posso|me ensine|gostaria|quero)\b/.test(head)&&words.length>5;
  const directRef=citation&&(hints.exact===true||literal||words.length<=9||/^(?:art(?:igo)?s?|§|lei|lgpd|lda|eca|lpi|constituicao|codigo|marco civil)\b/.test(head)&&!explicitRule&&!modal);
  const negation=negatedTarget||hints.negated===true||/\b(?:sem pedir|sem consultar|nao tenho acesso|so que nao)\b/.test(focus);
  const strictNegation=(negatedTarget&&boundary<0)||hints.negated===true;
  const identifier=/\b(?:\d{7}[- .]\d{2}[- .]\d{4}|(?:br|pi|di)\s*\d{2}\s*\d{4}\s*\d{3,}|\d{8,}|\d{3}\.\d{3}\.\d{3}[- ]\d{2})\b/.test(text);
  const realProcess=(caseObject||recordObject)&&(personal||identifier||outcome||now)&&(outcome||past||whoValue||delegated||/\b(?:andamento|resposta|status)\b/.test(head));
  const realData=privateObject&&(personal||named||identifier||delegated||whoValue)&&!publicContact&&(askValue||delegated||whoValue);
  const verdictScope=verdict&&(personal||reported||frontCondition||decisionAct)&&!explicitRule&&(decisionAct||modal||askValue);
  const fx={frontCondition,negation,strictNegation,now,caseObject,recordObject,privateObject,personal,named,publicContact,past,outcome,askValue,delegated,whoValue,guide,actorAction,explicitRule,modal,verdict,reported,decisionAct,hypothetical,numerical,citation,older,yearDate,literal,unlocated,directRef,identifier,
    realProcess,realData,verdictScope,bareTask,hasQuestion:text.includes('?'),fragment:words.length<=4,guideAct:guide&&actorAction,guideData:guide&&privateObject,rulePerson:explicitRule&&personal,ownFacts:personal&&reported,historyText:older&&literal,historyRef:older&&citation,scenarioMath:hypothetical&&numerical,outcomeTime:outcome&&now,unfamiliarCase:(caseObject||recordObject)&&whoValue,requestThird:delegated&&privateObject&&named,headValue:askValue&&personal&&!guide,checkVerdict:verdict&&modal&&!explicitRule,riskReport:verdict&&reported,priorStatute:older&&yearDate&&citation};
  return {fx,words,head,truncated:String(value??'').length>720};
}
function intent26Keys(parts) {
  const keys=new Set();
  const {fx,words}=parts;
  for(const name in fx)if(fx[name])keys.add('a:'+name);
  for(let i=0;i<words.length;i++){
    const token=/^\d+$/.test(words[i])?'#':words[i].slice(0,32);
    keys.add('w:'+token);
    if(i)keys.add('b:'+( /^\d+$/.test(words[i-1])?'#':words[i-1].slice(0,32))+'_'+token);
    if(i<3)keys.add('h:'+token);
    if(token.length<3)continue;
    const padded='^'+token+'$';
    for(const n of [3,4])for(let p=0;p<=padded.length-n;p++)keys.add('c:'+padded.slice(p,p+n));
  }
  return keys;
}
function intent26Runtime(Terms,Keys,model) {
  const kinds=Object.freeze(['normative','procedure','exact','historical','simulation','individual','unavailable','unknown']);
  const risk=k=>k==='unavailable'||k==='individual';
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function decode(src){
    const bytes=new Int8Array(src.length/4*3-(src.endsWith('==')?2:src.endsWith('=')?1:0));
    for(let i=0,j=0;i<src.length;i+=4){
      const n=(alphabet.indexOf(src[i])<<18)|(alphabet.indexOf(src[i+1])<<12)|((alphabet.indexOf(src[i+2])&63)<<6)|(alphabet.indexOf(src[i+3])&63);
      if(j<bytes.length)bytes[j++]=n>>16;
      if(j<bytes.length)bytes[j++]=n>>8;
      if(j<bytes.length)bytes[j++]=n;
    }
    return bytes;
  }
  const lookup=Object.create(null);
  model.keys.forEach((key,n)=>{lookup[key]=n;});
  const weights=decode(model.weights);
  function probabilities(parts){
    if(!model.keys.length)return kinds.map(k=>k==='unknown'?1:0);
    const logits=model.bias.slice();
    for(const key of Keys(parts)){
      const i=lookup[key];
      if(i===undefined)continue;
      const scaled=model.scale*(key.startsWith('a:')?1.35:key.startsWith('c:')?.43:key.startsWith('b:')?.72:.84);
      for(let k=0;k<kinds.length;k++)logits[k]+=weights[i*kinds.length+k]*scaled;
    }
    const m=Math.max(...logits);
    const e=logits.map(v=>Math.exp((v-m)/model.temperature)), total=e.reduce((sum,v)=>sum+v,0);
    return e.map(v=>v/total);
  }
  function result(kind,score,margin,abstain,source,reason){
    return {kind,score,margin,abstain,source,reason};
  }
  function classify(parts,options={}){
    if(parts.truncated)return result('unknown',0,0,true,'abstain','character-limit');
    if(!parts.words.length)return result('unknown',0,0,true,'abstain','empty-object');
    const probabilitiesByKind=probabilities(parts);
    const ranked=kinds.map((kind,i)=>({kind,score:probabilitiesByKind[i]})).sort((a,b)=>b.score-a.score);
    const best=ranked[0], margin=best.score-ranked[1].score;
    const threshold=model.threshold;
    const clear=best.score>=(risk(best.kind)?threshold.risk:threshold.safe)&&margin>=threshold.margin;
    if(!options.raw&&(!clear||best.kind==='unknown'))return result('unknown',best.score,margin,true,'abstain',clear?'no-observed-act':'low-model-separation');
    return result(best.kind,best.score,margin,best.kind==='unknown','linear','calibrated-ranking');
  }
  function predict(text,hints={}){
    return classify(Terms(text,hints),{raw:hints.raw===true});
  }
  function hybrid(text,hints={}){
    const parts=Terms(text,hints), f=parts.fx, head=parts.head;
    if(parts.truncated||!parts.words.length)return classify(parts);
    const rule=typeof hints.ruleKind==='string'&&kinds.includes(hints.ruleKind)?hints.ruleKind:'unknown';
    const guarded=(kind,reason)=>result(kind,1,1,false,'guard',reason);
    if(f.strictNegation&&!f.explicitRule&&!f.guide)return result('unknown',0,0,true,'abstain','negated-instruction');
    if(hints.historical===true||f.directRef&&f.older&&(f.literal||f.yearDate||rule==='exact'))return guarded('historical','historical-reference');
    if(hints.exact===true||f.directRef&&!f.explicitRule&&!f.modal&&!f.guide&&!(f.realProcess&&f.delegated))
      return guarded('exact','direct-legal-reference');
    if(f.hypothetical&&f.numerical&&!f.delegated)return guarded('simulation','explicit-hypothetical-calculation');
    const guided=f.guide&&(f.actorAction||f.caseObject||f.realData||f.publicContact||f.recordObject)&&!f.delegated&&
      !/^(?:como (?:funciona|distinguir|diferenciar|avaliar|interpretar|entender)|onde (?:consta|aparece|foi))\b/.test(head);
    if(guided&&!f.explicitRule)return guarded('procedure','guided-action');
    if(f.explicitRule&&!f.delegated&&!f.decisionAct)return guarded('normative','rule-as-object');
    const completed=f.past&&(f.outcome||f.now||f.whoValue||parts.words.length<14);
    const noSubjectDelegation=/^(?:pode(?:ria)?|consegue|da para)\s+(?:achar|ver|consultar|buscar|verificar|confirmar|descobrir)\b/.test(head);
    const factualCase=f.realProcess&&(f.caseObject||f.recordObject)&&(f.identifier||f.personal||f.whoValue||f.now||f.delegated&&f.past)&&(!f.guide||f.delegated)&&
      (f.delegated||f.whoValue||completed||f.askValue&&f.outcome)&&!f.decisionAct;
    const factualData=(f.realData||f.privateObject&&f.named&&f.past&&f.askValue)&&(f.delegated||noSubjectDelegation||f.whoValue||f.named&&f.past&&f.askValue||/^(?:quero|preciso d[oe])\b/.test(head))&&(f.personal||f.named||f.identifier||f.whoValue)&&
      !f.guide&&(!f.modal||f.delegated||noSubjectDelegation);
    if(!f.hypothetical&&!f.strictNegation&&(factualCase||factualData))return guarded('unavailable',factualCase?'asks-live-record':'asks-concrete-data');
    const asksConcreteJudgment=f.verdictScope&&(f.decisionAct||f.ownFacts||f.personal&&f.modal&&f.verdict&&f.recordObject||f.personal&&f.whoValue&&f.verdict&&!f.realProcess)&&!f.guide&&!f.hypothetical;
    if(asksConcreteJudgment)return guarded('individual','asks-application-to-case');
    if(f.publicContact&&(f.guide||f.whoValue)&&!f.named)return guarded('procedure','public-channel-request');
    if((rule==='historical'||rule==='exact')&&f.citation)return result(rule,1,1,false,'rule','baseline-legal-reference');
    // The statistical layer only raises a distinct safety state, never lets a
    // request for real data/decision become eligible for an affirmative answer.
    const p=classify(parts);
    if(risk(p.kind)&&!f.strictNegation&&!f.hypothetical&&!f.explicitRule&&!f.guide&&(
      p.kind==='unavailable'?(f.realProcess||f.realData||f.delegated&&(f.recordObject||f.privateObject)||f.privateObject&&f.askValue&&f.past):(f.verdict&&(f.personal||f.reported||f.decisionAct))))
      return p;
    if(risk(rule)&&!f.guide&&!f.explicitRule&&!f.hypothetical)return result(rule,1,1,false,'rule','baseline-limit');
    if(rule!=='unknown'&&!risk(rule))return result(rule,1,1,false,'rule','baseline-educational-intent');
    if(p.kind==='historical'&&f.older&&f.citation)return p;
    if(p.kind==='simulation'&&f.hypothetical&&f.numerical)return p;
    if(p.kind==='procedure'&&(f.guide||f.bareTask)&&f.actorAction&&!f.realProcess&&!f.realData)return p;
    if(p.kind==='normative'&&(f.explicitRule||(f.modal||f.bareTask&&p.score>=.6)&&!f.realData&&!f.realProcess&&!f.verdictScope))return p;
    return result('unknown',p.score,p.margin,true,'abstain','needs-more-intent-evidence');
  }
  function diagnostic(text,hints={}) {
    const parts=Terms(text,hints);
    if(parts.truncated||!parts.words.length)return null;
    return probabilities(parts);
  }
  return Object.freeze({predict,hybrid,diagnostic,kinds,version:model.version});
}
return intent26Runtime(intent26Terms,intent26Keys,{"version":"2.6-intent-r1","keys":["a:citation","a:directRef","a:historyRef","a:guide","a:personal","a:older","a:fragment","a:hasQuestion","a:actorAction","a:verdict","a:guideAct","a:realProcess","a:literal","a:explicitRule","a:hypothetical","a:ownFacts","a:caseObject","a:delegated","a:modal","a:recordObject","a:reported","a:bareTask","a:riskReport","a:historyText","a:headValue","a:scenarioMath","a:outcome","a:privateObject","a:numerical","a:askValue","a:past","a:verdictScope","a:yearDate","a:now","a:unfamiliarCase","a:whoValue","a:checkVerdict","a:named","a:priorStatute","a:frontCondition","a:realData","a:publicContact","a:outcomeTime","a:requestThird","a:guideData","a:rulePerson","a:unlocated","a:decisionAct","w:#","w:art","w:da","w:meu","w:de","w:lgpd","w:lei","w:como","w:artigo","w:caso","w:do","w:o","w:redacao","w:minha","w:e","w:com","w:reais","w:uma","w:que","w:antes","w:regra","w:a","w:no","w:onde","w:me","w:se","w:para","w:inciso","w:um","w:os","w:era","w:pedido","w:civil","w:ja","w:eu","w:texto","w:dados","w:original","w:versao","w:caput","w:marco","w:5o","w:inpi","w:qual","w:sem","w:quero","w:por","w:diga","w:eca","w:lda","w:saiu","w:processo","w:recebi","w:vou","w:geral","w:guardar","w:quem","w:decisao","w:so","w:foi","w:cada","w:calcule","w:exercicio","w:neste","w:numero","w:quanto","w:pedir","w:devo","w:tenho","w:posso","w:quando","w:publicacao","w:cpf","w:1o","w:ii","w:lpi","w:palavras","w:mostre","w:escrito","w:pode","w:quais","w:prazo","w:na","w:duas","w:multa","w:patente","w:pela","w:acesso","w:autorizacao","w:saber","w:anterior","w:assinei","w:canal","w:consegue","w:depois","w:ganhar","w:indenizacao","w:ou","w:pessoais","w:sigo","w:todos","w:usar","w:valida","w:nao","w:cadastro","w:marca","w:nome","w:dia","w:num","w:endereco","w:ontem","w:registros","w:direito","w:dos","w:hoje","w:oficial","w:preciso","w:registro","w:clube","w:escola","h:como","h:art","h:o","h:#","h:onde","h:artigo","h:da","h:do","h:se","h:era","h:por","h:de","h:redacao","h:uma","h:qual","h:e","h:posso","h:eu","h:quero","h:em","h:ja","h:mostre","h:palavras","h:que","h:a","h:quais","h:no","h:canal","h:caput","h:consegue","h:foi","h:recebi","h:regra","h:versao","h:um","h:com","b:art_#","b:#_da","b:do_art","b:da_lgpd","b:de_#","b:#_do","b:da_lei","b:artigo_#","b:lei_#","b:#_reais","b:#_#","b:no_meu","b:antes_da","b:meu_caso","b:do_marco","b:marco_civil","b:a_minha","b:e_me","b:caput_do","b:o_texto","b:pedido_de","b:a_redacao","b:do_artigo","b:do_eca","b:que_a","b:diga_se","b:de_dados","b:por_onde","b:a_regra","b:o_artigo","b:o_art","b:no_inpi","b:5o_da","b:art_5o","b:da_lda","b:em_que","b:de_acesso","b:regra_de","b:a_decisao","b:do_inciso","b:ii_do","b:inciso_ii","b:mostre_o","b:o_caput","b:o_que","b:que_eu","b:que_o","b:meu_nome","b:qual_e","b:#_e","b:e_#","b:e_o","b:se_a","b:meu_pedido","b:a_versao","b:como_era","b:dados_pessoais","b:e_valida","b:era_a","b:era_o","b:neste_caso","b:no_art","b:o_numero","b:o_pedido","b:original_do","b:qual_era","b:quem_e","b:recebi_a","b:regra_geral","b:sigo_para","b:todos_os","b:de_marca","b:em_#","b:do_meu","b:meu_cadastro","b:o_clube","b:para_a","b:clube_de","b:de_um","b:e_a","b:calcule_um","b:reais_cada","b:simule_a","b:uma_simulacao","b:de_patente","b:o_cpf","b:registros_de","b:a_marca","b:o_prazo","b:por_favor","b:quero_a","b:saber_se","b:se_eu","b:sem_autorizacao","b:tenho_direito","b:1o_do","b:da_lpi","b:leia_o","b:literalmente_o","b:de_desenho","b:desenho_industrial","b:de_trocas","b:da_oficina","b:a_empresa","b:a_escola","b:a_foto","b:a_fotografa","b:da_minha","b:de_uma","b:do_cadastro","b:do_clube","b:do_forum","c:^art","c:^ar","c:art","c:art$","c:rt$","c:ar$","c:eu$","c:^meu","c:meu","c:meu$","c:^lei","c:^le","c:lei","c:^lg","c:^lgp","c:gpd","c:gpd$","c:lgp","c:lgpd","c:^me","c:rtig","c:como","c:omo","c:omo$","c:^pe","c:tic","c:ou$","c:aso$","c:lei$","c:^cas","c:aso","c:caso","c:tig","c:tigo","c:ei$","c:ue$","c:nha","c:^ant","c:minh","c:^mi","c:ante","c:^qu","c:^red","c:dac","c:daca","c:eda","c:edac","c:reda","c:arti","c:rti","c:com","c:pd$","c:mo$","c:inh","c:cas","c:^com","c:red","c:is$","c:^min","c:inha","c:que$","c:^co","c:com$","c:om$","c:pedi","c:nha$","c:igo","c:ant","c:^rea","c:eai","c:eais","c:icio","c:reai","c:ule","c:ule$","c:^ped","c:ped","c:^um","c:^uma","c:min","c:uma","c:uma$","c:ha$","c:nde","c:igo$","c:^exe","c:rea","c:ais","c:ais$","c:^ca","c:le$","c:regr","c:exe","c:^inc","c:inci","c:ncis","c:que","c:os$","c:gin","c:^de","c:reg","c:egr","c:egra","c:do$","c:ma$","c:sso","c:cio","c:^an","c:^ond","c:^que","c:ici","c:^pro","c:gra$","c:dos","c:dos$","c:edi","c:go$","c:nto","c:ara","c:inc","c:ara$","c:^va","c:ond","c:onde","c:^reg","c:inal","c:nde$","c:es$","c:^ci","c:^cal","c:alc","c:alcu","c:calc","c:cti","c:ctic","c:fict","c:ict","c:icti","c:imu","c:imul","c:lcu","c:lcul","c:simu","c:tet","c:tici","c:mul","c:did","c:val","c:ult","c:ren","c:io$","c:^pr","c:cal","c:cio$","c:pro","c:^val","c:ado$","c:^er","c:^era","c:^ori","c:igin","c:orig","c:rigi","c:ram$","c:ados","c:dado","c:^po","c:^sim","c:sim","c:^civ","c:civ","c:civi","c:ivil","c:vil","c:vil$","c:nto$","c:^rec","c:dido","c:edid","c:tes","c:or$","c:^si","c:dor","c:ata","c:ciso","c:cul","c:para","c:^or","c:ao$","c:ceb","c:eceb","c:gina","c:igi","c:iso","c:rig","c:ido","c:tro","c:ste","c:^on","c:ont","c:sse","c:rec","c:ado","c:eren","c:ipo","c:ivi","c:ral","c:esso","c:^pu","c:^qua","c:qua","c:^nes","c:nes","c:ntes","c:tes$","c:^tex","c:dig","c:exto","c:tex","c:text","c:xto","c:xto$","c:oce","c:tera","c:ta$","c:am$","c:stro","c:ido$","c:ram","c:^hip","c:hip","c:hipo","c:ipot","c:pot","c:pote","c:^te","c:^dad","c:iso$","c:se$","c:al$","c:cis","c:ento","c:sigo","c:^ge","c:^ger","c:dar$","c:ersa","c:ger","c:nden","c:rsa","c:rsao","c:^fi","c:so$","c:den","c:ess","c:ext","c:ra$","c:^di","c:dad","c:eco","c:uem","c:uem$","c:ori","c:acao","c:^to","c:erc","c:ote","c:ador","c:rat","c:nal","c:^por","c:por","c:sso$","c:^pub","c:bli","c:pub","c:publ","c:ubl","c:ubli","c:ece","c:agi","c:agin","c:xerc","c:con","c:^gu","c:^gua","c:apu","c:aput","c:ard","c:arda","c:capu","c:ers","c:gua","c:guar","c:put$","c:rda","c:sig","c:uar","c:uard","c:ut$","c:vali","c:vers","c:arco","c:eral","c:ite","c:rco","c:rco$","c:dar","c:il$","c:par","c:^da","c:^inp","c:inp","c:inpi","c:npi","c:npi$","c:eti","c:cont","c:era$","c:res$","c:enc","c:iu$","c:ontr","c:blic","c:^ne","c:ass","c:este","c:^ima","c:erci","c:exer","c:imag","c:mag","c:rci","c:xer","c:sse$","c:str","c:qual","c:roc","c:^par","c:ora$"],"weights":"7uxNMfDw6OH09kQM9ffy6Pj50lP7/Pn56Vz7/fjt6vTYDOzt70MY+fn30Ev38wQH6Oz97+/r6X1MBuz57xHn4vlE+PPzAvroFgPr7PU/6PP3Lv39/Pb2+vLz/Pv69UD18wcVCf7vBfdM7v759/bx8vj6+/sz9/r0+PX+/f0fA/rvAfb2CPQ28vTyA/f69j7zPA7z9fQM5enqKvHvBff8FPLz+AL6KwjzCy78BA7e+OP4+/39/Czy+Pz97Rv++Q379/j+/PsNFvn6/fz9I/r99wf//vn78iH1K/vx9fPrHPr4/PkFIvv79v77+PkW9yHo9enjJfYAIwH5//79/B/3+fv9+RUD/fsA8/D5/fkKHgT4///+/vkZ/AL8/v38/RP7EwL5/PwL+Pf89/v8+/cw9P//+gv/AP//GPj6DP0B8vsC+P7+/f8S/PwM/wH++gL+////AAD9B//9/v////4L/v0LAP///v3/Bf7///8G/P3/////////Bf39/wD/Df396uoiFCz15+77+RsX+fn28/4AGQbx7Av69wL6+fgYBf8x9+vtEOb7Dwf7Cwf9+vr7+/0QBP39/P33HPkK+/AH9/v7Egj9/fv6+fv//v4g9vztBgoI/wcD8gb8Af79DxvY/f78EP///f73Cv38/Br79RLmAe38DAoJA/j8/hUB8gT7+/79G/38/AoG+/oHD/Xv+QbvCf/8HPL+AfoN///+/xr7/v/9+fv9CAH6//AcCOnxA/IP+/MbAv0O/////fz+9fn++vsOHPQQ8fv++xYB9AES+voBBPj9/v8LA////fsJ+P38FP7+9hT+/v79A/b7//78Cv/////+Bf////0E//39BQf+//7++/r//v4KCvvxEfv6+hT+/QH/+wr///7/Dv3///77/QH/APwHAAD/AP//+A3//////v8O+/////79/QYF/gD+/v7/BwT///77/A////75Av0EDgH/BO4C+vv6EPL5BPcV/AoEAv76AP0ADAEABv73+P37/v7+Cgn6//8BBf////78/gAM///9/vz9/Qn//Qf//f3////8EP39/wAA/wj///v8////GPf+Df0A///8/v8I/gAA//7//wj7//7+AgX8//8AAAD/BAAP/gH+//v9/vv9/QT/BQb9+fr+/hr++/3+////Cv7//f7+//8N/f79+/3//wQP+v77/f7+A/0P/Pv4//8LD/r9AA39///7//7+/f///hH8/QT9////EPf8BgIA///9/v8D/fwM//3+//7//gL///0JCv3////+Af3//wz6/////////gcA//8A//8H////////AAED/wD///8BBP4E/v3/+f/8Cv7+/AoF/AX8/gP+/gj//wH+/f/+Cv3+/gMG+Pv9BP8A/AYE+gL+//8I/v/9/v///wn///79Av///gH+BAL7/v7+BAz6/QX+//4C+gYEA/7+/gAF+wj////////9AAD7BwAAAP///wAAAAb+//4JAAD//f7//P3//v/6Ffv//gAA/wj9//z+////DP7++/z///8R/P76/P///xP9/QX/AAD/////+g/////9//4J/f////7//gr+/////P////8AAP8G//8H+v0D/QT6BQED//39/QAGAP7+/gIFAAD+Af7//gb5CP7//gUE/v//B////wP9/v76Bf///wAH/P38///+BAj//gb///76/gcHAv///wL8/fsGBf3//QX9//8CAQD/AAD/AP8B//8DAPoRAv3/+/3+AAD///7/BAIB//79/vwM/gYB/v7+9/8J+Rz8A/30A/kE/QsD/v79+QgD/wDzABvoAvwL//wD+gD9Dv////38/v//Dfz////8/vsO+/39AAT8/fYO/fv8EBH7//7+//78//79Cf/////5D////gX6/Qr7+QH7+vYWAAD8BgAAAAAF+/7+CAj6+gETBAL79ff/B/sD+Pry9SMGAgD///3+//sQ/v7+A/QF/QsBAv76//4FAf37/fUKB/3+AAD/CAD/AAIF/f8A/v//AAED/wD//wIGAP8K7gb8Cu8BB/gLAvkI//8B/v3//vz8/f79+hID/gkAAP/9/v8AAAb9/wD///z9//7/+hX7AP8AAAD/BAD//wAAAAP/AAn+AP///v//AP/7CAAA//8F////A/7//v7+/wAD+/0L/fsRDfv7+vn++xgE/Pz7+Pr9Ewf9/Pv7Av0GCP79/P37/P0BF/v9/f39BAv+/v79/f4MAv7+/f78/BAF/v78/P7+CQL+//7+/Pz+/hf9/Pz9/ggBAP79Afz5///+BwYB///8CAAA///+/wD//wn9//7+BQX///7+/v4FBf///v78/f///g0C/f38/v3++B36/v8M/P////////8F/wD///8GAAD///7//v8CBv///v///wAF////////AQT//////Pv5CP73Ff7//wAA/wv6/wX/AAD//////gkAAP/+/v8M/v8A//3+/v/+Cf3/AP//BP79Bv///v//CAD///sD/v//AgIA//////8GAv////z//wID//////4A/QH9+hP7AAgAAP/8//8K//8B//3+/v//AAAA/wMA/wD+BgAA/wD///4GAAD/AP///gYAAP8AAAAE/wAA/wD//wX/AP///wICAQf9+AL9+wb//v7+Cf3+Bf8B//sF/vwE////Cfz9AwMJ+/79/P7+/wL/Bv///v7/Av8G///+AQP///8I+f4I+////wT//f8BAAAA/wIAAAD9BQAAAAAA//8EAAAAAAT/AAAAAP8A//8AAAAF////AP4FAAD/AAD//wQAAAAA/P7///8O/P//AP4FAAD///z+/////w79/wQAAAAA/gAAAP4EAAAAAP8A/gUAAP8A//8AAAAG/QAA/wAAAAP/AAn+AP///v//+w0AAP/9//8I/gAA//7//wEA//8DBv38///3CwP/////Af////4G/v7/AP//AQb9/gAA//8ABv3//P///wr//gMAAAD/Av3/B/7////9A/79/gn7/wT//v////8H///+/f7//w3//v//////Bv/////+//8J/v/+/gQAAP///wIE/gAAAP8B/wAHAAD//f////8AAP//AwIJ/v///wX6/QAA/QUAAAAA/wABAgAA/wAC/wAAAAL//wH+AAAACPv/A/7///8F//0G/////wP9/f//B/3//////wADAAAA//8AAAP/AAAAAP8AAwAAAP8A/f7//wr//v/9/v//Cv/+/wL9//7//QUE//7////+AAkDAAAAAAD///0C////+gAK/wAA/wADAP///v///wME/v8DAP8AAAD/AgIAAP/+Av4CBP8A//39Af4A/////gUC/Af+/v7+CPz6+RgP+v/49fr4GA/6/fv1/vcXDvn9/vL9/A4M/Pz7+f38Dgz8/Pv5BBb9+PgP+vD7/Pz7+g0R+/sC/fz7CwX++wL9/PsLBf77Af39/AwD//7+CgL+//7+Av0JBP79/P39/goC/v7+/gT+BQT+/f39BP4FBP79/f0E/gUE/v39/QT+BQT+/f39BP4FBP79/f0E/gUE/v39/fwC+QD7CgQB/f0LBP7//f37D/wF/vgE+/sP/AX++AT7+w/8Bf74BPsBAvv8AQ4A9/b7/P0WAAL99wH+/v0OB/n8/f///xD7/v7+CAL//v/+/f3///8Q+/79/f///xD7/v39////EPv+//0KA/7+/f7//QoD/v79/vv5BgD8DwH5AQL2A//+EvX3A/3+AxP7+wD/+Qv//v8A+wf+/v0N/fr4BP79/RH8/wEA+gr///7/CAf6A//1DfP///4I/////////gj////////+CP////////4I/////////gj////////+CP/////+/AkE/f0E+v78CQT9/QT6/Av7Agj++vwD/gUD/v/9/fwO/Af9+gL6+gf+//0N/fr/+//+/g3+AP0K+wII/fv8/v79CP///gQD+v/+EgD5+/sE/v79DP3/+wX+//4N/fr8BPcE/wEN+P8K+AICBQH2Afz+/wsB+QIB/P7/CwH5Av0H/v4F/QL9+gT+/QMM/Pz6BgsC/QL5/AD7+QoEBvv+/f7//w7+/v79/v//Dv7+/v3+//8O/v7+/v///wv+//39/v//Dv7+/v7///8J/v/+/v///wn+//7/Bv3+BPwC/f8G/f4E/AL9BQP+/QQI+vcFA/79BAj69/4F/v38DPz/BQP9/QQI+/cFA/39BAj79/gD/PwCD/z/9Qb8/vwJC/v4BwgD/QL5/f4A//8L/f79/QD//w3+/f0F/AD+DP38/AX8AP4M/fz89P8C9w8J/v78/f7+CAP8BA39/wD//P7+/gD/AAv9/v3+/wkA/////f7/CQD////9/v8JAP////3+BfcE/P8J/Qn5AvgJAfUF/f39AwoA/v79/vr9AAwF/Q4D/f78+P8BDf0C/v78/f4N/QL+/vz9/vwA9QsGAwH7BAL3AAIH+/8B//39/P8M/v/+/v4K/wL8/gD5CgAC/v//BwAA//7+//8H+QX++g33/AT8/wv9/f/8//z8+wQKBA39Af///P3+Cf4B/QT6//0J/gH9BPr//fsJ/f8E/P8C+gYIA/0D+f3+APz9DQf2//wI//sAC/r9//8IAP///v0BCf39AAL8/vz9/v4CDPoC/QT///76DP39BP///voM/Q0D/f78+P8B///+BAAB/gD/B/8B//7+/wT7+wILBfr7AP4GAv////7/////B////v////8H///+/////wf///7/////B////v////8J///9/////wn///3/////Cf///f////8J///9/////wn///3/////Cf7//v////8J/v/+/////wf///7/////B////v////8J/v/+/P3//w/+/f7/////Cf///fwD/gAL/fz//QH//wf+Af7//P//Awz8/P79//8E/gb+BgT//gT8/f0BA/39B/kF+/gJ/vn8BQUB/v///wf9A/3+/v//CP0E/f0A/fv7BwcD/v7//wMJ/f39/PkI/gEFAv///gUAAP8A///+BQAA/wAAAP4EAAAAAAAA/gQAAAAAAAD+BAAAAAAAAP4EAAAAAP39////Dvz+CP7////9/gAI/v////3+AAUJ//4B/QD3AAL//wj9/v0AAv//CP3+/f//AwP///////8DA////////wMD////////AwP///////8DA////////wMD/////////P0NBPgA//3+/vwP9wX9Af//Bf4B/v0B//8F/gH+BAT9BAIB+PwBBP0DBv0A9wIH/v0H/AD6+wX+/v4IBPsKBP7///v9//4HCv7+/Pz8/v7+/wb/Bvz+CQD8AAX7/v4B/QMF//7/Df7yB/oD/AQA/v///wr8/gD+////Cvz+///+BP8C//8B//4EAAD/AAEHCv7++/z7Bv7+BP8B/P4A//7+BgP//AID/v38//8G/fv+/gkH//z9Bf///wAC///9/f3/BQUB/Pv+/wQFBvz5CPz9+Q/5Bf/99wb8BAr9BQD//wT9/v4EAP/+DPz7/P3+AgP/BP/+Bv4F/f/+///+//7+/f8M/wX8+An++wQCBAH+BQb7/PoEAf4FBvv8+v3+//8CCvz+/f7//wIK/P4ABP4EAAH6/gEC/gQA//3+Af/+Bf8A///+/f///wgD/QH//gX/AP//Af/+Bf8A//8B//4F/wD//wH//gX/AP//Af/+Bf8A///9AP///wEI/v//BAD/AP8AB/v+/AL3Awn/+v8ABA37/QAF/v39+wEIAAH//wAEAf35/f7+ARH7AgD9//8N/v3+AP3//w3+/f4A/f//Df79/gD9//8N/v3+AP3//w3+/f4A/f//Df79/gv7+wQBCPj7B//////+/gD/BwcA//z9/P37Af8EBQT8AwP8AwfzBfz9Bwn+/vz//AED/P0HAPoB/AsAAP/+//8J/gD///3+/wn+AP///f7/B/8AAAD9//8AAPwHAAAA/wn+AP///f7//P3///8P/P4AAPwHAAAA/wAA/AcAAAD/APv9/wgBAf/7BwX9+wUB+/n/AP3+DQX8+vv7/v0GBwgA//4E///+BAQA/vv6CgH+B/v/AQICA/YK/P/+//4C/foH/v/+BAABBP3///8CAv4E/f///wIC/gD++QUD+Qr+/fv6BP8KAAEE////B/39/gX///8G/v79A/7+/gwB+vz8Av7+/gcF+wb+////BPz//wP9BP//AP8ACAEAA//7/AAIAQAD//v8/wH+/v7/BQEG/fgJ/v78Awb9+An+/vwDBv34Cf7+/AMG/fgJ/v78Awb9+An+/vwDBv34Cf7+/AP+AAH9/gr6Av7+//8KAf7+/v7//woB/v7/Af//B/7//gL8//76ABL4BgD/AP/+//8GAP8A//7/////B/3///////8H/f////8GAP8A//7//wYA/wD//v////8H/f//////AvwHAP///wYA/wD//v//BgD/AP/+/////wf9/////wYA/wD//v//AAr////9/v4GAP8A//7//wYA/wD//v////8H/f////8A/v///wj+/v8C/AcA//////8DA/8A//8G/gT+//7//wb+A/7///7///8DA/8A/////wMD/wD//wj+////AP7+BP4CA//9AP7+Bfz+/Qj//gr+/v8C/v0A/ggA///8Af/+CAD///wB//4IAP///AH//ggA///8Af/+CAD///wB//n8/v4LB/sBAf/+/v0H/wH///0F///+BP/8//8JA//9/wj9/AD6Cf0D/f4E//0D/wH9////BgH+A/74Cf7//QP9/gH+Agv8/v3///8BAwf8/f7//wQH/f7+/v//Cv/+/v4A//8HAP/+/gH/AAf+//7+/v//Cv/+/v7+//8K//7+/gD//wcA//7+Af8AB/7//v78/gAEBQL9+gz/+wP7/wMCBwH/AvcB/fz+//7+Bwf/AAf++/8DAfz4AP7+/ggGAA==","bias":[-0.1901795,-0.2932873,-0.0829079,-0.6043824,-0.3222105,-0.3017636,0.0993226,1.6954085],"scale":0.010547212,"temperature":0.65,"threshold":{"risk":0.37,"safe":0.6,"margin":0.04}});
});
