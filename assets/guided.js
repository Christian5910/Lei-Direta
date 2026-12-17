(function(g){'use strict';
 const catalog=g.GUIDED_UNITS, K=g.KNOWLEDGE;
 const sections=new Map(K.pages.flatMap(p=>p.sections.map(s=>[p.id+'/'+s.id,s])));
 const byKey=new Map(catalog.units.map(u=>[u.object+'/'+u.action,u]));
 function resolve(request){
  if(!request||request.intent!=='educational')return {state:request?.intent==='factual'?'unavailable':request?.intent==='individual'?'individual':'unsupported',records:[],evidence:[]};
  const u=byKey.get(request.object+'/'+request.action);
  if(!u||!Array.isArray(request.conditions)||request.conditions.length)return {state:'unsupported',records:[],evidence:[],reason:'Par ou condições não cobertos por este recorte. Consulte os temas.'};
  const s=sections.get(u.section), p=s?.detail?.split('\n\n');
  if(!p||u.passages.some(x=>!p[x.index]))return {state:'unsupported',records:[],evidence:[]};
  return {state:'educational-reading',unit:u,records:[],sections:[u.section],evidence:u.passages.map(x=>({text:p[x.index],section:u.section})),refs:u.refs.map(r=>({...r,title:K.sources[r.source].title||K.sources[r.source].label||r.source,url:K.sources[r.source].url}))};
 }
 g.LeiGuided=Object.freeze({resolve,units:()=>catalog.units.map(u=>({id:u.id,object:u.object,action:u.action,title:u.title,section:u.section}))});
 if(typeof document==='undefined')return;
 const root=document.getElementById('guided-study');if(!root)return;
 const obj=root.querySelector('#guided-object'),act=root.querySelector('#guided-action'),result=root.querySelector('#guided-result'),form=root.querySelector('form');
 const names={marca:'Marcas',software:'Software',autoral:'Direitos autorais',patente:'Patentes',lgpd:'LGPD'};
 function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
 function opt(select,value,label){const e=el('option',label);e.value=value;select.append(e);}
 for(const o of Object.keys(names))opt(obj,o,names[o]);
 function update(){act.replaceChildren();for(const u of catalog.units.filter(u=>u.object===obj.value))opt(act,u.action,u.title);result.replaceChildren();}
 // Only public catalog keys are stored in history; never the free-text query.
 function remember(shown=false){try{history.replaceState({...history.state,leiGuided:{object:obj.value,action:act.value,shown,open:root.open}},'');}catch{}}
 obj.addEventListener('change',()=>{update();remember();});act.addEventListener('change',()=>{result.replaceChildren();remember();});update();
 const requested=new URLSearchParams(location.search).get('guided');
 const selected=catalog.units.find(u=>u.id===requested);
 const saved=selected?{object:selected.object,action:selected.action,open:true,shown:true}:history.state?.leiGuided;
 if(saved&&byKey.has(saved.object+'/'+saved.action)){obj.value=saved.object;update();act.value=saved.action;if(saved.open)root.open=true;}
 root.addEventListener('toggle',()=>remember(result.hasChildNodes()));
 form.addEventListener('submit',e=>{e.preventDefault();result.replaceChildren();const r=resolve({object:obj.value,action:act.value,intent:'educational',conditions:[]});
 if(r.state!=='educational-reading'){result.append(el('p','Não há leitura fundamentada para esta seleção.'));remember();return;}
 result.append(el('h3',r.unit.title),el('p','Leitura educacional experimental. Revisão jurídica profissional pendente.'));
 if(r.unit.sourceStatus.some(s=>['diferenca_textual_pendente','ausente_na_extracao_do_espelho','ausente_na_copia_local'].includes(s.comparison)))result.append(el('p','Atenção: há divergência textual ou lacuna de extração pendente nas referências. Confira a fonte oficial antes de aplicar a leitura.'));
 for(const p of r.evidence)result.append(el('p',p.text));
 for(const [label,value] of [['O que verificar',r.unit.conditions],['Condições e exceções',r.unit.exceptions],['Limite',r.unit.limitations]]){result.append(el('h4',label),el('p',value));}
 const list=el('ul','');for(const ref of r.refs){const li=el('li',''),a=el('a',ref.title+(ref.article?' · art. '+ref.article:''));a.href=ref.url;a.rel='noopener noreferrer';li.append(a);list.append(li);}result.append(el('h4','Fontes oficiais (dispositivos indicados)'),list);
 for(const [url,label] of [['../temas/'+r.unit.section+'/index.html','Ler seção completa'],['../ferramentas/'+r.unit.tool+'/index.html','Abrir ferramenta relacionada']]){const p=el('p',''),a=el('a',label);a.href=url;p.append(a);result.append(p);}
 remember(true);
 });
 if(saved?.shown&&byKey.has(saved.object+'/'+saved.action))form.requestSubmit();
})(typeof window==='undefined'?globalThis:window);
