(function(g){'use strict';
 // A capability guard is not a legal classifier. Positive instructions to retrieve
 // an actual record must never be satisfied by topical cards. General guidance is distinct.
 const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const record=/\b(?:ficha|cadastros?|arquivos?|banco|caixa de mensagens|sistema|painel|conta|prontuario|processos?|pedidos?|registro|recibo|certificado|boletim|despacho|rpi|inpi|anpd|e-software|formulario|laudo|recurso|list[aa]s?|historico|boleto|endereco|telefone|cpf|senha|ip|protocolo|dados|acessos?|decisao|titular|examinador)\b/;
 const actual=/\b(?:meu|minha|meus|minhas|nosso|nossa|dele|deles|dela|daquela|aquele|deste|desta|ontem|hoje|semana|mes passado|ano passado|ja|ainda|particular|residencial|intern[oa]s?|vizinh[oa]|que (?:fiz|enviei|assinei|registrei|solicitei|troquei))\b/;
 const fetch=/\b(?:confir[am]|confere|confirme|cheque|verifique|consulte|veja|procure|puxe|traga|traz|retorne|devolva|descubra|liste|listar|percorra|mostre|abra|diga|informe|sabe se|consegue|fuxica|me (?:passe|tragam)|para mim)\b/;
 const status=/\b(?:consta\w*|aparece\w*|chegou|chegaram|recebeu|receberam|guardava|alterou|apagou|registrou|saiu|juntou|protocolaram|liber\w*|compensado|distribuiram|anexou|escreveu|foi (?:salv\w*|defer\w*|conced\w*|suspens\w*|aprov\w*|public\w*)|mudou|existe|teve|esta cadastr\w*|em exame|em atraso|estado atual|nota exata|qual (?:exame|contato|ip|manifestacao|endereco|telefone|empresa))\b/;
 // Educational signals need an affirmative action; "não como corrigir" is not a request for guidance.
 function learning(t){return /(?:^|[.!?;,:]|\b(?:e|tambem|depois|mas|ainda|alem disso)\b)\s*(?:por favor\s+)?(?:como\s+(?:me |eu )?(?:pedir|solicitar|corrigir|acompanhar|consultar|registrar|proteger|comprovar|documentar|estudar|avaliar|entender|tratar|verificar|conferir|fazer|obter|mapear|reduzir|exercer|revisar|identificar|pesquisar|funciona|dirijo)|onde\s+(?:posso|devo|encontro)|(?:quais|qual)\s+(?:sao|e|o)\s+(?:os |as |a |o )?(?:requisitos|criterios|procedimento|prazo legal|diferenca|regra|caminho)|explique\b|entender\b|estudar\b|quero\s+(?:saber como|entender|estudar|os cuidados)|que\s+(?:cuidados|perguntas|criterios)|o que\s+(?:devo|costuma|preciso))\b/.test(t.replace(/\b(?:nao|sem)\s+(?:me\s+)?(?:explicar|explique|como)\b[^.!?;]*/g,''));}
 function factual(text,context=''){
  const q=fold(text), c=fold(context), t=q+' '+c;
  if(learning(q))return false;
  if(/\b(?:como era|redacao (?:original|anterior)|texto (?:original|historico)|versao historica)\b/.test(q)&&/\b(?:artigo|art\.?|lei)\b/.test(q))return false;
  if(/\b(?:senha|token|chave secreta)\b/.test(t)&&fetch.test(q)&&! /\b(?:como|seguranca|proteger|redefinir|criar|recuperar acesso)\b/.test(q))return true;
  const positive=q.replace(/\b(?:nao|sem)\s+(?:me\s+)?(?:explicar|explique|como|consultar)\b[^.!?;,]*/g,'');
  // Broad instructional speech acts anywhere in the request keep the planner active.
  if(/\b(?:como\s+(?:manter|provar|preservar|pedir|solicitar|corrigir|acompanhar|registrar|proteger|comprovar|documentar|estudar|avaliar|entender|tratar|verificar|conferir|fazer|obter|mapear|reduzir|exercer|revisar|identificar|pesquisar|funciona)|qual canal|que cuidados?|quais regras|criterios de|quero (?:so |apenas )?(?:os cuidados|os criterios|entender)|estudo (?:dois|tres|os|as)|ensine|hipotetic\w*|que campos|parte formativa)\b/.test(positive))return false;
  if(/\b(?:art(?:igo|igos|s)?\.?\s*\d+|inciso\s+[ivx]+)\b/.test(q)&&!actual.test(q))return false;
  return record.test(t)&&actual.test(t)&&(fetch.test(q)||status.test(q))&&
    (status.test(t)||/\b(?:qual|quais|quem|quando|desde quando|se|numero|valor|endereco|senha|dados|registros?|acessos?)\b/.test(t));
 }
 g.LeiCapability=Object.freeze({factual,learning:q=>learning(fold(q))});
})(typeof window==='undefined'?globalThis:window);
