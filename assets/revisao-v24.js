/* Educational, local checks; no portal calls, deadline guarantees or case predictions. */
(function(g){
'use strict';
const VERSION='LD-REVISAO-2026-12-12.2';
const URLS=Object.freeze({
 manual:'https://manualdemarcas.inpi.gov.br/projects/manual/wiki/01_Disposi%C3%A7%C3%B5es_Gerais',
 lpi:'https://www.gov.br/mdic/pt-br/acesso-a-informacao/institucional/atos-normativos/leis/lei-no-9-279-de-14-de-maio-de-1996',
 oposicao:'https://www.gov.br/pt-br/servicos/apresentar-oposicao-a-pedido-de-registro-de-marca',
 exameMarca:'https://manualdemarcas.inpi.gov.br/projects/manual/wiki/05_Exame_Substantivo',
 recursoMarca:'https://manualdemarcas.inpi.gov.br/projects/manual/wiki/07_Recursos_e_processos_administrativos_de_nulidade',
 renovarMarca:'https://manualdemarcas.inpi.gov.br/projects/manual/wiki/06_Concess%C3%A3o_manuten%C3%A7%C3%A3o_e_extin%C3%A7%C3%A3o_do_registro',
 examePatente:'https://www.gov.br/inpi/pt-br/servicos/patentes/tutorial-de-deposito/faca-o-requerimento-de-exame',
 guiaPatente:'https://www.gov.br/inpi/pt-br/servicos/patentes/guia-basico',
 anuidadePatente:'https://www.gov.br/inpi/pt-br/servicos/patentes/anuidades/perguntas-frequentes',
 portariaAnuidades:'https://www.gov.br/inpi/pt-br/central-de-conteudo/legislacao/arquivos/documentos/portaria-52-2023.pdf',
 guiaDesenho:'https://www.gov.br/inpi/pt-br/servicos/desenhos-industriais/guia-basico/guia-basico/',
 rpi:'https://revistas.inpi.gov.br/rpi/',
 devolucao:'https://www.gov.br/inpi/pt-br/servicos/devolucao-de-prazo/procedimentos-para-devolucao-de-prazo',
 anpd:'https://bibliotecadigital.mj.gov.br/bitstream/1/9179/2/RES_ANPD_2023_4.html',
 anpdNormas:'https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/',
 consulta:'https://brasilparticipativo.presidencia.gov.br/processes/regulamento-de-dosimetria/f/5854/',
 decisao:'https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-aplica-a-primeira-multa-por-descumprimento-a-lgpd',
 cp:'https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-2848-7-dezembro-1940-412868-normaatualizada-pe.html'
});
const EVENTS=Object.freeze({
 opposition:{title:'Oposição a pedido de marca',legal:'LPI, art. 158, caput',start:'Publicação do pedido (não é o depósito)',days:60,doc:URLS.oposicao},
 response:{title:'Manifestação do depositante à oposição',legal:'LPI, art. 158, § 1º',start:'Notificação/publicação da oposição na RPI (não é a publicação do pedido)',days:60,doc:URLS.exameMarca},
 refusal:{title:'Recurso contra indeferimento de pedido de marca',legal:'LPI, art. 212 e ressalvas',start:'Publicação da decisão recorrível na RPI (não é exigência nem oposição)',days:60,doc:URLS.recursoMarca}
});
const GUIDE=Object.freeze({
 'exame-patente':Object.freeze({
  title:'Pedido de exame de patente',legal:'LPI, art. 33',
  rule:'No caso comum, o exame pode ser requerido pelo depositante ou por outro interessado em até 36 meses contados do depósito. Sem requerimento, a lei prevê arquivamento. A análise de eventual desarquivamento depende da publicação e das condições do parágrafo único.',
  check:'Tenha o recibo de depósito, identifique patente de invenção ou modelo de utilidade e confira se o exame já foi requerido na situação atual. O INPI indica os códigos 203 e 204, respectivamente; leia a tabela oficial (para invenção, o número de reivindicações pode alterar a retribuição).',
  limit:'Não calcula o último dia nem transfere a regra comum a pedido dividido ou de fase nacional do PCT. Consulte o INPI sobre esses casos e confirme o expediente e os atos aplicáveis.',
  links:[['Requerimento de exame no INPI','examePatente'],['Guia e modalidades','guiaPatente']]
 }),
 'anuidades-patente':Object.freeze({
  title:'Anuidades de pedido ou patente',legal:'LPI, arts. 84 a 87; Portaria INPI/PR nº 52/2023',
  rule:'A regra geral começa no terceiro ano do depósito (depois de dois anos completos), mesmo sem aviso. Cada período anual tem três meses ordinários; os seis seguintes são extraordinários e têm retribuição adicional. A concessão não reinicia a contagem.',
  check:'Confira a data do depósito, o período anual, a modalidade, os pagamentos anteriores e o estado do processo. O código depende também de ser pedido em tramitação ou título concedido. A antecipação de uma anuidade só pode ser aproveitada nas condições da portaria; não escolha uma faixa só pela data de hoje.',
  limit:'Não calcula datas de pagamento, não infere débitos e não decide restauração. Pedido dividido, PCT, mudança de fase, antecipação ou falta de pagamento exigem conferência específica.',
  links:[['Perguntas frequentes e exemplos de anuidade','anuidadePatente'],['Portaria sobre anuidades','portariaAnuidades']]
 }),
 'renovacao-marca':Object.freeze({
  title:'Prorrogação de registro de marca',legal:'LPI, art. 133, caput e §§ 1º e 2º',
  rule:'O registro dura dez anos a partir da concessão e pode ser prorrogado por períodos iguais. O pedido de prorrogação cabe no último ano da vigência. Se não for feito ali, a lei admite os seis meses subsequentes ao fim da vigência, com retribuição adicional.',
  check:'Confira a data final do período atual, as renovações anteriores, o titular e as classes abrangidas. Na mesma classe, compare 374 (ordinário) e 375 (extraordinário) como alternativas, não como duas obrigações. Marca coletiva ou de certificação exige verificar as condições do Manual de Marcas.',
  limit:'A data de depósito não substitui a concessão ou o período renovado. Esta orientação não estabelece vencimento, perda ou renovação do título e não confirma pagamento.',
  links:[['Manual de Marcas: prorrogação','renovarMarca']]
 }),
 'manutencao-desenho':Object.freeze({
  title:'Manutenção ou exame de mérito do desenho industrial',legal:'LPI, arts. 108, 111 e 120',
  rule:'Desenho industrial tem regras próprias para vigência, segundo quinquênio e prorrogação. Não use a anuidade de patente. O titular pode pedir exame de mérito durante a vigência para avaliar novidade e originalidade.',
  check:'Confira a data do depósito, a concessão publicada e qual quinquênio ou período está em curso. Diferencie pagar a retribuição de manutenção, prorrogar o registro e pedir exame de mérito.',
  limit:'Não calcula vencimento ou validade da inclusão em tabela. Use o processo e o Manual do INPI para a modalidade e o ato aplicável.',
  links:[['Guia oficial de desenho industrial','guiaDesenho']]
 })
});
const DAY=86400000;
function read(s){
 const m=/^(19\d\d|20\d\d|21\d\d)-(\d\d)-(\d\d)$/.exec(s||'');
 if(!m)return null;
 const n=Date.UTC(+m[1],+m[2]-1,+m[3]),d=new Date(n);
 return d.toISOString().slice(0,10)===s?n:null;
}
function procedural(kind,pub,first,confirm){
 if(!Object.hasOwn(EVENTS,kind))return null;
 const rule=EVENTS[kind],p=read(pub),i=read(first);
 if(p===null||i===null||!confirm)return {status:'incomplete',rule,version:VERSION};
 const weekday=new Date(i).getUTCDay();
 if(i<=p||i-p>31*DAY||weekday===0||weekday===6)return {status:'invalid',rule,version:VERSION};
 const moment=new Date(i+(rule.days-1)*DAY);
 return {status:'reference',rule,version:VERSION,date:moment.toISOString().slice(0,10),weekend:[0,6].includes(moment.getUTCDay())};
}
function cents(raw){
 if(!/^\d{1,10}(?:[.,]\d{1,2})?$/.test((raw||'').trim()))return null;
 const [integer,decimal=''] = raw.trim().split(/[.,]/);
 return BigInt(integer)*100n+BigInt(decimal.padEnd(2,'0'));
}
function perDay(value,minimum){
 const v=cents(value),w=cents(minimum);
 if(v===null||w===null||w<=0n||v<=0n)return {status:'incomplete'};
 // Compare against the exact rational lower bound before displaying its cent range.
 const status=v*30n<w?'below':v>w*5n?'above':'within';
 return {status,lo:(w+29n)/30n,hi:w*5n,version:VERSION};
}
const ANPD_INPUTS=Object.freeze([
 ['Base econômica e regime aplicável','Faturamento e tributos, exercício e ramo (ou base alternativa fundamentada).'],
 ['Classificação e grau do dano','Elementos do caso para gravidade e dano, abrangência e efeitos para titulares.'],
 ['Circunstâncias e limites','Registros para reincidência, cooperação, medidas corretivas e pisos/tetos aplicáveis.'],
 ['Decisão e situação do processo','Ato da ANPD, hipóteses realmente aplicadas e fase. Não presumir redução por renúncia ou pagamento.']
]);
g.RightsReviewV24=Object.freeze({VERSION,EVENTS,GUIDE,procedural,perDay,cents,ANPD_INPUTS});
if(!g.document)return;
const kind=document.body.dataset.item;
if(!['prazos','multas'].includes(kind))return;
const panel=document.createElement('section');panel.className='panel review-v24';panel.setAttribute('aria-labelledby','rev24-heading');
const top=document.querySelector('#tool-content');
if(!top)return;
const el=(tag,content)=>{const d=document.createElement(tag);if(content)d.textContent=content;return d;};
const link=(url,title)=>{const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const title=el('h2',kind==='prazos'?'Conferir contagem de atos de marca':'Conferir insumos e limites do cálculo');title.id='rev24-heading';panel.append(title);
const form=(root,label,id,type='text')=>{
 const block=el('div'), l=el('label',label), i=el(type==='select'?'select':'input');
 if(type!=='select')i.type=type;
 i.id=id;l.htmlFor=id;block.append(l,i);root.append(block);return i;
};
const alert=()=>{const p=el('p');p.setAttribute('role','status');return p;};
const button=s=>{const b=el('button',s);b.type='button';return b;};
const time=s=>s.split('-').reverse().join('/');
if(kind==='prazos'){
 panel.append(el('p','A conta de vigência acima não serve para protocolar um ato. Aqui você pode conferir o 60º dia da contagem comum em três situações de marca, a partir de datas que verificou. A ferramenta não confirma o vencimento oficial.'));
 const sel=form(panel,'Ato a conferir','rev24-event','select');
 for(const [id,r] of Object.entries(EVENTS)){const o=el('option',r.title);o.value=id;sel.append(o);}
 const req=el('p'); req.id='rev24-milestone';sel.setAttribute('aria-describedby',req.id);panel.append(req);
 const fields=el('div');fields.className='fieldgrid';panel.append(fields);
 const pub=form(fields,'Publicação ou notificação na RPI','rev24-publication','date');
 const first=form(fields,'Primeiro dia útil posterior, conferido por você','rev24-first','date');
 const confirm=form(panel,'Conferi o marco, o primeiro dia útil e se houve suspensão ou devolução','rev24-confirm','checkbox');
 const b=button('Conferir contagem de referência'), out=alert();out.id='rev24-procedure-out';panel.append(b,out);
 const refs=el('p');refs.append(link(URLS.manual,'Manual de Marcas, item 1.6'),' · ',link(URLS.lpi,'Lei de Propriedade Industrial, arts. 221 a 224'),' · ',link(URLS.rpi,'Revista da Propriedade Industrial'),' · ',link(URLS.devolucao,'Devolução de prazo no INPI'));panel.append(refs);
 const change=()=>{req.textContent=EVENTS[sel.value].start+'. '+EVENTS[sel.value].legal+'.';out.textContent='';};
 sel.addEventListener('change',()=>{confirm.checked=false;change();});change();
 for(const input of [pub,first])input.addEventListener('input',()=>{confirm.checked=false;out.textContent='';});
 b.addEventListener('click',()=>{
  const r=procedural(sel.value,pub.value,first.value,confirm.checked);
  out.replaceChildren();
  if(r.status==='incomplete'){out.textContent='Sem data de referência: confirme ambas as datas e as condições no INPI.';return;}
  if(r.status==='invalid'){out.textContent='O exercício aceita o primeiro dia útil informado até 31 dias após o marco, de segunda a sexta. Esse é um limite da ferramenta, não da lei. Confira as datas e o expediente no INPI.';return;}
  out.append('60º dia corrido: '+time(r.date)+'. ',r.weekend?'Cai no fim de semana: confirme o vencimento com o INPI. ':'Confira feriados, expediente e atos do INPI. ','Não é data final para protocolar. ',link(r.rule.doc,'Conferir ato e orientação oficial'));
 });
 const guides=el('section');guides.id='orientacoes-inpi';
 const guideHeading=el('h3','O que conferir antes de pedir exame, manter ou prorrogar');guides.append(guideHeading,
  el('p','Estes casos mostram o marco e os documentos relevantes. Não calculam vencimento ou guardam uma data no dossiê.'));
 const jump=new URLSearchParams(location.hash.slice(1)).get('orientacao');
 let focus=null;
 for(const [id,guidance] of Object.entries(GUIDE)){
   const item=el('details');item.id='orientacao-'+id;
   const summary=el('summary',guidance.title);
   item.append(summary,el('p',guidance.legal+'. '+guidance.rule),el('p','Antes de agir: '+guidance.check),el('p','Limite: '+guidance.limit));
   const sources=el('p');
   for(const [label,url] of guidance.links)sources.append(link(URLS[url],label),' · ');
   sources.append(link(URLS.lpi,'Lei de Propriedade Industrial'));
   item.append(sources);guides.append(item);
   if(jump===id){item.open=true;focus=summary;}
 }
 panel.append(guides);
 if(focus)requestAnimationFrame(()=>focus.focus());
}else{
 const d=el('details'),sum=el('summary','Como a ANPD chega a uma sanção administrativa');d.append(sum,
 el('p','A conta de 2% é um limite, não o valor-base nem a sanção aplicada. A Resolução 4/2023 distingue gravidade, grau do dano, base econômica, circunstâncias e limites. A proposta de revisão apresentada em consulta pública não é tratada aqui como norma nova.'));
 const missing=alert();missing.id='rev24-missing';
 const flags=ANPD_INPUTS.map(([name,help],i)=>{
  const l=el('label'),c=el('input');c.type='checkbox';c.id='rev24-anpd-'+i;
  l.append(c,' '+name+'. '+help);d.append(l,el('br'));return c;
 });
 const list=()=>{
  const absent=ANPD_INPUTS.filter((a,i)=>!flags[i].checked).map(x=>x[0]);
  missing.textContent=absent.length?'Ainda precisa conferir: '+absent.join('; ')+'.':'Lista pessoal completa. O resultado oficial continua dependendo do processo; não calculamos a dosimetria.';
 };
 for(const f of flags)f.addEventListener('change',list);
 const example=el('p','No caso público Telekall, a ANPD adotou, nas circunstâncias daquele processo, R$ 360 mil como base presumida de faturamento. Dois por cento são R$ 7.200 por infração; houve duas multas e uma advertência. Isso não autoriza presumir R$ 360 mil para toda microempresa.');
 d.append(missing,example);list();
 const refs=el('p');refs.append(link(URLS.anpd,'Resolução e apêndices'),' · ',link(URLS.anpdNormas,'Relação de normas da ANPD'),' · ',link(URLS.decisao,'Caso publicado pela ANPD'),' · ',link(URLS.consulta,'Consulta pública, não norma'));d.append(refs);panel.append(d);
 const separate=el('details');separate.append(el('summary','Comparar valor unitário de dia-multa com o limite geral'),el('p','Informe o salário mínimo mensal vigente ao tempo do fato, que você verificou na fonte oficial. A comparação é só com a faixa geral do art. 49, § 1º. Não decide a pena, o número de dias, eventual aumento do art. 60 ou a atualização monetária.'));
 const f1=form(separate,'Salário mínimo mensal de referência (R$)','rev24-salary'), f2=form(separate,'Valor unitário de um dia-multa (R$)','rev24-per-day');
 for(const f of [f1,f2]){f.inputMode='decimal';f.maxLength=14;f.placeholder='Ex.: 1500,00';}
 const b=button('Comparar faixa geral'),o=alert();o.id='rev24-days-out';separate.append(b,o,link(URLS.cp,'Código Penal, arts. 49 e 60'));panel.append(separate);
 const fmt=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(c)/100);
 for(const x of [f1,f2])x.addEventListener('input',()=>{o.textContent='';});
 b.addEventListener('click',()=>{const r=perDay(f2.value,f1.value);
  if(r.status==='incomplete'){o.textContent='Informe os dois valores positivos, sem ponto de milhar.';return;}
  const note={below:'Abaixo da faixa geral.',above:'Acima da faixa geral.',within:'Dentro da faixa geral, sem afirmar que o valor foi fixado corretamente.'};
  o.textContent=note[r.status]+' Faixa geral em centavos: '+fmt(r.lo)+' a '+fmt(r.hi)+'.';
 });
}
const stamp=el('small','Regra de conferência: '+VERSION+' · consulta em 12/12/2026.');panel.append(stamp);
top.after(panel);
})(globalThis);
