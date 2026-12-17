(function (g) {
  'use strict';
  const idx = g.SEARCH_INDEX;
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const stop = new Set(idx.stop);
  const tok = s => (norm(s).match(/[a-z0-9]+/g) || []).filter(x => x.length > 1 && !stop.has(x));
  const vocabulary = new Map(Object.entries(idx.vocabulary));
  const byLength = new Map();
  const byPrefix = new Map();
  for (const word of vocabulary.keys()) {
    if (!byLength.has(word.length)) byLength.set(word.length, []);
    byLength.get(word.length).push(word);
    for (let length = 3; length < Math.min(20, word.length); length++) {
      const prefix = word.slice(0, length);
      if (!byPrefix.has(prefix)) byPrefix.set(prefix, []);
      byPrefix.get(prefix).push(word);
    }
  }
  for (const bucket of byPrefix.values()) bucket.sort((a,b) => a.length-b.length || a.localeCompare(b));

  function oneEdit(a,b) {
    if(a.length>b.length)return oneEdit(b,a);
    if(b.length-a.length>1)return false;
    let l=0;while(l<a.length&&a[l]===b[l])l++;
    if(a.length<b.length)return a.slice(l)===b.slice(l+1);
    return l<a.length&&(a.slice(l+1)===b.slice(l+1)||
      (a[l]===b[l+1]&&a[l+1]===b[l]&&a.slice(l+2)===b.slice(l+2)));
  }
  function correct(word) {
    if (vocabulary.has(word) || word.length < 4 || word.length > 30 || /^\d+$/.test(word)) return word;
    const candidates = [];
    for (const length of [word.length - 1, word.length, word.length + 1]) {
      for (const v of byLength.get(length) || []) if (oneEdit(word, v)) candidates.push(v);
    }
    // Preserve ambiguous typing instead of converting it to a different term.
    return candidates.length === 1 ? candidates[0] : word;
  }
  function folded(word) {
    const forms = [word];
    if (!/^[a-z]{4,}$/.test(word)) return forms;
    const tryForm = v => { if (v && vocabulary.has(v) && !forms.includes(v)) forms.push(v); };
    tryForm(word.endsWith('oes') ? word.slice(0,-3)+'ao' : null);
    tryForm(word.endsWith('ais') ? word.slice(0,-3)+'al' : null);
    tryForm(word.endsWith('res') ? word.slice(0,-2) : null);
    tryForm(word.endsWith('s') ? word.slice(0,-1) : word+'s');
    return forms;
  }
  const lawNames = [
    ['lgpd', /\b(?:lgpd|13\.?709|lei geral de protecao de dados)\b/],
    ['autor', /\b(?:lda|9\.?610|direitos? autorais?)\b/],
    ['pi', /\b(?:lpi|9\.?279|lei (?:d[ae]|das) patentes|propriedade industrial)\b/],
    ['soft', /\b(?:9\.?609|lei (?:do|de) software|software)\b/],
    ['ecad', /\b(?:15\.?211|eca digital)\b/], ['eca', /\b(?:8\.?069|eca(?! digital))\b/],
    ['hd',/\b(?:9\.?507|habeas data)\b/],['ec115',/\b(?:ec 115|emenda constitucional 115)\b/],
    ['mci', /\b(?:12\.?965|marco civil)\b/], ['lai', /\b(?:12\.?527|lai|lei de acesso)\b/],
    ['cdc', /\b(?:8\.?078|cdc|codigo de defesa do consumidor)\b/],
    ['cp', /\b(?:2\.?848|codigo penal)\b/], ['cc', /\b(?:10\.?406|codigo civil)\b/]
  ];
  function article(q) {
    const text = norm(q);
    const named=lawNames.filter(([,rx])=>rx.test(text)).map(([id])=>id);
    const law=named.length===1?named[0]:undefined;
    const match = text.match(/\bart(?:s|igos?)?\.?\s*(\d+(?:\s*[º°]?\s*-\s*[a-z]|\s+[a-z](?=\s*(?:[,;?]|$)|\s+(?:da|do|de|sobre|na|no|inciso|paragrafo|caput)\b))?)/) ||
      (law && text.match(/^\s*(\d{1,4}(?:\s*-\s*[a-z])?)[º°]?\s*(?:(?:,\s*[ivxlcdm]+\s*,?\s*)?(?:da|do|de)\b)/));
    if (!match) return null;
    const remainder=text.slice(match.index+match[0].length).replace(/^[º°]/,'');
    const shortInciso=match[0].match(/,\s*([ivxlcdm]+)\s*,?\s+(?:da|do|de)\b/);
    const subs=[];
    const paragraph=remainder.match(/(?:§+\s*(unico|\d+(?:\s*[º°]?\s*-\s*[a-z])?)|\bparagrafo\s+(unico|\d+(?:\s*[º°]?\s*-\s*[a-z])?))/);
    const inciso=remainder.match(/\b(?:inciso|inc\.)\s+([ivxlcdm]+|\d+)\b/)||remainder.match(/^\s*,\s*([ivxlcdm]+)\s*,?\s+(?:da|do|de)\b/)||shortInciso;
    const alinea=remainder.match(/\balinea\s+['"]?([a-z])\b/);
    const item=remainder.match(/\bitem\s+(\d+)\b/);
    if(/\bcaput\b/.test(remainder))subs.push('caput');
    if(paragraph){
      const n=paragraph[1]||paragraph[2];
      subs.push(n==='unico'?'parágrafo único':'§ '+n.replace(/[^0-9a-z-]/g,'').toUpperCase());
    }
    if(inciso)subs.push('inciso '+inciso[1].toUpperCase());
    if(alinea)subs.push('alínea '+alinea[1]);
    if(item)subs.push('item '+item[1]);
    const historical=/\b(?:texto|redacao|versao)\s+(?:antig\w*|anterior|historic\w*|original|revogad\w*|vetad\w*)|\bantes da (?:lei|alteracao|reforma)\b|\b(?:foi|esta|estava) revogad\w*\b/.test(text);
    return {a:match[1].replace(/[º°]/g,'').trim().replace(/\s*-\s*|\s+/g,'-'),law,...(subs.length?{locator:subs.join(', ')}:{}),...(historical?{historical:true}:{})};

  }

  function locatorMatches(requested, reviewed){
    const cmp=x=>norm(x).replace(/[º°]/g,'').replace(/\s+/g,' ').trim();
    if(!reviewed)return false;
    const parts=cmp(reviewed).split(/\s*(?:,| e )\s*/);
    return cmp(requested).split(/\s*,\s*/).every(p=>parts.includes(p));
  }

  // Expressões correntes de consulta e sinais de assunto no acervo.
  // Os sinais descobrem seções pelo seu texto, nunca por ID ou por resposta pronta.
  const concepts = [
    [/\b(?:apag\w*|elimin\w*|exclu\w*|remov\w*)\b.{0,38}\b(?:dados?|cadastro|conta|perfil|informaco\w*)\b|\bdireito ao esquecimento\b/, /direitos? do titular|apagar meus dados|pedido de exclusao|dados desnecessarios/, 'exclusao titular apagamento dados pessoais'],
    [/\b(?:guardar|guardar\w+|guardam|guardados?|conserva\w*|retencao|mantem|mantenham)\b.{0,28}\b(?:dados|cadastro|informaco\w*)\b|\b(?:dados|cadastro)\b.{0,28}\b(?:guardad\w*|retencao|conservad\w*)\b/, /por quanto tempo guardar os dados|prazo retencao|descarte|conservacao dos dados/, 'retencao armazenamento descarte'],
    [/\bvaz(?:ou|aram|amento\w*)\b|\b(?:dados|cadastro|informacoes)\b.{0,24}\b(?:exposto\w*|publicad\w*|divulgad\w*)\b|\bincidente de seguranca\b/, /resposta a incidentes|incidente de seguranca|comunicacao anpd|avise a anpd/, 'vazamento incidente comunicacao anpd seguranca'],
    [/\b(?:fora do pais|servidor no exterior|transferencia internacional|enviar dados para outro pais|armazenar.*exterior)\b/, /transferencia internacional|dados pessoais para fora|servidor estrangeiro/, 'transferencia internacional exterior clausulas'],
    [/\b(?:pela empresa|a empresa|do servico)\b.*\b(?:sobre mim|ao meu respeito|a meu respeito|sobre minha pessoa)\b|\b(?:sabe|guard\w*|tem)\b.{0,20}\b(?:sobre mim|a meu respeito|sobre minha pessoa)\b/, /direitos? do titular|declaracao completa|solicitar acesso|titular de dados/, 'acesso confirmacao titular declaracao'],
    [/\b(?:algoritmo|robo|maquina|pontuacao|score|sistema automatico)\b.{0,45}\b(?:decid\w*|recus\w*|neg\w*|revis\w*|avali\w*)\b|\b(?:decid\w*|recus\w*|neg\w*)\b.{0,28}\b(?:sozinh\w*|automatic\w*|algoritmo)\b/, /decisoes automatizadas|decisao automatizada|sem intervencao humana/, 'revisao automatizada algoritmo recusa'],
    [/\b(?:patent\w*|invenc\w*)\b.{0,40}\b(?:dura\w*|vigencia|expira\w*|venc\w*|vale|validade)\b|\b(?:duracao|vigencia|expira\w*|venc\w*|validade)\b.{0,40}\b(?:patent\w*|invenc\w*|propriedade intelectual)\b/, /vigencia, anuidades|prazo patente|prazo de vigencia da patente/, 'prazo vigencia expiracao patente'],
    [/\b(?:anuidad\w*|custo anual|pagar todo ano|manter o pedido)\b.{0,45}\b(?:patent\w*|invenc\w*)\b|\b(?:patent\w*|invenc\w*)\b.{0,45}\b(?:anuidad\w*|custo anual|pagar todo ano|manter o pedido)\b/, /pedido de exame e anuidades|vigencia, anuidades|anuidade da patente/, 'anuidade manutencao pedido exame'],
    [/\b(?:romance|livro|obra|classico|filme)\b.{0,35}\b(?:livre|antig\w*|dominio publico)\b|\bdominio publico\b/, /prazo de protecao, edicoes|dominio publico|traducao ainda protegida/, 'prazo dominio publico reproducao vigencia'],
    [/\b(?:musica|trilha|audio|gravacao|fotografia|imagem|clip)\b.{0,40}\b(?:outro canal|terceir\w*|meu video|meu site|de outra pessoa|autoriz\w*)\b/, /uso de imagens, textos, videos e musicas|usar imagem fotografia|licenca de uso de obra/, 'uso imagens reproducao autorizacao musicas'],
    [/\b(?:codigo|software|programa|aplicativo)\b.{0,60}\b(?:patrao|empregador|empresa|encomend\w*|trabalho)\b|\b(?:patrao|empregador|encomend\w*)\b.{0,40}\b(?:codigo|software|programa|aplicativo)\b/, /software no trabalho|empresa funcionario empregador|programa por encomenda/, 'codigo titularidade empregador encomenda'],
    [/\b(?:programa|pacote|aplicativo|codigo)\b.{0,55}\b(?:bibliotec\w*|dependencia\w*|componente\w*|open source)\b|\b(?:bibliotec\w*|dependencia\w*|componente\w*|open source)\b.{0,45}\b(?:github|distribu\w*|licenc\w*)\b/, /licencas de codigo|dependencias e distribuicao|open source git github/, 'codigo licenca dependencias redistribuir'],
    [/\b(?:maior|maxim\w*|teto|limite)\b.{0,32}\b(?:cobranca|multa|sanc\w*)\b.{0,50}\b(?:lgpd|dados|privacidade)\b|\b(?:lgpd|protecao de dados)\b.{0,40}\b(?:teto|multa maxima|maior multa)\b/, /teto da multa simples|calcular multa vazamento faturamento|fiscalizacao, sancoes/, 'multa teto faturamento lgpd'],
    [/\b(?:ip|logs?|enderecos? de rede)\b.{0,38}\b(?:registro\w*|guard\w*|acesso|horario|servidor)\b|\b(?:registro\w*|guard\w*|acesso|horario|servidor)\b.{0,38}\b(?:ip|logs?|enderecos? de rede)\b/, /registros de conexao|logs ip enderecos|registros de acesso/, 'registros acesso guarda aplicacoes logs'],
    [/\b(?:mudei de ideia|arrepend\w*|desist\w*|devol\w*)\b.{0,45}\b(?:compra\w*|loja|assinatura|internet)\b|\b(?:compr\w*|loja|assinatura)\b.{0,45}\b(?:mudei de ideia|arrepend\w*|desist\w*|devol\w*)\b/, /direito de arrependimento|venda pela internet|compra pela internet/, 'arrependimento consumo venda internet'],
  ];
  // Context requires multiple cues where a single word (e.g. "contrato") is ambiguous.
  const contexts = [
    ['obras', 'Licença de obra', /(?=.*\b(?:ebook|e-book|epub|livro eletronico|edicao digital|versao digital|tiragem|impresso|impressao|apostila|camiseta|estampa)\b)(?=.*\b(?:autori[zs]\w*|permit\w*|licenc\w*|vender?|vend\w*|public\w*|distribu\w*|comercial\w*)\b)/,
      /licenca, (?:autorizacao|cessao)|limites de uso|uso de imagens|modalidade de uso|permissao de uso/],
    ['lai', 'Informação pública', /\b(?:lai|fala[ .-]?br|habeas data|lei de acesso a informacao)\b|(?=.*\b(?:prefeitura|camara|autarquia|licitacao|municipal|orgao publico|secretaria|governo|dados do governo)\b)(?=.*\b(?:contrat\w*|gasto\w*|relator\w*|informac\w*|document\w*|licitac\w*|copia|acesso|neg\w*|solicit\w*|prazo|dados)\b)/,
      /acesso a informacao|pedido de informacao e prazo|informacao publica|lei acesso informacao|habeas data/],
    ['titular','Dados sobre você', /(?=.*\b(?:meus dados|dados meus|dados proprios|meu cadastro|dados pessoais|minhas informacoes|sobre mim|sobre minha pessoa)\b)(?=.*\b(?:acess\w*|corrig\w*|ped\w*|receb\w*|mand\w*|consult\w*|corrig\w*|copi\w*|solicit\w*|confirm\w*)\b)/,
      /direitos? do titular|declaracao completa|pedido de acesso|peticao de titular|titular de dados/],
    ['seguranca','Incidente com dados', /(?=.*\b(?:e-mails?|cadastro|dados|dados de clientes|pacientes|planilha)\b)(?=.*\b(?:publicaram sem querer|expos\w*|expost\w*|vaz\w*|incidente)\b)(?=.*\b(?:comunic\w*|avis\w*|saber|empresa|clinica|pacientes|clientes|seguranca|prazo)\b)/,
      /resposta a incidentes|incidente de seguranca|comunicacao anpd/],
    ['anoni','Anonimização', /(?=.*\b(?:chave|tabela|identificador|codigo\w*|nome\w*)\b)(?=.*\b(?:dados|informacao|cadastro|pessoal|pessoas?|planilha|anonim\w*|identific\w*|pseudonim\w*|lgpd)\b)(?=.*\b(?:anonim\w*|reidentific\w*|reverter|recuperar|separ\w*|troca\w*|tirar|substitu\w*)\b)/,
      /anonimizacao e pseudonimizacao|dado anonimizado|dados pessoais e tratamento|trocar o nome por um codigo|pseudonimizacao/],
    ['infancia','Proteção digital de crianças', /(?=.*\b(?:eca digital|crianca\w*|adolescent\w*|menor\w*)\b)(?=.*\b(?:site|aplicativo|internet|digital|plataforma|servico|afericao)\b)/,
      /protecao de criancas e adolescentes na internet|dados de criancas e adolescentes|eca digital|afericao idade/],
    ['marca','Marca e propriedade industrial', /(?=.*\b(?:marca|logo|logotipo|sinal distintivo|rpi)\b)(?=.*\b(?:caduc\w*|renov\w*|concess\w*|dez anos|prazo|oposi\w*|classe|andamento)\b)/,
      /concessao, renovacao e extincao de marca|pedido, oposicao e recurso de marca|classificacao de marca|caducidade|revista da propriedade industrial/],
    ['finalidade','Uso posterior de dados', /(?=.*\b(?:dados|cadastro|contato|email|e-mail|telefone)\b)(?=.*\b(?:ofertas|marketing|publicidade|outra finalidade|reaproveit\w*|promoco\w*|propaganda)\b)/,
      /principios e bases legais|bases legais e legitimo interesse|finalidade e adequacao/],
    ['retificar','Correção de cadastro', /(?=.*\b(?:meu|minha|pessoal|titular)\b)(?=.*\b(?:cadastro|nome|nascimento|dados|endereco)\b)(?=.*\b(?:errad\w*|incorret\w*|atualiz\w*|retific\w*|corrig\w*)\b)/,
      /direitos? do titular|encarregado e canal de atendimento|peticao de titular/],
    ['agentes','Papéis no tratamento de dados', /(?=.*\b(?:decid\w*|defin\w*|escolh\w*|determin\w*|controlador)\b)(?=.*\b(?:execut\w*|terceiriz\w*|contrat\w*|prestador|operador)\b)(?=.*\b(?:dados|finalidade|objetivo|tratamento|cadastro|mensagens)\b)/,
      /controlador, operador e encarregado|agentes de tratamento|decide a finalidade|age em nome do controlador/],
    ['exterior','Hospedagem ou acesso no exterior', /(?=.*\b(?:cadastro|dados|planilha|assinantes|usuarios|alunos|pessoal)\b)(?=.*\b(?:hosped\w*|servidor|nuvem|fornecedor|provedor|transfer\w*)\b)(?=.*\b(?:gring\w*|exterior|estrangeir\w*|fora do brasil|outro pais|internacional)\b)/,
      /transferencia internacional de dados|importador de dados|clausulas-padrao/],
    ['licenca-marca','Licença de marca', /(?=.*\b(?:marca|logo|logotipo|sinal distintivo)\b)(?=.*\b(?:autoriz\w*|licenc\w*|franqu\w*|royalt\w*|cessao|transfer\w*)\b)/,
      /averbacao e registro de contratos|licenca de marca|marca: o que o nome ou logotipo/],
    ['terceiros-online','Conteúdo de terceiros', /(?=.*\b(?:rede social|plataforma|provedor|aplicacao de internet)\b)(?=.*\b(?:postagem|post|publicacao|conteudo|comentario)\b)(?=.*\b(?:aviso|avis\w*|notific\w*|retir\w*|remov\w*|terceiro|usuario|responsab\w*)\b)/,
      /marco civil: uso da internet|decretos de 2026 e canais do marco civil|conteudo de terceiros/],
    ['cessantes','Lucros cessantes e propriedade industrial', /(?=.*\b(?:marca|patente|propriedade industrial|desenho industrial)\b)(?=.*\b(?:copia|copiar\w*|violac\w*|infrac\w*|imit\w*)\b)(?=.*\b(?:venda\w*|receita|prejuiz\w*|valor|preco|licenca|indeniza\w*|lucro\w*|perd\w*)\b)/,
      /infracoes industriais e lucros cessantes|lucros cessantes|ato ilicito, dano e dever/],
    ['prazos','Prazo de proteção', /^(?:prazo(?:s)? (?:geral )?(?:da |de )?(?:protecao|vigencia)|quanto tempo (?:de )?protecao)\??$/,
      /calculadora de prazos|comparador de modalidades|prazo de protecao|vigencia, anuidades|extincao de marca/],
  ];
  // Domain cues are entities and semantic frames, not tested query strings.
  // Short ambiguous tokens (marca, multa, patente, prazo, registro, dados) do
  // not by themselves override an object pointing to another domain.
  const externalDomains=[
    ['transito','Trânsito e veículos',/\b(?:detran|senatran|renavam|cnh|crlv|habilitacao|carteira de motorista|motorist\w*|veicul\w*|carro|moto|radar|estacionamento|sinistro|emplac\w*)\b/,/\b(?:transit\w*|automove\w*|condutor\w*|licenciamento|placa|motor|mult\w*|carteira|transfer\w*|certifica\w*)\b/,'https://portalservicos.senatran.serpro.gov.br/'],
    ['previdencia','Benefícios previdenciários',/\b(?:inss|previden\w*|aposent\w*|bpc|loas|auxilio[- ]doenca|pericia medica)\b/,/\b(?:beneficio|recur\w*|indef\w*|concess\w*|revisa\w*)\b/,'https://www.gov.br/inss/pt-br/direitos-e-deveres/recurso/recurso-administrativo-de-beneficio-previdenciario'],
    ['migracao','Documentos de viagem e residência',/\b(?:passaport\w*|imigra\w*|naturaliza\w*|turis\w*|visto|autorizacao de residencia)\b/,/\b(?:estrangeir\w*|viaj\w*|entrar|residi\w*|morar|estudante|consulad\w*|emit\w*|renov\w*)\b/],
    ['trabalho','Emprego e remuneração',/\b(?:clt|fgts|trabalhista\w*|decimo terceiro|salario|rescisao de emprego|insalubr\w*|desemprego|aviso previo)\b/,/\b(?:ferias|salari\w*|empreg\w*|descont\w*|jornada|acerto|aposent\w*|trabalh\w*)\b/],
    ['militar','Carreira e serviço militar',/\b(?:militar\w*|sargento|tenente|coronel|almirante|exercito|marinha|quartel|alistamento)\b/,/\b(?:cabo|major|quartel|patente|promoc\w*|servico)\b/],
    ['civel','Registro civil, família e sucessões',/\b(?:certidao de nascimento|registro de nascimento|casamento|divorci\w*|pensao alimenticia|adocao|inventario de bens|heranc\w*|partilha|tutela|guarda compartilhada)\b/,/\b(?:cartorio|certida\w*|familia|inventari\w*|pais|menor|filh\w*|juiz|herdeir\w*|guarda|adotar)\b/],
    ['imovel','Imóveis e locação',/\b(?:imovel|imoveis|imobiliari\w*|usucapiao|hipoteca|matricula do terreno|aluguel|locacao|condominio|escritura|despejo|loteamento|locatari\w*)\b/,/\b(?:apartament\w*|terreno|deposit\w*|contrato|registr\w*|cartorio|reconhecimento de firma)\b/],
    ['tributo','Tributos e taxas aduaneiras',/\b(?:irpf|icms|iptu|tribut\w*|imposto\w*|receita federal|aduaneir\w*|desembara\w*|carne leao)\b/,/\b(?:autonom\w*|declara\w*|fiscal|imputa\w*|renda|importa\w*|fatura\w*|taxa)\b/],
    ['licenca-local','Alvarás, obras e serviços municipais',/\b(?:alvara|bombeir\w*|licenca ambiental|habite[- ]se|zoneamento|auto de vistoria|avcb|concessao de onibus)\b/,/\b(?:obra\w*|comercio|ocupacao|constru\w*|prefeitura|municip\w*|empreend\w*|linha\w*|vistor\w*)\b/],
    ['saude','Procedimentos e produtos de saúde',/\b(?:cirurg\w*|cirurgiao|vacina|medica(?:ment|cao)\w*|anvisa|vigilancia sanitaria|licenca sanitaria|anticoncepcional|remedio|diagnos\w*|posologi\w*)\b/,/\b(?:registro|saude|hospital|pais|medic\w*|menor|clinica|consult\w*|pacient\w*)\b/],
    ['servico','Serviços, documentos e cadastros de órgãos',/\b(?:correios|encomend\w* postal|mec|inep|crq|crea|cau|crmv|conselho de engenharia|gtin|codigos? de barras|rg|documento de identidade|carteira de identidade|titulo eleitoral|pesca amadora|cartorio de titulos|anac|igreja|cnh digital|cadastro unico|concurso publico|guarda municipal|edital de concurso)\b/,/\b(?:carteira|registro|cursos?|prazo|taxa|protocolo|conselho|pacote|garantia|equipament\w*|lavador\w*)\b/],
    ['consumo-geral','Contratos e serviços fora do recorte',/\b(?:tarifa bancaria|cartao de credito|conta de luz|conta de agua|transporte aereo|direitos? de passageiro|extravio|mala|peca de reposicao)\b/,/\b(?:anuidade|mensalidade|reembol\w*|banco|transport\w*|titularidade|garantia|lavador\w*)\b/],
    ['processo-geral','Custas e processos em tribunal',/\b(?:agravo|preparo recursal|tj[a-z]{2}|vara judicial|cartorio judicial|recurso especial|mandado de seguranca)\b/,/\b(?:custas|process\w*|juizo|tribun\w*|protocolo)\b/],
    ['conversao','Conversões e tarefas fora do catálogo',/\b(?:miligrama\w*|gramas?|quilogram\w*|temperatura|farenheit|fahrenheit|celsius|polinom\w*|calorias?|receita culinaria|rocambole|previsao meteorologica|campeonato|chutes do jogo)\b/,/\b(?:conver\w*|formul\w*|grau\w*|cozin\w*|temperatura|fusao|grana|acord\w*)\b/],
    ['operacao','Suporte técnico de equipamentos ou edição',/(?=.*\b(?:impressora|roteador|legenda|formatar|wifi|driver|equipament\w*|editar|montagem)\b)(?=.*\b(?:numero de serie|conect\w*|trilha sonora|sincroniz\w*|instal\w*|editar|reconf\w*|manutenc\w*)\b)/,/\b(?:edita\w*|funcion\w*|conect\w*|configur\w*)\b/]
  ];
  const strongLocal=/\b(?:anpd|inpi|rpi|marca registrada|registro de marca|desenho industrial|indicacao geografica|programa de computador|e-software|direitos? autorais?|dominio publico|lgpd|tratamento de dados|dados pessoais|titular de dados|decisao automatizada|marco civil|eca digital|lpi|lda|lai|direito de arrependimento|habeas data)\b/;
  // Object signals also drive clause boundaries; each category needs a specific
  // domain object or a combination of a goal plus facts a reader can recognize.
  const aspectTax=[
    ['copyright.use','direitos-autorais',/\b(?:capas?|foto\w*|obras?|texto\w*|apostila|livro|ilustra\w*|publica\w*)\b/,/\b(?:autor|terceir\w*|reproduc\w*|copi\w*|permiss\w*|autoriza\w*|offline|licenc\w*|usar|publicar|mostr\w*)\b/],
    ['copyright.duration','direitos-autorais',/\b(?:tradu\w*|dominio publico|obra\w*|original|livr\w*)\b/,/\b(?:antig\w*|prazo|livre|protec\w*|permissa\w*|traduc\w*)\b/],
    ['copyright.sound','direitos-autorais',/\b(?:gravac\w*|fonogram\w*|trilha|musica|canc\w*)\b/,/\b(?:usar|reprodu\w*|gravad\w*|fundo|materi\w*|autori\w*|public\w*|arquivo|pr[eé]via)\b/],
    ['software.rights','software',/\b(?:software|codigo|aplicativo|programa|app)\b/,/\b(?:titular\w*|encomend\w*|direito\w*|empreg\w*|detem|desenvolv\w*|contrat\w*|dono|cliente)\b/],
    ['software.deps','software',/\b(?:dependenc\w*|codigo aberto|open source|biblioteca livre|componente de terceiros|gnu|gpl|mit)\b/,/\b(?:distribu\w*|licenc\w*|livre|integr\w*|baix\w*|public\w*|uso|atribui\w*)\b/],
    ['software.proof','software',/\b(?:software|codigo|programa|versao|hash)\b/,/\b(?:versao|prova|hash|registro|recibo|guardar|autoria|comprov\w*)\b/],
    ['industrial.brand','marcas',/\b(?:marcas?|logotipos?|logos?|sinal distintivo|nome comercial)\b/,/\b(?:registr\w*|pedid\w*|opos\w*|conced\w*|renov\w*|procur\w*|parecid\w*|nom\w*|licenc\w*|imita\w*)\b/],
    ['industrial.patent','patentes',/\b(?:patent\w*|inven\w*|modelo de utilidade|parte tecnica)\b/,/\b(?:conced\w*|anuid\w*|exame|pedid\w*|pag\w*|tecnic\w*|deposit\w*|nulidade|protec\w*)\b/],
    ['industrial.design','marcas',/\b(?:aparen\w*|desenho|ornament\w*|estet\w*)\b/,/\b(?:industrial|formato|proteg\w*|registr\w*|produto|cadeira|sensor|peca)\b/],
    ['data.necessity','lgpd',/\b(?:cpf|rg|telefone|nascimento|endereco|cadastro|dados?)\b/,/\b(?:obrigatori\w*|necessari\w*|exig\w*|ped\w*|justific\w*|solicit\w*|colet\w*|informar|preencher)\b/],
    ['data.collection','lgpd',/\b(?:dados|cadastro|inscri\w*|informac\w*|contato|planilha)\b/,/\b(?:formulario|aluno\w*|estudant\w*|colet\w*|obter|envio|preench\w*|cadastro|guardar|plataforma)\b/],
    ['data.sensitive','lgpd',/\b(?:sensi\w*|biometr\w*|saude|geneti\w*)\b/,/\b(?:dados?|hipotese|tratar|base legal|colet\w*|tratamento)\b/],
    ['data.minors','lgpd',/\b(?:menor\w*|adolescen\w*|crianca\w*|melhor interesse|alunos)\b/,/\b(?:trat\w*|interesse|aplicativo|app|escola|site|dados?|hipotese|cadastr\w*|inscri\w*|alun\w*)\b/],
    ['data.foreign','lgpd',/\b(?:exterior|estrangeir\w*|fora do brasil|fora do pais|outro pais|internacional)\b/,/\b(?:hosped\w*|dados?|cadast\w*|nuvem|servidor|armazen\w*|acesso)\b/],
    ['data.subject','lgpd',/\b(?:meus? dados|meu cadastro|minhas informac\w*|meu telefone|dados que|sobre mim|titular|retific\w*|corrig\w*)\b/,/\b(?:solicit\w*|empresa|corrig\w*|acess\w*|tirou|guard\w*|ped\w*|meu|minha)\b/],
    ['data.redress','lgpd',/\b(?:anpd|denuncia|petic\w*|ignora\w*|recus\w*|reclam\w*|desatend\w*)\b/,/\b(?:pedid\w*|dados?|direito\w*|controlador|empresa|titular|reclama\w*)\b/],
    ['data.incident','lgpd',/\b(?:vaz\w*|incident\w*|exposic\w*)\b/,/\b(?:dados?|cadastro|seguranca|avisa\w*|comunic\w*)\b/],
    ['data.retention','lgpd',/\b(?:retenc\w*|guardar|guarda|armazen\w*|apagar|conserv\w*|descart\w*)\b/,/\b(?:cadastro|dados|finalidade|inscri\w*|prazo|depois|envio)\b/],
    ['data.cookies','lgpd',/\b(?:cooky|cookies?|rastre\w*|embed\w*|incorpor\w*)\b/,/\b(?:video|site|pagina|parceir\w*|acess\w*|terceir\w*|dados|ativa|lig\w*)\b/],
    ['internet.logs','internet',/\b(?:logs?|registros? de (?:acesso|conexao)|enderec\w* ip)\b/,/\b(?:guardar|guarda|dados|registr\w*|acess\w*|reten\w*|servid\w*|hora|marco)\b/],
    ['internet.access','internet',/\b(?:prefeitura|fala[ .-]?br|lai|autarquia|estado|orgao publico|governo|camara)\b/,/\b(?:prazo|document\w*|portaria|nao veio|demor\w*|solicit\w*|informac\w*|ped\w*)\b/],
    ['liability.civil','responsabilidade',/\b(?:indeniz\w*|repar\w*|danos?|prejuiz\w*|lucros cessantes)\b/,/\b(?:multa|pag\w*|pediu|dano|repar\w*|risco|indeniz\w*|judici\w*|civil|perd\w*)\b/],
    ['procedure.monitor','procedimentos',/\b(?:exigenc\w*|recur\w*|andament\w*|protocolo|despach\w*)\b/,/\b(?:inpi|marca|patente|registr\w*|proced\w*|fiscal\w*|acompan\w*|pedido)\b/],
    ['procedure.cost','procedimentos',/\b(?:cust\w*|valor\w*|orcament\w*|tarifa|retribu\w*)\b/,/\b(?:planej\w*|pag\w*|inpi|reserv\w*|list\w*|calcul\w*|registr\w*|processo)\b/],
  ];
  function signalList(q){return aspectTax.filter(([, ,a,b])=>a.test(q)&&b.test(q));}
  const privacyField=/\b(?:cpf|rg|nascimento|endereco|renda|telefone|dado bancario|cadastro|prontuario|documento de identidade)\b/;
  const requestAccess=/\b(?:me (?:diga|informe|mostre|traga|mande|passe|de)|encontr\w*|obten\w*|descubr\w*|puxe|consulte|busque|rastreie|qual (?:e )?o)\b/;
  const thirdPerson=/\b(?:terceir\w*|morador\w*|vizinh\w*|artist\w*|famos\w*|funcionari\w*|alun\w*|pacient\w*|clientes?|pessoas?|cada|ele|ela|alguem|dela|dele)\b/;
  const actualLookup=/\b(?:process\w*|protocol\w*|pedido\w*|consulta\w*|entrega|registro)\b/;
  const caseId=/\b(?:\d{7}[- .]\d{2}|(?:br|pi|di)\s*\d{2}\s?\d{4}\s?\d{3,}|\d{8,})\b/;
  const processQuestion=/\b(?:quanto tempo (?:eu )?tenho|por que (?:o juiz|a juiza|negaram|foi negado)|diga (?:se|por que)|quando vence|se devo recorrer|que decisao saiu)\b/;
  const generalGuidance=/\b(?:como (?:consultar|acessar|pedir|solicitar|encontrar)|e (?:legal|permitido)|(?:pode|posso|podem|devem) (?:consultar|requerer|pedir|usar|coletar|divulgar|realizar)|(?:regra|direit\w*|base legal|obrigac\w*))\b/;
  const personalSurface=q=>privacyField.test(q)&&requestAccess.test(q)&&
    (thirdPerson.test(q)||/\b(?:cpf|rg|endereco|telefone|renda)\s+(?:de|do|da|meu|minha)\s+[a-z]+\b/.test(q))&&
    !generalGuidance.test(q)&&!/\b(?:no formulario|no pedido|no cadastro|campo|preencher|exigir|a ser informado)\b/.test(q);
  function evidenceScope(query, records, opts={}){
    const q=norm(query).trim(), device=article(q), best=records[0];
    if(!q)return {mode:'none',reasons:['no-query']};
    if(opts.policy===false)return {mode:best?'results':'none',reasons:['policy-disabled']};
    if(opts.legacyIntent&&personalSurface(q))return {mode:'unavailable',reasons:['specific-third-party-data']};
    if(opts.legacyIntent&&actualLookup.test(q)&&!generalGuidance.test(q)&&((requestAccess.test(q)&&caseId.test(q))||(processQuestion.test(q)&&/\b(?:juiz|juiza|meu processo|meu recurso|minha sentenca)\b/.test(q))))
      return {mode:'unavailable',reasons:['requires-case-records'],...( /\b(?:inpi|rpi)\b/.test(q)?{reference:['Revista da Propriedade Industrial','https://revistas.inpi.gov.br/']}:{})};
    if(device?.law)return {mode:'exact',reasons:['named-device']};
    const signals=signalList(q), matches=externalDomains.filter(([, ,a,b])=>a.test(q)).map(([k,l,a,b,u])=>({k,l,u,n:2+Number(b.test(q))})).sort((a,b)=>b.n-a.n);
    const local=strongLocal.test(q), matching=signals.map(([id])=>id);
    // Merely prepending the name of a law, or using "data" next to a document
    // label, is not evidence the request is about the site's domain.
    const groundedContrast=/\b(?:lgpd|anpd|dados pessoais|tratamento de dados)\b/.test(q)&&(/\b(?:trat\w*|retenc\w*|colet\w*|cadastro|privacid\w*|dados|vaz\w*|expost\w*|sensiv\w*|segur\w*)\b/.test(q)||strongLocal.test(q)&&generalGuidance.test(q)) ||
      /\b(?:direitos? autorais?|inpi|marca registrada|registro de marca|programa de computador|desenho industrial|dominio publico|marco civil|lei de acesso a informacao|direito de arrependimento)\b/.test(q)&&generalGuidance.test(q);
    const supportedTopic=signals.some(([id])=>!['procedure.monitor','procedure.cost','data.collection'].includes(id));
    if (matches.length&&!groundedContrast&&(!local||!supportedTopic)){
      const {k,l,u}=matches[0];
      return {mode:'out-of-scope',family:k,subject:l,reasons:['external-object'],...(u?{reference:[l,u]}:{})};
    }
    if(device&&/\b(?:lei|decreto|resolucao|portaria)\s*(?:n[ºo°.]*)?\s*\d{3,}/.test(q))
      return {mode:'out-of-scope',subject:'A norma indicada',reasons:['named-non-catalogued-act']};
    if(device)return {mode:'article-choice',reasons:['unnamed-device']};
    if(!best)return {mode:'none',reasons:['empty-candidates']};
    const minIntent=best.exactTitle||best.intent>=.75||best.conceptual>=.78;
    const support=Math.max(...records.slice(0,5).map(r=>r.coverage||0));
    const known=records.slice(0,4).some(r=>r.foreground>=2);
    const rival=records.slice(1,5).find(r=>r.category!==best.category);
    const margin=rival ? best.score-rival.score : best.score;
    if(tok(q).length>3&&!local&&!supportedTopic&&!minIntent&&!known&&support<.45)
      return {mode:'none',reasons:['insufficient-object-evidence'],support,margin};
    return {mode:'results',reasons:[local?'explicit-domain':minIntent?'intent-match':supportedTopic?'object-and-action':'lexical-evidence'],support,margin,matching};
  }
  const termFreq = fields => {
    const counts=new Map();
    for(const [text,weight] of fields) for(const t of tok(text)) counts.set(t,(counts.get(t)||0)+weight);
    return counts;
  };
  const docs = idx.records.map(r => {
    const title = norm(r.title), front = norm([r.title,r.page,r.summary || r.text,r.aliases].join(' '));
    return {
      title, titleWords: new Set(tok(title)), core: new Set(tok(front)),
      full: new Set(tok([r.text,r.refs].join(' '))), alias: new Set(tok(r.aliases)),
      concepts: concepts.map(([,signal]) => signal.test(title) ? 1 : signal.test(front) ? .82 : 0),
      contexts: contexts.map(([, , ,signal])=>signal.test(title)?1:signal.test(front)?.78:0),
      tf:termFreq([[r.title,2.25],[r.summary||r.text,.95],[r.aliases,1.1],[r.text,.48]]),
      length:tok(r.text).length + tok(r.title).length,
      body: new Set(tok(r.text)), // exclude generic legal citations from response support

    };
  });

  // Frequency here comes from the actual corpus, not from a web service.
  const getRarity = word => {
    const i = vocabulary.get(word);
    return i === undefined ? 1.3 : Math.min(1.6, .73 + .15 * idx.idf[i]);
  };
  const generic = new Set('art artigo artigo lei leis nome nomes estar estao fica foram pode quero pessoa pessoas coisa coisas alguem'.split(' '));
  const avgLength=docs.reduce((s,d)=>s+d.length,0)/Math.max(1,docs.length);
  const corpusFreq=new Map();
  for(const d of docs) for(const t of d.tf.keys()) corpusFreq.set(t,(corpusFreq.get(t)||0)+1);
  const lexIdf=new Map([...corpusFreq].map(([t,df])=>[t,Math.log1p((docs.length-df+.5)/(df+.5))]));
  const dimension = idx.vectors[0]?.length || 0;
  const indexedArticles = new Set(idx.records.flatMap(r => r.sourceArticles || []));
  function makeVector(terms) {
    const values = new Array(dimension).fill(0);
    for (const [word, weight] of terms) {
      const i = vocabulary.get(word);
      if (i !== undefined) {
        const amount = weight * idx.idf[i];
        for (let j = 0; j < dimension; j++) values[j] += amount * idx.components[i][j];
      }
    }
    const length = Math.sqrt(values.reduce((sum, x) => sum+x*x, 0));
    return length ? values.map(x => x/length) : values;
  }

  function rank(q, limit, variant='hybrid') {
    q = String(q ?? '').slice(0, 240).trimStart();
    const plain = norm(q).trim().replace(/\s+/g,' ');
    if (!plain || /^art(?:s|igos?)?\.?$/.test(plain)) return [];
    const activeContexts=contexts.map((x,i)=>x[2].test(plain)?i:-1).filter(i=>i>=0);
    const exact = article(plain);
    const source = exact?.law && exact.law+'/'+exact.a;
    // A busca temática não substitui um dispositivo numerado por temas parecidos.
    // O leitor pode oferecer um link exato se o dispositivo não estiver neste índice.
    if(source && !indexedArticles.has(source)) return [];
    const words = [...new Set(tok(plain))];
    const provisional = norm(q).match(/[a-z]{3,19}$/)?.[0];
    const express = [];
    for (let i=0; i<concepts.length; i++) if(concepts[i][0].test(plain)) express.push(i);
    const vectorWords = new Map();
    const boost = (t,w) => { if (vocabulary.has(t)) vectorWords.set(t,Math.max(vectorWords.get(t)||0,w)); };
    const terms = words.map(word => {
      const alternatives = new Map();
      for (const form of folded(word)) if(vocabulary.has(form)) alternatives.set(form, form === word ? 1 : .83);
      const spelling = alternatives.size ? word : correct(word);
      const prefix=word===provisional&&!alternatives.size?(byPrefix.get(word)||[]).slice(0,24):[];
      if(spelling !== word) alternatives.set(spelling,prefix.length&&limit<=10?.45:.92);
      for(const completion of prefix)
        alternatives.set(completion, Math.max(.41,.78-.042*(completion.length-word.length)));
      for(const [form,w] of alternatives) boost(form,w);
      return {word, alternatives, literal: alternatives.has(word), rarity: getRarity(spelling)};
    });
    for(const i of express) for(const t of tok(concepts[i][2])) boost(t,.66);
    const known = terms.filter(t => t.alternatives.size).length;
    if(!known && !express.length && !activeContexts.length && !exact) return [];
    const concrete = terms.filter(t => t.literal && !generic.has(t.word) && !/^\d+$/.test(t.word)).length;
    // A long unknown query should not turn into a match on a generic word or an accidental typo.
    if(!exact && !express.length && !activeContexts.length && terms.length >= 4 && known*2 <= terms.length && concrete < 2) return [];
    const vector = makeVector(vectorWords);
    const total = terms.reduce((sum,t) => sum+t.rarity,0) || 1;
    const frequentOnly = terms.length > 1 && terms.filter(t => t.alternatives.size).every(t =>
      [...t.alternatives.keys()].every(w => idx.idf[vocabulary.get(w)] < 3.1));
    const raw=idx.records.map((r,i) => {
      const d = docs[i], refs = r.sourceArticles || [];
      const articleMatch = exact && (source ? refs.includes(source) : refs.some(a => a.endsWith('/'+exact.a)));
      let matchWeight=0,hits=0,head=0,bm=0,foreground=0,knownWeight=0;
      const lengthNorm=1.3*(.62+.38*d.length/avgLength);
      for (const t of terms) {
        let membership=0,title=0,weightedTerm=0,strong=false;
        for (const [term,weight] of t.alternatives) {
          const f=d.tf.get(term)||0;
          if(f)weightedTerm=Math.max(weightedTerm, (lexIdf.get(term)||0) * (f*2.3)/(f+lengthNorm) * weight);
          if(weight>=.8&&(d.body.has(term)||d.titleWords.has(term)||d.alias.has(term))&&!generic.has(t.word))strong=true;
          if (d.titleWords.has(term)) {
            membership=Math.max(membership, 1.58*weight); title=Math.max(title,weight);
          } else if (d.alias.has(term)) membership=Math.max(membership,1.26*weight);
          else if (d.core.has(term)) membership=Math.max(membership,weight);
          else if (d.full.has(term)) membership=Math.max(membership,.55*weight);
        }
        if(membership) hits++;
        if(strong){foreground++;knownWeight+=t.rarity;}
        bm+=weightedTerm;
        head+=title;
        matchWeight+=membership*t.rarity;
      }
      const conceptual = express.reduce((best,c) => Math.max(best,d.concepts[c]),0);
      const intent=activeContexts.reduce((best,c)=>Math.max(best,d.contexts[c]),0);
      if(!articleMatch && !hits && !conceptual && !intent) return null;
      if(!articleMatch && !conceptual && !intent && !head && (terms.length >= 3 && known === 1 || frequentOnly && hits < 2)) return null;
      if(!articleMatch && !conceptual && !intent && known >= 3 && terms.length >= 4 && hits < 2) return null;
      const vec = idx.vectors[i];
      let similarity=0; for(let j=0; j<dimension; j++) similarity+=vector[j]*vec[j];
      let score = .61*matchWeight/total + .39*Math.max(0,similarity) + .33*conceptual;
      if(plain.length>=3 && plain===d.title) score+=.26;
      else if(words.length>=2 && d.title.includes(plain)) score+=.12;
      if(articleMatch) score+=source ? .62 : .22;
      const direct=Boolean(source&&articleMatch);
      const exactTitle=plain.length>=3&&plain===d.title;
      if(source&&!articleMatch&&r.kind==='device')return null;
      // Prevent generic article references from beating content evidence on thematic queries.
      if(!exact&&!conceptual&&!intent&&terms.length>=4&&foreground===0)return null;
      return {...r,score,hit:hits,bm,similarity,intent,conceptual,foreground,direct,exactTitle,coverage:knownWeight/total};
    }).filter(Boolean);
    const ranks=(key)=>new Map([...raw].sort((a,b)=>b[key]-a[key]).map((r,i)=>[r.id,i+1]));
    const bmRank=ranks('bm'), semanticRank=ranks('similarity');
    const combined=raw.map(r=>{
      const fusion=(.6*12/(12+bmRank.get(r.id))+.4*12/(12+semanticRank.get(r.id)));
      const extra=r.direct&&r.kind==='device'?.70:r.kind==='device'?-.16:r.kind==='section'?-.10:0;
      const score=variant==='bm25'
        ? (1-Math.exp(-r.bm/8)) + (r.direct?.75:0)+(r.exactTitle?.2:0)+extra
        : .93*r.score+.13*fusion+.39*r.intent+extra;
      return {...r,score};
    }).filter(r=>variant==='bm25'?r.bm>.2||r.direct:r.score>=.23&&(r.hit>0||r.intent||r.conceptual||r.direct))
      .sort((a,b)=>b.score-a.score||b.hit-a.hit);
    const docsByGroup=new Map();
    for(const r of combined){
      const key=r.parent||r.id;
      if(!docsByGroup.has(key))docsByGroup.set(key,r);
    }
    return [...docsByGroup.values()].slice(0,limit);
  }
  const normalizeQuery=x=>String(x??'').trim();
  // UTF-16 units (the same count used by the form). No implicit slicing.
  const maxQuery=720, maxAspects=8, maxSuggest=112;
  /* BEGIN INTENT V25 */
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
  /* END INTENT V25 */
  const fixedChannels25=Object.freeze({
    inpi:['INPI: como acompanhar pedidos e consultar a RPI','https://www.gov.br/inpi/pt-br/plataforma-integrada-de-atendimento/logica-dos-servicos'],
    anpd:['ANPD: como exercer os direitos de titular','https://www.gov.br/anpd/pt-br/fluxo-da-peticao-do-titular'],
    judiciario:['CNJ: orientações e serviços de consulta','https://www.cnj.jus.br/ouvidoria-cnj/carta-de-servicos-ao-cidadao/']
  });
  function goal25(text){
    const a=article(text);
    // Positional goal: do not confuse an introductory fact with the act
    // actually asked for after it. The complete clause remains retrievable.
    const m=text.match(/^(?:\s*(?:(?:eu|a gente|nos)\s+)?(?:tenho|temos|fiz|fizemos|recebi|recebemos|publiquei|enviei|enviamos|protocolei|depositei|hoje|ontem|achei|descobri)\b)[^?!\.]*[.?!]\s+(.+)$/iu);
    const head=m&&/^(?:e\s+)?(?:quero|preciso|pretendo|gostaria|como|qual|quais|posso|devo|onde|confira|veja|consulte)\b/i.test(m[1])?m[1]:text;
    // A noun plus an academic modifier names a field of study; there
    // is no delegated lookup act in a neutral search heading.
    if(/^\s*(?:pesquisa|estudo|analise|projeto)\s+(?:academic\w*|cientific\w*|universitari\w*|teoric\w*)\b/i.test(norm(head))&&
       !/\b(?:me diga|me informe|consiga|localize|descubra|confirme|consulte|procure|mostre|busque|verifique|qual|quem|onde|de quem|deste|dessa|dela|dele|hoje|ontem)\b|\d{7,}/.test(norm(head))){
      return {kind:'normative',action:'explain',object:'research',channel:'',reasons:['academic-topic-heading']};
    }
    return intent25(head,{exact:Boolean(a&&/^(?:\s*(?:qual (?:e|o) |mostre |cite |texto d[oea] |ver )?(?:art|\d))/i.test(head)),historical:Boolean(a?.historical)});
  }
  function rankingConfig(name='hybrid'){
    return {variant:['bm25','lexical'].includes(name)?'bm25':'hybrid',policy:name!=='no-scope',split:name!=='no-segmentation',legacyIntent:name==='legacy-intent',intent:'semantic'};
  }
  const qMark=/^(?:como|qual|quanto|quando|quem|onde|posso|preciso|e possivel|o que|em que|art(?:igo)?\.?)\b/;
  const action=/\b(?:acompanh\w*|acess\w*|avisa\w*|atuali[zs]\w*|calcu\w*|cadastr\w*|colet\w*|comunic\w*|confer\w*|contes\w*|corrig\w*|copi\w*|distribu\w*|edit\w*|emit\w*|exerc\w*|guard\w*|hosped\w*|incorpor\w*|ignora\w*|obten\w*|pag\w*|ped\w*|procura\w*|prote\w*|regist\w*|renov\w*|solici\w*|usa\w*|vence\w*)\b/;
  const discourse=/\b(?:tambem|alem disso|e ainda|enquanto|por outro lado|ja foi|ja esta|separadamente|diferenca|em cada|a mesma|a parte|o outro|para os dois)\b/;
  const decisiveCondition=/^(?:se|salvo|desde que|a menos que|quando (?:for|houver)|mesmo que|contanto que|exceto)\b/;
  // Strip no punctuation from the user's visible wording. This draft enumerates
  // legal-unit separators, then compares the independent objects/acts on both sides.
  function plainClauses(raw){
    const text=raw.replace(/((?:\b[Aa]rt(?:s|s?igos?)?|\b[Nn]|[\d]))\.(?=\s*(?:\d|[oº°]))/g,'$1\u0001');
    return text.split(/\s*([;!?]+|\.\s+(?=\p{L})|:\s+(?=\p{L})|,\s+|\s+e\s+|\s+(?:mas|enquanto|alem de|além de)\s+)\s*/u)
      .reduce((out,p,i)=>{if(i%2){if(out.length)out[out.length-1].boundary+=p;}else if(p.trim())out.push({s:p.replaceAll('\u0001','.').trim(),boundary:''});return out;},[]);
  }
  function legacySeparateQuery(query){
    const original=normalizeQuery(query);
    if(original.length>maxQuery)return [];
    // An explicit list of numbered articles can share one law and still consists
    // of independent lookups. Full paragraphs or incisos alone are not split.
    const common=article(original);
    const lawAbbr={lgpd:'LGPD',autor:'LDA',pi:'LPI',soft:'Lei 9.609',mci:'Marco Civil',lai:'LAI',eca:'ECA',ecad:'ECA Digital',hd:'habeas data',ec115:'EC 115',cdc:'CDC',cp:'Código Penal',cc:'Código Civil'};
    const lawIds=lawNames.filter(([,rx])=>rx.test(norm(original))).map(([s])=>s);
    const joint=original.match(/\b(?:arts?|artigos?)\.?\s*(\d+(?:\s*-\s*[a-z])?)[º°]?\s*(?:,\s*(\d+(?:\s*-\s*[a-z])?)[º°]?\s*)?(?:e|,)\s*(\d+(?:\s*-\s*[a-z])?)[º°]?(?:\b|$)/iu);
    if(joint&&lawIds.length===1&&common?.law&&!/§|\b(?:inciso|al[ií]nea|par[aá]grafo)\b/iu.test(original)){
      const name=lawAbbr[common.law];
      const history=common.historical?' · redação histórica':'';
      return joint.slice(1,4).filter(Boolean).map(n=>{
        const label='Art. '+n+' · '+name+history;
        return {label,research:label,inherited:[name]};
      });
    }
    const segments=plainClauses(original);
    if(segments.length<2)return [];
    const result=[];
    const make=x=>({label:x.trim(),research:x.trim(),inherited:[]});
    const count=x=>tok(x).filter(t=>!generic.has(t)).length;
    const target=x=>new Set(signalList(norm(x)).map(([k])=>k));
    const outside=x=>externalDomains.find(([, ,a])=>a.test(norm(x)))?.[0];
    const findTargets=s=>target(s);
    const inherentlyDependent=x=>decisiveCondition.test(norm(x))||/^\b(?:sem que|para que)\b/.test(norm(x));
    const fuse=(a,b,sep)=>(a+(/[;!?.,:]/.test(sep)?sep.trim()+' ':sep||' ')+b).trim();
    let left=segments[0].s, firstContext='';
    for(let i=1;i<segments.length;i++){
      let right=segments[i].s;
      const sep=segments[i-1].boundary, a=norm(left), b=norm(right);
      const leftFocus=left.split(/[:.!?]\s+(?=[a-zà-ú])/i).at(-1);
      const leftSignals=findTargets(leftFocus), rightSignals=findTargets(right);
      const asked=s=>qMark.test(norm(s))||qMark.test(norm(s.split(/[:.!?]\s+(?=[a-zà-ú])/i).at(-1)));
      const splitDocument=article(left)&&article(right);
      // Do not split complement lists with the same requested operation.
      const different = [...rightSignals].some(x=>!leftSignals.has(x))&&[...leftSignals].some(x=>!rightSignals.has(x));
      const outsideMix=Boolean(outside(left))!==Boolean(outside(right))&&(strongLocal.test(a)||strongLocal.test(b)||leftSignals.size||rightSignals.size);
      const independentGoal=qMark.test(b)&&asked(left);
      const leftAsk=qMark.test(a)||action.test(a), rightAsk=qMark.test(b)||action.test(b);
      const continuation= /^\b(?:o que (?:muda|verificar|fazer)|como (?:contesto|fac[oç]o|procedo|posso)|quais os?|posso (?:aplicar|usar) a mesma|qual a diferenca)\b/.test(b)&&!rightSignals.size&&!outside(right);
      const hasAnchor=rightSignals.size>0||strongLocal.test(b)||outside(right)||article(right);
      const clearlyParts=splitDocument||outsideMix||different&&(count(left)>=2&&count(right)>=2)&&!(sep.trim()===';'&&rightSignals.size===1&&leftSignals.size>1&&leftSignals.has([...rightSignals][0])&&!qMark.test(a))||
        independentGoal&&count(right)>=1&&!(rightSignals.size&&leftSignals.size&&!different)||
        /[;?!\.]/.test(sep)&&leftAsk&&rightAsk&&(hasAnchor||discourse.test(b));
      if((inherentlyDependent(right)&&!splitDocument&&!outsideMix)|| continuation || !clearlyParts){
        // A shared preamble can supply the subject of an elliptical legal request,
        // but never silently remove restrictive qualifiers (se, salvo, não, só).
        if(!firstContext&&/[;\.:]/.test(sep)&&!qMark.test(a)&&qMark.test(b)&&!leftSignals.size)firstContext=left;
        left=fuse(left,right,sep);
      }else{
        result.push(make(left));
        left=right;
      }
      if(result.length===2){for(let j=i+1;j<segments.length;j++)left=fuse(left,segments[j].s,segments[j-1].boundary);break;}
    }
    if(!result.length)return [];
    result.push(make(left));
    const add=(item,terms)=> {
      if(!terms||item.research.length+terms.length+1>maxQuery)return item;
      return {...item,research:item.research+' '+terms,inherited:[...item.inherited,terms]};
    };
    return result.map((item,i)=>{
      let q=norm(item.label);
      if(firstContext&&tok(item.label).length<3)item=add(item,firstContext);
      const reference=article(item.label);
      if(reference&&!reference.law&&lawIds.length===1&&result.some(other=>article(other.label)?.law===lawIds[0]))
        item=add(item,lawAbbr[lawIds[0]]);
      // Semantic dependency from a conversational anaphor, not from invented facts.
      if(i&&/\b(?:meu pedido|deste pedido|do mesmo protocolo|ela ignorar|nao responder|sem resposta|a empresa se negou|nao atendeu)\b/.test(q)&&
         result.slice(0,i).some(x=>signalList(norm(x.label)).some(([k])=>k==='data.subject')))
        item=add(item,'pedido do titular de dados petição');
      if(/\b(?:contesto|contestar|impugno|invalidar|questionar)\b/.test(norm(original))&&
        /\b(?:pedido|concedid\w*|depositad\w*|publicad\w*)\b/.test(q)&&
        /\b(?:marca|patente)\b/.test(q))item=add(item,'contestar o ato');
      if(/\b(?:meus dados|meu cadastro)\b/.test(q)&&/\b(?:tirou|origem|de onde|obteve)\b/.test(q))item=add(item,'acesso e origem dos dados pelo titular');
      if(/\bmelhor interesse\b/.test(q)&&! /\b(?:adolescen\w*|crianca\w*|menor\w*)\b/.test(q)&& /\b(?:adolescen\w*|crianca\w*|menor\w*)\b/.test(norm(original)))item=add(item,'crianças e adolescentes');
      return item;
    });
  }

  // Mask reference punctuation/quoted literals, without changing offsets.
  // Splits compare each pair of intents; conditions remain part of their clause.
  function splitSpans25(text){
    const masked=text
      .replace(/"(?:[^"\n]*)"|“[^”\n]*”|‘[^’\n]*’|\([^()]*\)/gu,x=>x.replace(/[^\s]/gu,c=>'\u0002'.repeat(c.length)))
      .replace(/(\b(?:art(?:s|igos?)?|n|inc|al)\.|[0-9]\.(?=[0-9]))/giu,m=>m.replace('.','\u0001'));
    const cut=/[;!?]+(?:\s+|$)|[.]\s+(?=[\p{L}\p{N}])|,\s+|:\s+|\s+(?:e\s+tamb[eé]m|e\s+ainda|bem como|al[eé]m de|al[eé]m disso|enquanto|mas|tamb[eé]m|depois|por fim|e)\s+/giu;
    const items=[];let start=0;
    for(const m of masked.matchAll(cut)){
      if(m.index>start)items.push({start,end:m.index,sep:text.slice(m.index,m.index+m[0].length)});
      else if(items.length)items.at(-1).sep+=text.slice(m.index,m.index+m[0].length);
      start=m.index+m[0].length;
    }
    if(start<text.length)items.push({start,end:text.length,sep:''});
    return items;
  }
  const qCore25=/^(?:(?:tambem|ainda|primeiro|depois|por fim|entao)\s+)*(?:como|qual|quais|quanto|quando|quem|onde|posso|preciso|devo|e possivel|o que|em que|por que|queria|quero|gostaria|me diga|me informe|veja|verifique|confira|descubra|consulte|confirme)\b/;
  const goalVerb25=/\b(?:acompanh|autoriz|averb|cadastr|comprov|confirm|consult|descobr|emit|encontr|licen|ped|pretend|prov|reclam|recorr|solicit|verific|quer|querer|queria|explic)\w+/;
  const legalCue25=/\b(?:capas? de|foto\w*|conced\w*|logotipo|software|codigo(?:-fonte)?|app|incidente|aplicativo|alunos?|patent\w*|inven\w*|crianca\w*|adolescen\w*|menor\w*|empreg\w*|operador|contrato|e-?mail|contato|cpf|matricula|dominio publico|marca\w*|direito\w*|despacho|decisao|rpi|lpi|lgpd|lda|cadastro|anuidade|clausula\w*|licenca|notific\w*|obras?|base legal|document\w*|certidao|prazo|andamento|protocol\w*|pedido|registro|dados)\b/;
  const conditional25=/^(?:sabendo|considerando|supondo|dado que|se|mesmo se|quando (?:for|houver)|salvo|exceto|desde que|a menos que|mesmo que|caso|contanto que|sem que|para que|na hipotese)\b/;
  function separateQuery(q,config={},nested=false){
    const text=normalizeQuery(q);
    if(text.length>maxQuery)return [];
    const lawAbbr={lgpd:'LGPD',autor:'LDA',pi:'LPI',soft:'Lei 9.609',mci:'Marco Civil',lai:'LAI',eca:'ECA',ecad:'ECA Digital',hd:'habeas data',ec115:'EC 115',cdc:'CDC',cp:'Código Penal',cc:'Código Civil'};
    const names=lawNames.filter(([,rx])=>rx.test(norm(text))).map(([s])=>s);
    const refList=text.match(/\bart(?:s|igos?)?\.?\s*((?:\d{1,4}(?:\s*-\s*[a-z])?[º°]?\s*(?:,\s*|\s+e\s+|\s+ou\s+))+\d{1,4}(?:\s*-\s*[a-z])?[º°]?)/iu);
    if(refList&&!nested&&!/§|\b(?:inciso|al[ií]nea|par[aá]grafo)\b/iu.test(text)){
      const base=refList.index+refList[0].indexOf(refList[1]);
      const end=base+refList[1].length, following=text.slice(end);
      // A sequence can be followed by another independent instruction. Resolve
      // its nearest named statute first, then parse the remaining goal anew.
      const detach=following.search(/\s+(?:e|mas|tamb[eé]m)\s+(?:art(?:s|igo)?\b|cite|diga|leia|como|qual|mostre|explique|veja|confira|consulte|verifique)\b|[;!?]\s+(?=\p{L})/iu);
      const localLaw=detach>=0?text.slice(0,end+detach):text;
      const possible=lawNames.filter(([,rx])=>rx.test(norm(localLaw))).map(([k])=>k);
      if(possible.length===1){
        const law=possible[0], name=lawAbbr[law], history=article(localLaw)?.historical?' redação histórica':'';
        const result=[...refList[1].matchAll(/\d{1,4}(?:\s*-\s*[a-z])?[º°]?/giu)].map(m=>({
          text:m[0],label:'Art. '+m[0]+' · '+name+history,research:'Art. '+m[0]+' '+name+history,
          inherited:[name], start:base+m.index,end:base+m.index+m[0].length
        }));
        if(detach>=0){
          const retained=following.slice(detach), payload=retained.replace(/^\s*(?:e|mas|tamb[eé]m)[\s]+|^[;!?]+\s*/iu,'').trim();
          const at=text.indexOf(payload,end+detach);
          if(payload&&at>=0){
            const tail=separateQuery(payload,config,true);
            if(tail.length)result.push(...tail.map(v=>({...v,start:v.start+at,end:v.end+at})));
            else result.push({text:payload,label:payload,research:payload,inherited:[],start:at,end:at+payload.length});
          }
        }
        return result;
      }
    }
    const pieces=splitSpans25(text);
    if(pieces.length<2)return [];
    const result=[];
    const read=(a,b)=>text.slice(a,b).trim();
    const make=(start,end)=>{const s=read(start,end);return {start,end,text:s,label:s,research:s,inherited:[]};};
    const terms=x=>tok(x).filter(t=>!generic.has(t)).length;
    const cap=x=>[...new Set(signalList(norm(x)).map(([k])=>k))];
    const external=x=>externalDomains.find(([, ,a])=>a.test(norm(x)))?.[0];
    const asked=x=>qCore25.test(norm(x).trim().replace(/^e\s+/,''));
    const verb=x=>action.test(norm(x))||goalVerb25.test(norm(x));
    let left=pieces[0], intro='', leadingCondition=conditional25.test(norm(read(left.start,left.end)));
    for(let i=1;i<pieces.length;i++){
      const right=pieces[i], sep=pieces[i-1].sep, x=read(left.start,left.end), y=read(right.start,right.end), b=norm(y);
      const tx=cap(x), ty=cap(y), fx=goal25(x,config), fy=goal25(y,config);
      const ex=external(x), ey=external(y), ax=article(x), ay=article(y);
      const hard=/[;.!?]/.test(sep), conjunct=/\b(?:e|tambem|quanto|depois|fim|como|mas|enquanto|alem)\b/.test(norm(sep));
      const dependent=conditional25.test(b)||/^(?:sem|com)\s/.test(b)&&!asked(y);
      const conditionPreamble=leadingCondition&&!asked(x)&&!/[;.!?]/.test(sep);
      const contextPreamble=/:/.test(sep)&&!verb(x)&&!asked(x)&&!ax;
      const evidencePreamble=hard&&!asked(x)&&!verb(x)&&!ax&&!/\?/.test(sep);
      const distinct=ty.some(k=>!tx.includes(k))&&tx.some(k=>!ty.includes(k));
      const factual=fy.kind==='unavailable'||fx.kind==='unavailable'||fy.kind==='individual'||fx.kind==='individual';
      const separateFactual=factual&&fx.kind!==fy.kind&&(asked(y)||hard||verb(y)&&! /^(?:o|a|os|as|um|uma)\b/.test(b))&&terms(y)>0;
      const sameDomainNewGoal=asked(y)&&(verb(y)||legalCue25.test(b)||/\?/.test(sep))&&(asked(x)||verb(x)||ax||/\?/.test(sep));
      const ellipsis= /^\s*(?:o que (?:muda|verificar|fazer)|como (?:contesto|faco|procedo|posso)|quais os?|qual a diferenca)\b/.test(b)
                      &&!ty.length&&!ey&&!legalCue25.test(b)&&!ay;
      const newObject=distinct&&terms(x)>=2&&terms(y)>=2&&(verb(y)||hard||conjunct);
      const objectTransition=Boolean(ex)!==Boolean(ey)&&(tx.length||ty.length||strongLocal.test(norm(x+b)))&&(asked(y)||verb(y)||hard);
      const newVerb=(hard||conjunct||sep.includes(','))&&verb(y)&&(verb(x)||asked(x))&&terms(y)>=2&&
        (ty.length||legalCue25.test(b)||ey)&&
        (/^(?:[\p{L}]+\s+){0,2}[a-z]+(?:ar|er|ir)\b/u.test(b)||hard||asked(y)||distinct)&&
        !/^(?:o|a|os|as|dos?|das?|nos?|nas?|com|sem|em|uma?|para)\b/.test(b);
      const newDoc=Boolean(ax&&ay);
      const strongEnd=/[?!]/.test(sep)&&terms(y)>0&&(verb(y)||asked(y)||legalCue25.test(b)||ey||ay);
      const oneGoalPreamble=!/[?!]/.test(sep)&&!asked(x)&&!ax&&!distinct&&
         /^(?:(?:eu|nos|a gente|recentemente|ontem)\s+)?(?:fiz|tenho|achei|recebi|enviei|coloquei|publiquei|depositei|protocolei|sou|trabalho|o meu|minha|meu)\b/u.test(norm(x))&&
         (asked(y)||verb(y))&&!(fx.kind==='unavailable'||fx.kind==='individual');
      const regulationSuffix=ax&&!ay&&/\b(?:redacao|revogad\w*|texto anterior|texto original|nao quero que seja|historico)\b/.test(b)&&
         !ty.length&&!ey;
      const noNewExternalObject=ex&&!ey&&!ty.length&&!ay&&!legalCue25.test(b)&&fy.kind!=='unavailable';
      const isLeadFragment=/^(?:gostaria|queria|preciso|tambem|por fim|depois|e|mas|entao)$/.test(norm(x))&&/^(?:que |de |tambem |de que )/.test(b);
      const continuationOnly=(b.length<25&&!asked(y)&&!verb(y)&&!ay&&!ey)||
        (/^(?:o que|por onde|como) (?:devo |posso )?(?:estudar|aprender|comecar)\b/.test(b)&&!ty.length&&!legalCue25.test(b));
      let split=(newDoc||separateFactual||newObject||sameDomainNewGoal||objectTransition||newVerb||strongEnd||
         (hard&&(verb(x)||asked(x))&&(verb(y)||asked(y))&&(ty.length||legalCue25.test(b)||ey||ay)))&& !continuationOnly;
      if((dependent&&!newDoc)||conditionPreamble||contextPreamble||oneGoalPreamble||regulationSuffix||noNewExternalObject||isLeadFragment||
         (ellipsis&&!separateFactual&&!/[!?]/.test(sep)))split=false;
      if(!split){
        if(!intro&&(contextPreamble||evidencePreamble))intro=x;
        left={start:left.start,end:right.end,sep:right.sep};
        if(conditionPreamble)leadingCondition=false;
      }else{
        result.push(make(left.start,left.end));
        left=right;
        leadingCondition=conditional25.test(b);
      }
    }
    result.push(make(left.start,left.end));
    // Richer segmentation should never remove the useful legacy structure when
    // its only independent split is clearer and there are no conditional clauses.
    if(result.length<2){
      const legacy=legacySeparateQuery(text);
      if(legacy.length>1&&legacy.every(v=>asked(v.label)||cap(v.label).length||article(v.label))&&
         !external(text)&&!['unavailable','individual'].includes(goal25(text).kind)&&
         !conditional25.test(norm(text))&&!/[,;]\s*(?:se|salvo|desde que|mesmo que|exceto)\b/i.test(text)){
        let cursor=0;
        return legacy.map(x=>{const at=text.indexOf(x.label,cursor);if(at>=0)cursor=at+x.label.length;return {...x,text:x.label,start:Math.max(0,at),end:at>=0?cursor:0};});
      }
      return [];
    }
    const put=(v,k)=>{if(k&&v.research.length+k.length+1<=maxQuery&&!v.inherited.includes(k)){v.research+=' '+k;v.inherited.push(k);}return v;};
    const important=(v,id)=>cap(v.label).includes(id);
    return result.map((v,i)=>{
      const a=article(v.label), prev=result.slice(0,i);
      if(a&&!a.law&&names.length===1&&result.some(r=>article(r.label)?.law===names[0]))put(v,lawAbbr[names[0]]);
      if(i&&intro&&terms(v.label)<3)put(v,intro);
      const y=norm(v.label);
      if(i&&/\b(?:o mesmo processo|o mesmo pedido|desse pedido|deste pedido|desse registro|desta marca|desse recurso|no mesmo cadastro|essa obra|esse codigo|o mesmo titulo|o mesmo protocolo|ela ignorar|nao responder|sem resposta|empresa se negou|nao atendeu)\b/.test(y)){
        const families=[['data.subject','pedido do titular de dados'],['industrial.brand','marca no INPI'],
          ['industrial.patent','patente no INPI'],['industrial.design','desenho industrial no INPI'],['copyright.use','obra protegida por direitos autorais'],
          ['software.proof','programa de computador'],['software.rights','programa de computador']];
        const previous=prev.at(-1);
        const eligible=families.filter(([id])=>important(previous,id)).map(([,hint])=>hint);
        if(new Set(eligible).size===1)put(v,eligible[0]);
      }
      if(i&&/\b(?:prazos?|vigencia|tags?|quanto custa|e se|como fazer|devo avisar|quem decide)\b/.test(y)&&terms(v.label)<3){
        const previous=prev.at(-1), cue=cap(previous.label);
        if(cue.length===1){const entry=aspectTax.find(([id])=>id===cue[0]);const value=entry?.[2]?.exec(norm(previous.label))?.[0];put(v,value);}
      }
      if(i&&/\b(?:resultado|status|andamento|decisao|despacho|protocolo|registro)\b/.test(y)&&
          /\b(?:cada um|do mesmo|do anterior|desse|disso|deles|delas|sobre ele|sobre ela)\b/.test(y)&&!strongLocal.test(y)){
        const previous=prev.at(-1), g=goal25(previous.label,config);
        if(g.kind==='unavailable'&&g.object){
          const safe={inpi:'processo oficial no INPI',judiciario:'processo judicial',anpd:'requerimento na ANPD'};
          put(v,safe[g.channel]||'processo concreto');
          if(!asked(v.label)||!/\bcomo\b/.test(y))v.inheritedLookup={channel:g.channel,object:g.object};
        }
      }
      return v;
    });
  }
  const group=r=>r.parent||r.id;
  const refine25=(q,g,isCompound)=>{
    const t=norm(q), signals=new Set(signalList(t).map(([id])=>id));
    if(/\b(?:dados?|cadastro)\b/.test(t)&&/\b(?:meus dados|minhas informac\w*|sobre mim|monitor\w* de acesso|meu cadastro)\b/.test(t)&&
      /\b(?:de onde|origem|tirou|revel\w*|acesso|guard\w*)\b/.test(t)&&!signals.has('data.redress'))
      return {expansion:'LGPD direitos do titular confirmação acesso origem dados',domain:'lgpd'};
    if(/\b(?:ignor\w*|recus\w*|neg\w*|sem resposta|nao atend\w*)\b/.test(t)&&
       /\b(?:pedido|dados?|direito do titular)\b/.test(t)&& /\b(?:dados?|empresa|controlador|loja|titular)\b/.test(t))
      return {expansion:'petição de titular ANPD pedido recusado direitos dados',domain:'lgpd'};
    if(/\b(?:orcament\w*|tabel\w*|tarif\w*|cust\w*|retribuic\w*|taxa\w*|valores|reservei)\b/.test(t)&&
       (/\b(?:inpi|marca\w*|patent\w*|desenho industrial|registro de software)\b/.test(t)||g.action==="plan")&&
       ! /\b(?:veicul\w*|imove\w*|bancar\w*|iptu|aduaneir\w*)\b/.test(t))
      return {expansion:'organizador orçamento retribuições condições unidade valor INPI',domain:'procedimentos'};
    if(/\b(?:compar\w*|difer\w*|distingu\w*|mesma coisa)\b/.test(t)&&
       /\b(?:marca|logotipo)\b/.test(t)&&/\b(?:desenho industrial|aparencia)\b/.test(t))
      return {expansion:'diferenças entre marca e desenho industrial aparência nome proteção comparar',domain:'marcas'};
    if(/\b(?:comprov\w*|prova\w*|autoria|cri\w*)\b/.test(t)&&
       /\b(?:fotografi\w*|imagem|ilustra\w*|obra)\b/.test(t)&&
       ! /\b(?:detra[nm]|email particular|contato privado)\b/.test(t))
      return {expansion:'direitos autorais comprovar autoria registro da obra prova',domain:'direitos-autorais'};
    if(/\b(?:componente\w*|dependenc\w*|open source|licenca livre)\b/.test(t)&&
       /\b(?:licenc\w*|distribu\w*|public\w*|copyleft|remix\w*)\b/.test(t))
      return {expansion:'licenças de código fonte dependências e distribuição software',domain:'software'};
    if(signals.has('data.necessity')&&/\b(?:obrigatori\w*|necessar\w*|exig\w*|solicit\w*|ped\w*|informar)\b/.test(t)&&
       /\b(?:cpf|rg|telefone|endereco|cadastro|formulario)\b/.test(t)){
      return {expansion:'LGPD necessidade finalidade adequação dados pessoais',domain:'lgpd'};
    }
    if(signals.has('data.minors')&&/\b(?:cadast\w*|inscri\w*|trat\w*|colet\w*)\b/.test(t))
      return {expansion:'dados de crianças e adolescentes',domain:'lgpd'};
    if(signals.has('industrial.brand')&&/\b(?:registr\w*|deposit\w*)\b/.test(t)&&/\b(?:logo\w*|sinal distintivo)\b/.test(t))
      return {expansion:'registro de marca no INPI',domain:'marcas'};
    if(/\b(?:proteg\w*|protecao)\b/.test(t)&&/\b(?:software|codigo[- ]fonte|aplicativo|programa de computador)\b/.test(t)||
       isCompound&&/\b(?:proteg\w*|protecao)\b/.test(t)&&/\b(?:meu|nosso|proprio) codigo\b/.test(t)&&! /\b(?:codigo civil|codigo penal|codigo tributario|cliente|patente militar)\b/.test(t)){
      return {expansion:'proteção do programa de computador software direitos autoria',domain:'software'};
    }
    if(/\b(?:aplicac\w*|software|codigo|programa|aplicativo)\b/.test(t)&&
       /\b(?:emprego|empregador|trabalho|encomend\w*)\b/.test(t)&&
       /\b(?:direitos?|detem|dono|titular\w*|criac\w*)\b/.test(t))
      return {expansion:'software titularidade programa de computador criado emprego sem recursos do empregador',domain:'software'};
    if(signals.has('software.proof')&&/\b(?:autoria|versao|comprov\w*|prova\w*)\b/.test(t))
      return {expansion:'provas de versão autoria cadeia desenvolvimento software',domain:'software'};
    return null;
  };
  const focusFrames=[
    ['copyright.use',/\b(?:offline|redistribu\w*|capas?|coleca\w*|catalog\w*)\b/,/conferir as permissoes de um catalogo|uso de imagens/],
    ['copyright.use',/\b(?:so posso|autoriz\w*|permit\w*|impresso|modalidade)\b/,/licenca, autorizacao e cessao|licenca, cessao e limites/],
    ['data.subject',/./,/direitos do titular|confirmacao e acesso|encarregado e canal/],
    ['data.necessity',/(?:exig\w*|obrigatori\w*|necessar\w*|ped\w*|informar)/,/principios e bases legais|finalidade e adequacao|necessidade e minimizacao/],
    ['data.minors',/./,/dados de criancas e adolescentes|melhor interesse/],
    ['procedure.monitor',/(?:onde|como|acompanha\w*|consulta\w*)/,/acompanhar, responder|acompanhar um pedido|revista da propriedade industrial/],
    ['industrial.design',/(?:acompanha\w*|despach\w*|pedido|protocolo)/,/desenho industrial|acompanhar, responder/],
    ['data.redress',/\b(?:petic\w*|ignor\w*|recus\w*|nao atend\w*|sem resposta|denunc\w*)\b/,/peticao de titular|denuncia a anpd/],
    ['industrial.brand',/\b(?:buscar|busca|procur\w*|parecid\w*|classe\w*|classifica\w*|colis\w*)\b/,/busca previa e classificacao/],
    ['industrial.brand',/\b(?:renov\w*|vigencia|dezenio|expira\w*|vence|venciment\w*)\b/,/concessao, renovacao e extincao de marca/],
    ['industrial.brand',/\b(?:pedido|pendente|publicad\w*|deposit\w*)\b.*\b(?:contes\w*|oposi\w*|impugn\w*)\b|\b(?:contes\w*|oposi\w*|impugn\w*)\b.*\b(?:pedido|pendente|publicad\w*|deposit\w*)\b/,/pedido, oposicao e recurso de marca/],
    ['industrial.patent',/\b(?:contes\w*|nulidade|recurs\w*|indefer\w*|exigencia)\b/,/exigencia, recurso e nulidade de patente/],
    ['data.cookies',/./,/cookies, estatisticas|recursos de terceiros e privacidade/],
    ['data.retention',/./,/por quanto tempo guardar os dados|hipoteses de conservacao/],
    ['data.sensitive',/\b(?:base legal|hipotese|trat\w*)\b/,/bases legais e legitimo interesse|dados pessoais e tratamento/],
    ['data.incident',/./,/seguranca e resposta a incidentes|quando avisar/],
    ['liability.civil',/./,/ato ilicito, dano e dever de reparar|multa, pena e indenizacao/],
    ['procedure.cost',/./,/custos, retribuicoes e descontos|organizador de custos/],
    ['software.deps',/./,/licencas de codigo, dependencias e distribuicao|licencas de bibliotecas/],
    ['software.proof',/\b(?:autoria|versao|comprov\w*|prova\w*)\b/,/provas de versao e cadeia/],
    ['software.proof',/\b(?:registro|inpi|recibo)\b/,/registro no inpi: e-software/]

  ];
  const recordBodies=new Map(idx.records.map(r=>[r.id,r]));
  function prioritizeAspect(q,raw){
    const p=norm(q), keys=new Set(signalList(p).map(([k])=>k));
    const frames=focusFrames.filter(([k, action])=>keys.has(k)&&action.test(p));
    if(!keys.size)return raw;
    const chapterHints=new Set(signalList(p).map(([,chapter])=>chapter));
    const grade=r=>{
      const id=r.parent||r.id, chapter=id.split('/')[0], parent=recordBodies.get(id);
      const title=norm(parent?.title||r.title);
      const matches=frames.filter(([, ,accepts])=>accepts.test(title)).length;
      const foreground=r.foreground||0;
      // A practical action asks for an object of study rather than a dictionary
      // definition. Blend an explainable routing prior with independent rank score.
      return matches*.34+(chapterHints.has(chapter)?.13:0)+(r.kind==='section'?.025:0)+
        (chapter==='glossario'?-.075:0)+(foreground>=2?.017:0)+r.score;
    };
    return [...raw].sort((a,b)=>grade(b)-grade(a));
  }


  function collect(query, config=rankingConfig(),limit=18){
    const q=normalizeQuery(query);
    if(q.length>maxQuery)return {query:q,records:[],aspects:[],state:{mode:'over-limit',reasons:['input-limit']}};
    const segments=config.split?separateQuery(q,config):[];
    const chosen=segments.length>1?segments:[{label:q,text:q,research:q,inherited:[],start:0,end:q.length}];
    const aspects=chosen.slice(0,maxAspects).map(entry=>{
      const query=entry.research, d=article(query);
      const g=entry.inheritedLookup?{kind:'unavailable',action:'lookup',...entry.inheritedLookup,reasons:['explicit-anaphora-to-official-record']}:goal25(query,config);
      const legacyBlock=config.legacyIntent?evidenceScope(query,[],{...config,legacyIntent:true}):null;
      if(g.kind==='unavailable'&&g.object==='case-record'&&
         /^\s*(?:atualiza\w*|editar|organiz\w*|revis\w*|compar\w*|planej\w*)\b.{0,40}\b(?:lista|orcamento|estimativa|planilha|valores)\b/.test(norm(query))&&
         /\b(?:reservei|previstos|planejad\w*|meus?|minhas?|estimei|hipotes\w*|projecao)\b/.test(norm(query))&&
         !/\b(?:publicad\w*|despach\w*|intima\w*|saiu|ultim\w*|atual(?!iza)|hoje|ontem)\b/.test(norm(query))){
        g.kind='procedure';g.action='plan';g.reasons=['edit-own-estimate'];
      }
      const blocked=config.policy&&(config.legacyIntent?legacyBlock?.mode==='unavailable':g.kind==='unavailable'||g.kind==='individual');
      const focus=blocked||d||config.legacyIntent?null:refine25(query,g,chosen.length>1);
      const probe=blocked?[]:rank(focus?query+' '+focus.expansion:query,limit,config.variant);
      const state=blocked?(config.legacyIntent?legacyBlock:
        {mode:g.kind,reasons:g.reasons,reference:fixedChannels25[g.channel]}):evidenceScope(query,probe,config);
      if(focus)state.focus=focus.domain;
      const keep=['results','article-choice','exact'].includes(state.mode)&&!d?.historical;
      let records=keep?probe:[];
      if(keep&&!d&&(focus||chosen.length>1||signalList(norm(query)).some(([k])=>k==='data.necessity'||k==='software.proof'||k==='industrial.design'&&g.kind==='procedure'))){
        records=prioritizeAspect(focus?query+' '+focus.expansion:query,records);
        if(focus){
          const byTopic=r=>Number((r.parent||r.id).startsWith(focus.domain+'/'));
          records=[...records].sort((a,b)=>byTopic(b)-byTopic(a));
        }
      }
      return {...entry,kind:g.kind,action:g.action,object:g.object,intentReasons:g.reasons,conditions:qualifiers25(entry.text),citation:d,state,records};
    });
    if(chosen.length>maxAspects){
      const start=chosen[maxAspects].start, tail=q.slice(start);
      aspects.push({label:tail,text:tail,research:tail,inherited:[],kind:'unknown',start,end:q.length,records:[],state:{mode:'budget',reasons:['aspect-budget']}});
    }
    const merged=new Map();
    for(let n=0;n<limit&&merged.size<limit;n++){
      for(const a of aspects){
        const r=a.records[n];
        if(r&&!merged.has(group(r)))merged.set(group(r),r);
      }
    }
    const records=aspects.length===1?aspects[0].records:[...merged.values()].slice(0,limit);
    return {query:q,records,aspects,state:aspects.length===1?aspects[0].state:{mode:'compound',reasons:['distinct-objects-or-acts']}};
  }
  function qualifiers25(text){
    const zero=/\b(?:n[aã]o|sem|s[oó]|apenas|exceto|salvo|se|desde que|antes de|depois de|mesmo que|caso)\b/giu;
    return [...String(text).matchAll(zero)].map(m=>({text:m[0],offset:m.index}));
  }
  let lastQuery25,lastResult25;
  function defaultPlan25(q){
    const normalized=normalizeQuery(q);
    if(normalized!==lastQuery25){lastQuery25=normalized;lastResult25=collect(normalized);}
    return lastResult25;
  }
  function search(q){return defaultPlan25(q).records;}
  function suggest(q){
    const text=normalizeQuery(q), input=norm(text);
    if(text.length>maxSuggest||(input.match(/[a-z0-9]/g)||[]).length<3)return [];
    const goal=goal25(text);
    if(['unavailable','individual'].includes(goal.kind))return [];
    const direct=rank(text,10), state=evidenceScope(text,direct);
    return ['out-of-scope','unavailable'].includes(state.mode)?[]:direct;
  }
  function parts(query){return separateQuery(query).map(x=>x.label);}
  function singleExplanation(query, records, state, selectedCategory){
    const q=norm(query), exact=article(q);
    if(['out-of-scope','unavailable','individual','over-limit','budget'].includes(state.mode))return {...state,records:[]};
    if(exact&&!exact.law)return {mode:'ambiguous-article',article:exact.a,records:[]};
    if(exact&&exact.historical)return {mode:'historical-device',device:exact,records:[]};
    if(exact?.law){
      const explicit=records.find(r=>r.kind==='device'&&r.sourceArticles?.includes(exact.law+'/'+exact.a));
      // A known article is not proof of the provision's subdivision.
      if(exact.locator&&(!explicit||!locatorMatches(exact.locator, explicit.part)))return {mode:'unverified-subdivision',device:exact,records:[]};
      const matches=explicit?[explicit]:records.filter(r=>r.direct&&r.foreground>=1&&r.sourceArticles?.includes(exact.law+'/'+exact.a));
      return matches.length?{mode:'answer',records:matches.slice(0,1)}:{mode:'none',device:exact,records:[]};
    }
    if(!records.length)return {mode:'none',records:[]};
    const active=contexts.filter(x=>x[2].test(q));
    const leaders=records.slice(0,7), categories=[...new Set(leaders.map(r=>r.category))];
    const signals=signalList(q);
    const genericIntent=/\b(?:prazo|prescrev\w*|autoriza\w*|protocol\w*|mult\w*|titularidade|recur\w*|guard\w*|registr\w*|criacao)\b/.test(q)&&!strongLocal.test(q)&&!signals.length;
    if(!selectedCategory&&!state.focus&&categories.length>1&&((active.length>=2&&new Set(active.map(([a])=>a)).size>1&&
      (!signals.length||state.margin<.15))||active.some(x=>x[0]==='prazos')||(tok(q).length<=2&&categories.length>2)||
      (genericIntent&&state.margin<.24)))
      return {mode:'choose',choices:categories.slice(0,6),records:[]};
    const good=leaders.filter(r=>(r.sourceArticles?.length||r.sourceRef||r.sourceRefs?.length)&&r.parent!==''&&
      (r.exactTitle||r.intent>=.75||r.conceptual>=.78||r.foreground>=3||
            (signals.length||state.focus&&group(r).startsWith(state.focus+'/'))&&r.foreground>=2&&r.coverage>=.24||
            signals.some(([key])=>focusFrames.some(([k,t,accepts])=>k===key&&t.test(q)&&accepts.test(norm(recordBodies.get(group(r))?.title||r.title)))))&&r.score>=.33);
    const first=good[0];
    if(!first)return {mode:'none',records:[]};
    return {mode:'answer',records:[first]};
  }

  const stateName25=mode=>({
    answer:'supported',choose:'ambiguous','ambiguous-article':'ambiguous','out-of-scope':'outside',
    unavailable:'unavailable',individual:'individual','historical-device':'historical',
    'unverified-subdivision':'unsupported',budget:'budget','over-limit':'budget',none:'unsupported'
  })[mode]||'unsupported';
  function describe25(a,selectedCategory='',supplied){
    const records=(supplied??a.records).filter(r=>!selectedCategory||r.category===selectedCategory);
    const decision=singleExplanation(a.research,records,a.state,selectedCategory);
    return {...decision,label:a.label,text:a.text,research:a.research,kind:a.kind,action:a.action,object:a.object,
      intentReasons:a.intentReasons,scope:a.state.mode,state:stateName25(decision.mode),
      start:a.start,end:a.end,conditions:a.conditions||[],inherited:a.inherited,citation:a.citation,
      candidates:records,sections:decision.records.map(r=>r.parent||r.id)};
  }
  function explain(query,records=undefined,selectedCategory='',split=true,variant='hybrid'){
    const config=rankingConfig(variant);
    const raw=variant==='hybrid'&&split?defaultPlan25(query):collect(query,{...config,split:split&&config.split});
    if(raw.aspects.length>1){
      const aspects=raw.aspects.map(a=>describe25(a,selectedCategory));
      // A repeated page isn't a repeated answer. Show the supported paragraph
      // under each aspect and retain its own scope and references.
      return {mode:'compound',aspects,records:aspects.flatMap(x=>x.records)};
    }
    if(!raw.aspects.length)return {mode:raw.state.mode,...raw.state,records:[]};
    return describe25(raw.aspects[0],selectedCategory,records);
  }
  function plan(query,variant='hybrid'){
    const raw=variant==='hybrid'?defaultPlan25(query):collect(query,rankingConfig(variant));
    return {query:raw.query,mode:raw.state.mode,records:raw.records,aspects:raw.aspects.map(a=>describe25(a)),
      budget:{characters:maxQuery,aspects:maxAspects,remaining:raw.aspects.some(a=>a.state.mode==='budget')}};
  }
  function citations(q){
    const as=separateQuery(q);
    return (as.length?as.map(s=>s.research):normalizeQuery(q).length<=maxQuery?[q]:[]).slice(0,maxAspects).map(article).filter(Boolean);
  }
  function variant(q,name,limit=18){return collect(q,rankingConfig(name),limit).records;}
  function assess(q,name='hybrid'){return (name==='hybrid'?defaultPlan25(q):collect(q,rankingConfig(name))).state;}
  g.__LeiReference = {collect,goal25,rank,evidenceScope,refine25,prioritizeAspect,
    signalList,strongLocal,group,recordBodies,describe25,separateQuery,fixedChannels25,
    article,locatorMatches,qualifiers25,normalizeQuery,rankingConfig,lawNames,tok,norm};
  g.LocalSearch = Object.freeze({search,suggest,norm,tok,article,citations,explain,variant,parts,assess,plan,maxQuery,maxSuggest});
})(typeof window === 'undefined' ? globalThis : window);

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
