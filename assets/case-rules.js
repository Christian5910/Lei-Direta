/* The engine consumes confirmed choices only. Unknown never means no. */
(function(g){
'use strict';
const VERSION='BR-2026-12-12.3';
const core=['code','name','works','media','links','embeds','method','deps','local','accounts','minors','tech','team','product','international'];
const groups=[
 ['Criação, uso e titularidade',[
 ['code','O projeto tem código-fonte próprio?','software/protecao','software/registro','software/violacao'],
 ['name','O projeto usa nome ou logotipo próprio?','marcas/marca','marcas/registro'],
 ['works','O projeto inclui textos, obras ou material didático próprio?','direitos-autorais/obras','direitos-autorais/registro'],
 ['deps','Usa bibliotecas, modelos ou código de terceiros?','software/licencas'],
 ['team','Houve participação de cliente, empregador, equipe ou colaborador?','software/titularidade','direitos-autorais/autoria'],
 ['commissioned','O software foi feito sob encomenda ou em vínculo de trabalho?']]],
 ['Acervo e distribuição',[
 ['links','Inclui links comuns que abrem a página de origem?'],
 ['embeds','Incorpora players, quadros ou recursos de terceiros?','lgpd/cookies','direitos-autorais/uso'],
 ['media','Copia, hospeda, guarda offline ou distribui arquivos de terceiros?','direitos-autorais/catalogo','direitos-autorais/uso'],
 ['permission','Já reuniu os termos ou documentos de autorização para os arquivos copiados?']]],
 ['Público e dados',[
 ['local','Tem favoritos, anotações ou dados guardados no aparelho?','lgpd/conceitos'],
 ['accounts','Tem cadastro, métricas ou dados pessoais enviados a servidor?','lgpd/base-legal','lgpd/seguranca'],
 ['minors','O público inclui crianças ou adolescentes?','lgpd/criancas','internet/infancia'],
 ['international','Há possível transferência internacional de dados pessoais?','lgpd/transferencia'],
 ['sensitive','O projeto trata dados pessoais sensíveis, como saúde ou biometria identificadora?'],
 ['academic','O tratamento é exclusivamente para fins acadêmicos?'],
 ['consumer','A oferta é destinada a consumidores, com relação de consumo?','procedimentos/consumo-online']]],
 ['Tecnologia e aparência',[
 ['method','O projeto utiliza método de ensino ou processo educacional?','patentes/requisitos'],
 ['tech','Existe uma possível solução técnica além do método ou programa em si?','patentes/requisitos','patentes/procedimento'],
 ['disclosure','A solução técnica já foi divulgada fora de um ambiente confidencial?'],
 ['product','Existe produto físico com aparência ornamental que merece proteção?','marcas/desenho']]]
];
const questions=groups.flatMap(x=>x[1]);
const tracks={unknown:'Ainda não definido',brand:'Marca',patent:'Patente',design:'Desenho industrial',software:'Programa de computador',work:'Obra artística ou literária'};
const records={unknown:'Não sei',none:'Nenhum pedido para esse objeto',pending:'Pedido em andamento',granted:'Registro ou título concedido'};
const events={
 unknown:'Ainda não identificado',opposition:'Pedido de marca de terceiro publicado',
 requirement:'Exigência no meu processo',appeal:'Decisão desfavorável no meu processo',
 nullity:'Quero questionar um título concedido',infringement:'Suspeita de uso não autorizado de marca, obra ou código',
 dataRight:'Pedido de titular de dados não resolvido',dataReport:'Possível violação à LGPD a comunicar'
};
const areas={unknown:'Ainda não sei',br:'Brasil',mixed:'Brasil e outro país',foreign:'Apenas fora do Brasil'};
const fields={area:areas,track:tracks,record:records,event:events};
const phases=['Planejar','Preparar','Proteger','Registrar','Publicar','Acompanhar','Manter','Defender'];
const priorities={check:'Confirme antes de agir',recommended:'Recomendado',optional:'Facultativo',required:'Necessário se a condição legal se aplicar'};
function read(d,k){return d.answers?.[k]??(d.features?.includes(k)?'yes':'unanswered');}
function yes(d,...keys){return keys.some(k=>read(d,k)==='yes');}
function applies(d,k){
 const is=k0=>yes(d,k0), data=yes(d,'accounts','local','embeds','international','minors')||d.kind==='Projeto acadêmico';
 if(k==='commissioned')return yes(d,'code','team')||d.kind==='Software ou aplicativo';
 if(k==='permission')return is('media');
 if(k==='sensitive')return data||d.kind==='Software ou aplicativo';
 if(k==='academic')return d.kind==='Projeto acadêmico';
 if(k==='consumer')return d.economic!=='Gratuito'||d.kind==='Comércio ou serviço';
 if(k==='disclosure')return is('tech');
 return true;
}
function evaluate(profile){
 const f=k=>yes(profile,k);
 return {patentReview:f('tech'),methodWarning:f('method'),copyReview:f('media'),embedReview:f('embeds'),plainLinks:f('links'),
 dataFlowReview:yes(profile,'local','accounts','embeds','international','minors')};
}
const R=(source,article='')=>({source,article});
const titles={
 'copy-permission':'Permissão para reproduzir ou distribuir','plain-links':'Origem dos links',
 'embed-review':'Incorporação e fluxo de dados','code-title':'Titularidade do código',
 'sensitive-basis':'Hipótese de dados sensíveis','dependency-license':'Licenças das dependências',
 'map-data':'Mapa de dados','data-security':'Medidas de segurança','minors-review':'Público infantil e adolescente',
 'transfer-review':'Transferência internacional','academic-review':'Finalidades de pesquisa',
 'consumer-notices':'Informações de venda','patent-before':'Solução técnica antes da divulgação',
 'patent-after':'Informações da divulgação','patent-disclosure-check':'Confirmação da divulgação',
 'brand-search':'Pesquisa de marcas','brand-file':'Pedido de marca','patent-file':'Pedido de patente',
 'brand-opposition':'Oposição de marca','brand-nullity':'Nulidade de marca','patent-nullity':'Nulidade de patente',
 'check-appeal':'Recurso','meet-requirement':'Exigência','data-petition':'Petição de titular',
 'data-report':'Denúncia','watch-file':'Acompanhamento do pedido','method-scope':'Método de ensino',
 'identify-use':'Uso possivelmente não autorizado','software-register':'Registro de software','work-register':'Registro de obra','design-review':'Desenho industrial',
 'event-review':'Conferência de evento', 'object-confirm':'Verificação do ativo', 'inventory':'Identificação de ativos','sources':'Pesquisa de fontes','evidence':'Evidências lícitas',
 'authorship':'Autoria da obra','maintain-brand':'Manutenção de marca','maintain-patent':'Manutenção de patente','maintain-design':'Manutenção de desenho industrial'
};
const title=k=>{const family=k.split('--',1)[0];return Object.hasOwn(titles,family)?titles[family]:null;};
const task=(id,phase,priority,title,why,action,documents,topic,refs,tool='',agency='',deadline='')=>({id,phase,priority,title,why,action,documents,topic,refs,tool,agency,deadline,dependsOn:[]});
function planCore(d){
 const f=(...ks)=>ks.some(k=>applies(d,k)&&yes(d,k)), a=k=>read(d,k), y=evaluate(d), local=d.area!=='foreign';
 const stage=d.stage, event=d.event||'unknown', track=d.track||'unknown', record=d.record||'unknown';
 const tasks=[],alerts=[], adds=(ok,...p)=>{if(ok)tasks.push(task(...p));};
 adds(true,'inventory','Planejar','recommended','Identifique ativos e responsáveis','Todo projeto precisa separar o que criou do que apenas usa.','Faça uma lista dos materiais próprios, de terceiros e dos serviços usados.','Lista de arquivos, titulares e pessoas responsáveis.','procedimentos/preparar',[R('autor','7'),R('soft','2')],'acervo');
 adds(true,'sources','Preparar','recommended','Pesquise o direito e anote as dúvidas','O roteiro depende das informações do seu perfil.','Abra as fontes das tarefas aplicáveis e anote o que ainda precisa confirmar.','Lista de perguntas, fontes e decisões.','procedimentos/preparar',[R('inpi'),R('anpd')]);
 if(!local)alerts.push('Você indicou atuação apenas no exterior. Os caminhos brasileiros abaixo não determinam a regra do outro país. Confira se há público, coleta de dados, fornecedores ou registros no Brasil.');
 if(d.access!=='Público'&&(y.copyReview||y.dataFlowReview))alerts.push('Mesmo em área restrita, confira permissões de distribuição e o que pode ser registrado no acesso.');
 if(!d.area||d.area==='unknown')alerts.push('A atuação não foi delimitada. Use as fontes brasileiras abaixo como referência e confirme a jurisdição antes de agir.');
 if(d.area==='mixed')alerts.push('Brasil e outro país: confira o alcance local e a legislação de cada país envolvido. A plataforma só cobre o direito brasileiro.');
 if(f('consumer')&&f('academic'))alerts.push('Foram confirmados fim exclusivamente acadêmico e relação de consumo. Confirme se são operações distintas antes de escolher a base legal ou aplicar alguma exceção.');
 if(a('international')==='yes'&&a('accounts')==='no'&&a('embeds')==='no')alerts.push('Você apontou possível transferência internacional, mas respondeu que não há dados enviados a servidor nem incorporação. Confira o fluxo e de onde partiria a transferência.');
 if(record==='none'&&['requirement','appeal','nullity'].includes(event))alerts.push('Foi selecionado um ato de processo, mas você informou que não há pedido para esse objeto. Confirme de qual processo é o ato. O roteiro não indica protocolo para esse cenário.');
 if(a('tech')==='no'&&track==='patent')alerts.push('Patente foi escolhida, mas não foi indicada uma solução técnica. Confirme o objeto antes de cogitar depósito.');
 if(['opposition','requirement','appeal','nullity'].includes(event)&&stage!=='Possível violação'&&stage!=='Registro em andamento')alerts.push('O ato escolhido pede conferência de um processo. Se estiver no seu perfil, indique registro em andamento ou possível violação.');
 if(!local)return {tasks,alerts,unknown:[]};
 adds(f('team','commissioned')&&(f('code')||d.kind==='Software ou aplicativo'),'code-title','Preparar','check','Confira a titularidade do código','Você indicou equipe, encomenda ou vínculo de trabalho.','Compare o contrato, as tarefas e as condições de criação com o art. 4º. A resposta não define automaticamente quem é o titular.','Contrato, descrição do encargo, versões e evidências de autoria.','software/titularidade',[R('soft','4')]);
 adds(f('deps'),'dependency-license','Preparar','check','Leia as licenças das dependências','Há componentes de terceiros.','Anote versão, licença e requisitos para uso e distribuição. Acesso ao repositório não substitui a licença aplicável.','Licenças distribuídas com os componentes e comprovantes de versão.','software/licencas',[R('soft','9'),R('autor','29')]);
 adds(f('works'),'authorship','Proteger','recommended','Documente a autoria da obra','O projeto tem texto, arte ou material próprio.','Separe autoria, titularidade e eventual autorização de colaboradores. O registro autoral é facultativo e não corrige permissões faltantes.','Arquivos originais, versões, contratos e permissões.','direitos-autorais/autoria',[R('autor','18'),R('autor','22')]);
 adds(f('code')&&stage!=='Possível violação','software-register','Registrar','optional','Consulte o registro de software','Você indicou código próprio.','Confira o serviço oficial se for útil documentar a autoria ou titularidade. O registro não é condição de proteção.','Titular, versão e documentação pedida pelo serviço.','software/registro',[R('soft','2'),R('inpi_rpc')],'custos','INPI');
 adds(f('works')&&track==='work'&&record!=='granted'&&stage!=='Possível violação','work-register','Registrar','optional','Confira o registro da obra','Você selecionou obra como o objeto de registro.','Consulte o serviço adequado ao tipo de obra. Nem toda modalidade é registrada pela Biblioteca Nacional.','Identificação da obra, titular e condições do órgão.','direitos-autorais/registro',[R('autor','19'),R('bn_servico')],'custos','Órgão competente para a modalidade');
 adds(y.plainLinks,'plain-links','Publicar','recommended','Confira a origem dos links','O link comum aponta para a página de origem.','Verifique o endereço e se a fonte é legítima. Avalie cópia ou incorporação separadamente se também ocorrerem.','Endereços e origem de cada material.','direitos-autorais/catalogo',[R('autor','29')],'acervo');
 const copyDetail=a('permission')==='yes'?'Você informou que já tem termos ou documentos. Compare o que permitem com o uso concreto.':'Confirme a licença, autorização ou hipótese aplicável. Sem essa verificação, mantenha uma alternativa como link para a página legítima.';
 adds(y.copyReview,'copy-permission','Publicar','required','Confira a permissão para reproduzir ou distribuir','Antes de publicar um arquivo copiado, verifique o alcance da autorização.',copyDetail,'Licença, autorização, titular e justificativa de eventual exceção.','direitos-autorais/uso',[R('autor','29'),R('autor','46')],'acervo');
 adds(y.embedReview,'embed-review','Publicar','check','Revise a incorporação e o fluxo de dados','Há player ou recurso de terceiro na página.','Confira os termos do provedor e se ele recebe dados ao abrir a página. Separe um simples link da incorporação.','Configuração do player, destinatários e finalidade dos dados.','lgpd/cookies',[R('autor','29'),R('anpd_cookies')],'mapa-dados');
 adds(y.dataFlowReview||f('sensitive'),'map-data','Preparar','recommended','Mapeie dados, finalidade e destinatários','O perfil inclui um possível fluxo de dados.','Separe o que fica no aparelho, o que sai dele e o que terceiros recebem. Determine quais operações tratam dados pessoais e as bases cabíveis.','Lista de operações, categorias, destinatários e critérios de retenção.','lgpd/registro-operacoes',[R('lgpd','6'),R('lgpd','7'),R('lgpd','37')],'mapa-dados');
 adds(f('accounts','sensitive'),'data-security','Publicar','required','Planeje medidas de segurança','Você indicou dados em servidor ou dados sensíveis.','Quando a LGPD se aplicar, adote medidas técnicas e administrativas adequadas desde a concepção. Revise quem acessa os dados e como restringir o acesso.','Fluxos e controles de acesso, descarte e resposta a incidentes.','lgpd/seguranca',[R('lgpd','46'),R('anpd_rcis')],'mapa-dados','ANPD');
 adds(f('sensitive'),'sensitive-basis','Preparar','required','Confira a hipótese legal de dados sensíveis','Você confirmou tratamento de dados sensíveis.','Verifique se a categoria se enquadra no art. 5º, II e examine o art. 11. Não reaproveite automaticamente a hipótese usada para outro dado.','Categoria, finalidade, hipótese legal e controles.','lgpd/base-legal',[R('lgpd','5'),R('lgpd','11')],'mapa-dados');
 adds(f('minors'),'minors-review','Publicar','check','Avalie o público infantil e adolescente','O projeto pode alcançar crianças ou adolescentes.','Confirme a idade do público, se há tratamento e quais normas se aplicam. Para tratamento de dados, avalie o melhor interesse no caso concreto.','Descrição do serviço, faixa etária, finalidade e avaliação de risco.','lgpd/criancas',[R('lgpd','14'),R('anpd_menores'),R('ecad')],'mapa-dados','ANPD');
 adds(f('international'),'transfer-review','Preparar','check','Verifique se há transferência internacional','Você assinalou possível envio de dados ao exterior.','Confirme de onde partem os dados, quem os recebe, o país e se a operação exige mecanismo do art. 33 e da regulamentação da ANPD.','Prestadores, contratos, origem, destino e mecanismo aplicável.','lgpd/transferencia',[R('lgpd','33'),R('anpd_rtid')],'mapa-dados','ANPD');
 adds(d.kind==='Projeto acadêmico'&&(y.dataFlowReview||f('sensitive','academic')),'academic-review','Preparar','check','Separe as finalidades de pesquisa e operação','O perfil é acadêmico.','Confira se o tratamento é exclusivamente acadêmico, se o agente se enquadra como órgão de pesquisa e quais hipóteses dos arts. 7º e 11 se aplicam.','Finalidades, categorias de dados, agente e vínculo institucional.','lgpd/alcance',[R('lgpd','4'),R('lgpd','5'),R('lgpd','7'),R('lgpd','11')],'mapa-dados');
 adds(f('consumer'),'consumer-notices','Publicar','required','Confira as informações de venda','Foi confirmada a hipótese de uma relação de consumo.','Em comércio eletrônico, confira identificação do fornecedor, preço, termos, atendimento e arrependimento quando cabível.','Oferta, telas da contratação, termos e canal de atendimento.','procedimentos/consumo-online',[R('loja','2'),R('loja','5'),R('cdc','49')]);
 adds(f('name')&&record!=='granted'&&stage!=='Possível violação','brand-search','Proteger','recommended','Pesquise marcas antes de pedir registro','Há nome ou marca própria sem título informado para esse objeto.','Pesquise sinais próximos e a classe de produtos ou serviços. O resultado da pesquisa não garante que o pedido será concedido.','Nome, apresentação gráfica e lista de produtos ou serviços.','marcas/busca-classificacao',[R('pi','122'),R('pi','124'),R('inpi_classes')],'comparar','INPI');
 adds(track==='brand'&&record==='none'&&f('name')&&stage!=='Possível violação','brand-file','Registrar','optional','Confira o pedido de registro de marca','Você confirmou marca como objeto e que ainda não há pedido.','Se decidir depositar, verifique qualidade do requerente, classe, apresentação e tabela oficial.','Identificação do requerente, sinal e lista de produtos ou serviços.','marcas/registro',[R('pi','128'),R('marca')],'custos','INPI');
 adds(y.methodWarning,'method-scope','Proteger','check','Separe método de ensino, obra e tecnologia','Você incluiu um método de ensino.','Método educativo e programa em si não são invenções para a LPI. Separe texto e código de eventual solução técnica.','Descrição do método e, se houver, da solução técnica independente.','patentes/requisitos',[R('pi','10')],'comparar');
 adds(y.patentReview&&a('disclosure')==='no','patent-before','Proteger','check','Avalie a solução antes de divulgar','Você indicou solução técnica ainda não divulgada.','Pesquise o estado da técnica e avalie novidade, atividade inventiva e aplicação industrial. Evite divulgar detalhes antes de decidir sobre depósito.','Descrição técnica, versões, datas e fontes da busca.','patentes/requisitos',[R('pi','8'),R('pi','11')],'comparar','INPI');
 adds(y.patentReview&&a('disclosure')==='yes','patent-after','Proteger','check','Reúna as informações da divulgação','Você indicou divulgação prévia de solução técnica.','Registre data, meio, autoria e conteúdo da divulgação. Confira as condições do art. 12 e as regras dos países envolvidos; não presuma período de graça.','Cópia do que foi divulgado, quem divulgou e prova da data.','patentes/divulgacao',[R('pi','11'),R('pi','12')],'','INPI');
 adds(y.patentReview&&!['yes','no'].includes(a('disclosure')),'patent-disclosure-check','Proteger','check','Confirme se a solução já foi divulgada','Ainda não há resposta suficiente sobre divulgação.','Verifique demonstrações, publicação, uso público ou materiais enviados antes de estimar novidade ou avançar para depósito.','Datas e descrição do conteúdo que se tornou acessível.','patentes/divulgacao',[R('pi','11'),R('pi','12')]);
 adds(f('product')&&stage!=='Possível violação','design-review','Proteger','optional','Compare desenho industrial e outras proteções','Você indicou aparência ornamental de um produto.','Separe forma ornamental de função técnica e confira os requisitos de registro.','Desenhos, vistas, versão e divulgações identificadas.','marcas/desenho',[R('pi','95'),R('di_guia')],'comparar','INPI');
 adds(y.patentReview&&a('disclosure')==='no'&&track==='patent'&&record==='none'&&stage!=='Possível violação','patent-file','Registrar','optional','Pesquise como depositar o pedido de patente','Você escolheu patente e informou solução ainda não divulgada e sem pedido.','Consulte os documentos e os serviços oficiais antes de decidir. O roteiro não confirma novidade ou patenteabilidade.','Descrição, reivindicações e demais documentos indicados pelo serviço.','patentes/procedimento',[R('pi','19'),R('pat')],'custos','INPI');
 const industrial=['brand','patent','design'].includes(track);
 adds(industrial&&record==='pending','watch-file','Acompanhar','recommended','Acompanhe o pedido na RPI','Você informou pedido de propriedade industrial em andamento.','Confira e guarde publicações do processo. Identifique cada ato antes de definir sua reação ou calcular prazo.','Número do processo, publicações e comprovantes.','procedimentos/acompanhar',[R('rpi'),R('inpi')],'','INPI','A data depende do ato publicado.');
 const maintain={brand:['133','marcas/vigencia','Confira a renovação da marca e a retribuição vigente.'],patent:['84','patentes/exame-anuidades','Confira as anuidades e o marco do processo.'],design:['108','marcas/desenho','Confira os quinquênios e a prorrogação do desenho industrial.']}[track];
 if(maintain&&record==='granted')adds(true,'maintain-'+track,'Manter','check','Verifique a manutenção do título','Você informou título de propriedade industrial concedido.',maintain[2],'Certificado, modalidade, datas e comprovantes.',maintain[1],[R('pi',maintain[0]),R('custos')],'prazos','INPI','Use o marco oficial e não um prazo genérico.');
 if(stage==='Possível violação'||stage==='Registro em andamento'){
  adds(stage==='Possível violação','evidence','Defender','recommended','Preserve evidências lícitas','Você indicou possível violação.','Registre fatos, datas e fontes acessíveis licitamente. Evite acusar terceiros ou divulgar dados particulares. Busque orientação se precisar de medida judicial.','Cronologia, cópias lícitas, contratos e prova de titularidade.','procedimentos/defesa',[R('autor','102'),R('pi','209')],'violacao');
  adds(track==='brand'&&event==='opposition','brand-opposition','Defender','check','Confira se cabe oposição ao pedido','Você identificou publicação de pedido de marca de terceiro.','Verifique a publicação e a situação do pedido antes de apresentar oposição. O prazo do art. 158 é de 60 dias da publicação do pedido.','RPI com a publicação, número do pedido e provas.','marcas/nulidade',[R('pi','158'),R('marca_oposicao')],'','INPI','60 dias da publicação do pedido de marca.');
  adds(industrial&&record==='pending'&&event==='requirement','meet-requirement','Acompanhar','check','Leia e responda à exigência pertinente','Você indicou exigência no seu pedido em andamento.','Confira o despacho e o serviço correto. A exigência pede esclarecimento ou documentação; não é automaticamente decisão recorrível.','Despacho, publicação na RPI e documentos solicitados.','procedimentos/acompanhar',[R('rpi'),R('inpi')],'','INPI','Prazo varia conforme o ato e a modalidade.');
  adds(industrial&&record==='pending'&&event==='appeal','check-appeal','Defender','check','Confira se cabe recurso','Você indicou decisão desfavorável no próprio pedido.','Leia a decisão e as exceções do art. 212. Consulte o serviço da modalidade e a data da publicação antes de preparar recurso.','Decisão, publicação na RPI e razões do recurso.','procedimentos/defesa',[R('pi','212'),R(track==='brand'?'marca_recurso':track==='patent'?'pat_recurso':'di_guia')],'','INPI','A regra geral do art. 212 é de 60 dias, salvo disposição em contrário.');
  adds(track==='brand'&&record==='granted'&&event==='nullity','brand-nullity','Defender','check','Confira a via de nulidade de marca','Você indicou contestação de marca já concedida.','Verifique legitimidade, datas e fundamento. A nulidade administrativa e a ação judicial têm marcos e requisitos próprios.','Certificado, publicação e provas.','marcas/nulidade',[R('pi','168'),R('pi','169'),R('pi','174')],'','INPI ou Poder Judiciário conforme a via');
  adds(track==='patent'&&record==='granted'&&event==='nullity','patent-nullity','Defender','check','Confira a via de nulidade de patente','Você indicou contestação de patente já concedida.','Consulte os requisitos e marcos da nulidade administrativa ou judicial. Não trate como oposição à marca.','Patente, publicação e elementos técnicos.','patentes/indeferimento-nulidade',[R('pi','50'),R('pi','51'),R('pi','56')],'','INPI ou Poder Judiciário conforme a via');
  adds(event==='infringement','identify-use','Defender','check','Identifique o direito e o uso contestado','Você suspeita do uso não autorizado de um ativo.','Compare o que foi usado, o titular, o alcance da proteção e as permissões. Avalie assistência especializada antes de escolher uma medida judicial.','Identificação do ativo, versões, licenças e evidências lícitas.',track==='software'?'software/violacao':track==='brand'?'marcas/nulidade':'direitos-autorais/violacao',[track==='software'?R('soft','12'):track==='brand'?R('pi','129'):R('autor','29')],'violacao','A via depende do direito e da conduta');
  adds(event==='dataRight','data-petition','Defender','check','Confira a petição de titular','Você indicou um pedido de seus dados que não foi resolvido.','Procure o controlador e guarde a prova do pedido. Se não resolveu, confira o canal de petição de titular da ANPD.','Protocolo, datas e resposta recebida.','lgpd/peticao',[R('lgpd','18'),R('anpd_peticao')],'violacao','ANPD');
  adds(event==='dataReport','data-report','Defender','check','Confira o canal de denúncia','Você quer comunicar possível infração à LGPD.','Confira o canal de denúncia aplicável. Ele não substitui a petição do titular para direito próprio nem o aviso obrigatório de incidente do controlador, quando cabível.','Descrição factual e documentos obtidos licitamente.','lgpd/peticao',[R('anpd_peticao'),R('lgpd','48')],'violacao','ANPD');
 }
 const related={
   'code-title':['inventory'],'dependency-license':['inventory'],'copy-permission':['inventory'],
   'embed-review':['inventory'],'sensitive-basis':['map-data'],'data-security':['map-data'],
   'transfer-review':['map-data'],'brand-file':['brand-search'],'patent-file':['patent-before'],
   'brand-opposition':['evidence'],'brand-nullity':['evidence'],'patent-nullity':['evidence'],'identify-use':['evidence']
 };
 const ids=new Set(tasks.map(t=>t.id));
 for(const t of tasks)t.dependsOn=(related[t.id]||[]).filter(id=>ids.has(id));
 const unknown=questions.filter(([k])=>applies(d,k)&&a(k)==='unknown').map(([,label])=>label);
 return {tasks,alerts,unknown};
}
const smallLegacy={inventory:0,sources:1};
const byObject=new Set(['brand-file','patent-file','software-register','work-register','watch-file','maintain-brand','maintain-patent','maintain-design',
 'brand-opposition','brand-nullity','patent-nullity','check-appeal','meet-requirement','identify-use','data-petition','data-report']);
const acts=Object.freeze({
 filing:'Compare a data de depósito com o protocolo e a modalidade. Ela não é a data de concessão.',
 publication:'Identifique na RPI o tipo de ato publicado e a modalidade. Um registro de publicação no dossiê não inicia automaticamente a contagem.',
 requirement:'Confira o despacho e a resposta que o órgão exige. Esse ato não é, por si só, decisão para recurso.',
 decision:'Confirme a decisão, seu resultado e se é recorrível. Use o ato oficial antes de estudar a contagem.',
 grant:'Confira o certificado, o titular e o marco indicado. O registro da data no dossiê não comprova a concessão.',
 renewal:'Confirme a modalidade, o período atual e qual ato de renovação consta no título.',
 maintenance:'Confira a modalidade, a anuidade ou a retribuição e o documento que mostra a situação do título.',
 opposition:'Confira a publicação do pedido de marca de terceiro. Não use este fluxo para anular título concedido.',
 appeal:'Leia a decisão, identifique o procedimento e confira a regra de recurso da modalidade.',
 challenge:'Confira certificado e situação do título. A via administrativa e a judicial têm condições e marcos distintos.',
 use:'Organize versões, licenças e provas obtidas licitamente. Não registre a suspeita como infração comprovada.',
 incident:'Identifique o controlador, se dados pessoais foram afetados e se há risco ou dano relevante. Em caso aplicável, siga as orientações da ANPD; este roteiro não declara o dever de comunicação.',
 workPublication:'Confira se o documento trata de publicação ou divulgação e qual regime da obra se aplica.',
 workCreation:'Confira a versão e se existe publicação posterior. Para software, a criação é referência na ausência de publicação.',
 workDeath:'Verifique autoria, coautoria e o regime da obra antes de trabalhar com essa data.'
});
const industrialHas=new Set(['brand','patent','design']);
const procedureTypes=new Set(['filing','publication','requirement','decision','grant','renewal','maintenance','opposition','appeal','challenge']);
function procedureGuides(profile,asset){
 if(!['br','mixed'].includes(profile.area)||!['own','joint'].includes(asset.owner))return [];
 if(asset.track==='patent'&&read(profile,'tech')==='yes'){
    if(asset.record==='pending')return ['exame-patente','anuidades-patente'];
    if(asset.record==='granted')return ['anuidades-patente'];
 }
 if(asset.record==='granted'&&asset.track==='brand')return ['renovacao-marca'];
 if(asset.record==='granted'&&asset.track==='design')return ['manutencao-desenho'];
 return [];
}
function eventPlan(item,ev,baseTopic,baseRefs,review){
 if(ev.origin==='planned'||!Object.hasOwn(acts,ev.type))return null;
 let topic=baseTopic, refs=baseRefs,phase='Acompanhar',agency='',rule=acts[ev.type];
 if(ev.type==='incident'){
   if(item.track!=='data')return null;
   topic='lgpd/seguranca';refs=[R('lgpd','48'),R('anpd_rcis')];agency='ANPD';phase='Defender';
 }else if(procedureTypes.has(ev.type)){
   if(!industrialHas.has(item.track)||(ev.type==='opposition'&&item.track!=='brand'))return null;
   refs=[R('rpi'),...(ev.type==='opposition'?[R('pi','158'),R('marca_oposicao')]:ev.type==='appeal'?[R('pi','212')]:[])];
   topic=ev.type==='challenge'||ev.type==='appeal'?'procedimentos/defesa':'procedimentos/acompanhar';
   agency='INPI';
 }else if(ev.type.startsWith('work')&&!['software','work','media'].includes(item.track))return null;
 else if(ev.type==='use'){
   if(item.track==='data')return null;
   topic=item.track==='software'?'software/violacao':item.track==='work'||item.track==='media'?'direitos-autorais/violacao':'procedimentos/defesa';
   phase='Defender';
 }
 const t=task('event-review--'+item.id+'--'+ev.id,phase,'check','Confira o ato na fonte',
    'Você incluiu este evento na linha do tempo. A data e a referência foram declaradas no dossiê.',
    rule,ev.proof||'Cópia ou referência autêntica do ato com identificação e data.',topic,refs,'',agency);
 return {...t,objectId:item.id,objectLabel:item.label,eventId:ev.id,eventType:ev.type,eventDate:ev.date,eventOrigin:ev.origin,dependsOn:[review.id]};
}
function plan(d){
 const base=planCore(d);
 if(d.area==='foreign'||!d.objects?.length)return base;
 const currentObjectTypes=new Set(d.objects.map(x=>x.track));
 const replaces=base.tasks.filter(t=>d.track==='unknown'&&((t.id==='software-register'&&currentObjectTypes.has('software'))||(t.id==='work-register'&&currentObjectTypes.has('work'))));
 const tasks=base.tasks.filter(t=>!replaces.includes(t)), alerts=[...base.alerts];
 const done=new Set(tasks.map(t=>t.id));
 const activeMap=new Map();
 const coverage={
   brand:['marcas/marca',[R('pi','122'),R('pi','128')]],
   patent:['patentes/requisitos',[R('pi','8'),R('pi','10')]],
   design:['marcas/desenho',[R('pi','95')]],
   software:['software/titularidade',[R('soft','2'),R('soft','4'),R('soft','9')]],
   work:['direitos-autorais/uso',[R('autor','22'),R('autor','29')]],
   media:['direitos-autorais/catalogo',[R('autor','29'),R('autor','46')]],
   data:['lgpd/registro-operacoes',[R('lgpd','6'),R('lgpd','37')]],
 };
 for(const item of d.objects){
   if(!Object.hasOwn(coverage,item.track))continue;
   const [topic,refs]=coverage[item.track], sfx='--'+item.id, technical=item.track==='patent', name=item.label;
   const evidence=!!item.document||!!item.date;
   const restricted=item.owner==='unknown'||item.owner==='third'||item.permission==='pending';
   const contradictory=(item.event==='nullity'&&item.record!=='granted')||
      (['requirement','appeal'].includes(item.event)&&item.record!=='pending')||
      (item.event==='opposition'&&item.track!=='brand')||
      (['dataRight','dataReport'].includes(item.event)&&item.track!=='data')||
      (item.event==='infringement'&&!['brand','software','work','media'].includes(item.track))||
      (item.track==='brand'&&read(d,'name')==='no')||(item.track==='software'&&read(d,'code')==='no'&&item.owner==='own');
   const review=task('object-confirm'+sfx,'Preparar','check','Confira o ativo e seus documentos',
      'Este ativo tem registro próprio no dossiê. Titularidade, permissões e estágio são informações declaradas para estudo.',
      item.track==='media'?'Diferencie link, incorporação e cópia. Verifique a licença do arquivo ou a exceção aplicável antes de usar.'
       :item.track==='data'?'Descreva finalidade, dados e destinatários separadamente. Não guarde dados pessoais no dossiê.'
       :'Compare titularidade, autorização e ato oficial. Uma data anotada sem o ato que a comprova não basta para aplicar um prazo.',
      evidence?'Confira a anotação do ato e o documento original.':'Documento de titularidade, termo ou versão, e ato publicado quando houver.',topic,refs,item.track==='media'?'acervo':item.track==='data'?'mapa-dados':'');
   review.objectId=item.id;review.objectLabel=name;review.dependsOn=['inventory'];tasks.push(review);done.add(review.id);
   for(const event of item.events??[]){
     const t=eventPlan(item,event,topic,refs,review);
     if(t){tasks.push(t);done.add(t.id);}
   }
   if(contradictory){
      alerts.push(name+': o ato, o estágio ou as respostas do projeto não combinam. Confirme os dados antes de escolher um procedimento.');
      continue;
   }
   if(technical&&read(d,'tech')!=='yes'){
      alerts.push(name+': uma solução técnica não foi confirmada. A mera escolha de patente não indica depósito nem patenteabilidade.');
      continue;
   }
   const stage=item.event==='infringement'?'Possível violação':item.event!=='unknown'?'Registro em andamento':d.stage;
   // A type label alone does not make third-party rights the visitor's own.
   const answers={...d.answers};
   if(!restricted&&item.track==='brand'&&read(d,'name')!=='no')answers.name='yes';
   if(!restricted&&item.track==='software'&&read(d,'code')!=='no')answers.code='yes';
   if(!restricted&&item.track==='work')answers.works='yes';
   const candidates=planCore({...d,answers,stage,track:item.track,record:item.record,event:item.event}).tasks;
   const duplicateLegacy=d.track===item.track&&d.record===item.record&&d.event===item.event;
   for(const t of candidates){
      if(!byObject.has(t.id)||(!item.event.includes('data')&&t.id.startsWith('data-')))continue;
      if(restricted&&['brand-file','patent-file','software-register','work-register'].includes(t.id))continue;
      if(item.record==='granted'&&['software-register','work-register'].includes(t.id))continue;
      if(t.id==='software-register'&&item.track!=='software')continue;
      if(duplicateLegacy&&done.has(t.id))continue;
      const key=t.id+sfx;
      if(done.has(key))continue;
      done.add(key);
      activeMap.set(key,t.id);
      tasks.push({...t,id:key,objectId:item.id,objectLabel:name,dependsOn:[review.id,...t.dependsOn.filter(x=>done.has(x))]});
   }
 }
 return {...base,tasks,alerts,aliases:Object.fromEntries(replaces.flatMap(t=>{
   const ids=[...activeMap].filter(([,x])=>x===t.id);
   return ids.length===1?[[t.id,ids[0][0]]]:[];
 }))};
}
function transition(previous,d){
 const {tasks,aliases={}}=plan(d), current=new Set(tasks.map(t=>t.id)), historical=previous?.completed||[];
 const old=previous?.taskProgress||Object.entries(smallLegacy).flatMap(([k,n])=>historical.includes(n)?[k]:[]);
 const previousIDs=previous?plan(previous).tasks.map(t=>t.id):[];
 const obsoleteTasks=[...new Set([...(previous?.obsoleteTasks||[]),...previousIDs.filter(k=>!current.has(k)&&!aliases[k])])].filter(k=>!current.has(k)).slice(-240);
 const obsoleteCompleted=[...new Set([...(previous?.obsoleteCompleted||[]),...old.filter(k=>!current.has(k)&&!aliases[k])])].filter(k=>obsoleteTasks.includes(k));
 return {...d,...(previous?.simulations?{simulations:previous.simulations}:{}),rulesVersion:VERSION,completed:[...historical],
   taskProgress:[...new Set(old.map(k=>aliases[k]||k).filter(k=>current.has(k)))],obsoleteTasks,obsoleteCompleted};
}
g.CaseRules=Object.freeze({VERSION,core,groups,questions,tracks,events,areas,records,fields,phases,priorities,read,applies,evaluate,plan,transition,smallLegacy,title,procedureGuides});
})(globalThis);
