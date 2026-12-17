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
  g.LocalSearch = Object.freeze({search,suggest,norm,tok,article,citations,explain,variant,parts,assess,plan,maxQuery,maxSuggest});
})(typeof window === 'undefined' ? globalThis : window);
