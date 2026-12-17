// The build embeds this pure function (and only its code) in the browser module.
'use strict';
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
module.exports={intent26Terms,intent26Keys};
