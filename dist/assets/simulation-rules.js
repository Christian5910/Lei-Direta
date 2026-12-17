/* Local, versioned educational arithmetic. This registry does not infer legal facts. */
(function(g){
'use strict';
const VERSION='LD-SIM-2026-12-12.1';
const CANONICAL_DATE='2026-12-12';
const R=(source,article='')=>Object.freeze({source,article});
const define=(title,formula,caution,authority,refs,requirements=[])=>Object.freeze({title,formula,caution,authority,refs:Object.freeze(refs),requirements:Object.freeze(requirements),version:VERSION,checked:CANONICAL_DATE});
const fineRules=Object.freeze({
 lgpd:define('Limite da multa simples da LGPD','Menor entre 2% da base e R$ 50 milhões por infração. Arredondamento didático ao centavo mais próximo, meio para cima.','A base aceita é o faturamento no Brasil do último exercício, sem tributos, da pessoa jurídica de direito privado, do grupo ou do conglomerado. O teto não estima a multa aplicada e não executa a dosimetria da ANPD. Zero ou base desconhecida exigem outra análise.','ANPD',[R('lgpd','52'),R('dosi')],['Faturamento em reais']),
 copyright:define('Valor de 3.000 exemplares','3.000 × valor unitário informado. Cálculo exato em centavos.','Hipótese didática do art. 103, parágrafo único, para edição fraudulenta de quantidade desconhecida. O cálculo não inclui exemplares apreendidos nem estabelece indenização aplicável ao caso.','Poder Judiciário',[R('autor','103')],['Valor do exemplar em reais']),
 software:define('Faixa de pena para software','Consulta à faixa abstrata do art. 12. Nenhum cálculo de pena.','O enquadramento depende dos fatos. A faixa não é sentença.','Poder Judiciário',[R('soft','12')],['Caput ou § 1º']),
 penal:define('Faixa de pena autoral','Consulta ao caput do art. 184. Nenhum cálculo de pena.','As hipóteses dos parágrafos são diferentes. A faixa não é sentença.','Poder Judiciário',[R('cp','184')]),
 days:define('Produto de dias-multa','Quantidade de dias × valor unitário de um dia. Cálculo exato em centavos.','Regra geral de 10 a 360 dias; o produto não controla os limites legais do valor unitário, ajustes, correção ou regras especiais. Não é sanção administrativa nem pena determinada.','Poder Judiciário',[R('cp','49'),R('cp','60')],['Dias-multa (10 a 360)','Valor unitário em reais']),
 lucros:define('Critérios de lucros cessantes','Comparação de critérios legais depende das provas. Nenhuma soma automática.','Não há estimativa de reparação civil sem apurar valores, provas e a hipótese jurídica.','Poder Judiciário',[R('pi','210')])
});
const dateRules=Object.freeze({
 pat:[20,'pi','40','Data do depósito','Patente de invenção'],
 mu:[15,'pi','40','Data do depósito','Patente de modelo de utilidade'],
 marca:[10,'pi','133','Data da concessão','Marca'],
 design:[10,'pi','108','Data do depósito','Desenho industrial'],
 soft:[50,'soft','2','Data da publicação ou, na ausência, criação','Programa de computador',true],
 autor:[70,'autor','41','Data de falecimento do autor','Direitos patrimoniais do autor',true],
 foto:[70,'autor','44','Data da divulgação','Direitos patrimoniais de obra fotográfica ou audiovisual',true]
});
const daysInMonth=(y,m)=>[31,y%4===0&&(y%100!==0||y%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
function readDate(value,max=9999){
 const parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!parts)return null;
 const [y,m,d]=parts.slice(1).map(Number);
 return y>=1&&y<=max&&m>=1&&m<=12&&d>=1&&d<=daysInMonth(y,m)?[y,m,d]:null;
}
function date(type,input){
 if(!Object.hasOwn(dateRules,type))return null;
 const [years,source,article,label,title,jan]=dateRules[type],maxYear=9999-years-Number(!!jan);
 const fields=define(title,jan?`Somar ${years} anos a 1º de janeiro do ano seguinte ao marco informado.`:`Somar ${years} anos civis ao marco indicado, se a data existir no ano final.`,'Referência para duração da proteção. Não calcula prazo processual, de recurso, renovação, anuidades ou pagamento. A data não confirma vigência, prorrogação ou extinção do direito.',source==='pi'?'INPI':'Fonte legal brasileira',[R(source,article)],[label]);
 const from=readDate(input,maxYear);
 if(!from)return {maxYear,status:'invalid',fields,label};
 const [y,m,d]=from,endYear=y+years+Number(!!jan);
 if(!jan&&d>daysInMonth(endYear,m))return {maxYear,status:'leap',fields,label};
 return {maxYear,status:'ok',fields,label,value:[endYear,jan?1:m,jan?1:d]};
}
function fine(type,cents,days,soft){
 if(!Object.hasOwn(fineRules,type))return null;
 const fields=fineRules[type],max=100000000000000n;
 if(['lgpd','copyright','days'].includes(type)&&(typeof cents!=='bigint'||cents<0n||cents>max))return null;
 switch(type){
  case 'lgpd':{
   if(cents===0n)return {fields,status:'unknown',text:'Outra base de cálculo é necessária.'};
   const pct=cents*2n,cap=5000000000n;
   return {fields,status:'ok',value:pct>=cap*100n?cap:(pct+50n)/100n,approx:pct<cap*100n&&pct%100n!==0n};
  }
  case 'copyright': return {fields,status:'ok',value:cents*3000n};
  case 'days': return Number.isInteger(days)&&days>=10&&days<=360&&cents>0n?{fields,status:'ok',value:BigInt(days)*cents}:null;
  case 'software': return ['basic','trade'].includes(soft)?{fields,status:'ok',text:soft==='basic'?'6 meses a 2 anos, detenção ou multa':'1 a 4 anos, reclusão e multa'}:null;
  case 'penal': return {fields,status:'ok',text:'3 meses a 1 ano, detenção ou multa'};
  case 'lucros': return {fields,status:'unknown',text:'Critérios legais, sem estimativa numérica.'};
 }
}
const costRule=Object.freeze({...define('Orçamento de retribuições','Soma dos valores de cada linha em centavos, sem prever encargos ou descontos.','O valor da tabela é uma referência na data da consulta. A coluna manual não é confirmação oficial. Não determina elegibilidade a desconto nem saldo a pagar.','INPI / órgão consultado',[R('custos')],['Linhas da tabela ou valores anotados']),version:'LD-CUSTOS-2026-12-12.2'});
const exclusiveCodes=Object.freeze([
 Object.freeze({a:'389',b:'394',label:'Pedido de marca: especificação pré-aprovada e livre preenchimento não se somam para a mesma classe.'}),
 Object.freeze({a:'374',b:'375',label:'Prorrogação de marca: período ordinário e extraordinário não se somam para a mesma classe e o mesmo período.'})
]);
function costConflicts(rows){
 const codes=new Set(rows.filter(r=>r.kind==='official').map(r=>String(r.code)));
 return exclusiveCodes.filter(x=>codes.has(x.a)&&codes.has(x.b));
}
const sum=rows=>rows.reduce((a,r)=>a+BigInt(r.cents),0n);
g.RightsSimulationRules=Object.freeze({VERSION,CANONICAL_DATE,fineRules,dateRules,readDate,date,fine,costRule,costConflicts,sum});
})(globalThis);
