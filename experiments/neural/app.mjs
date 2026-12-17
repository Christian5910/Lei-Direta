const $ = id=>document.getElementById(id);
const [on,off,status,input,go,out]=['on','off','status','query','search','results'].map($);
let worker, index, step=0, latest, resources;
const memory = x=> (x/(1024**2)).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MiB';
const lock={revision:'614241f622f53c4eeff9890bdc4f31cfecc418b3',runtimeVersion:'3.8.1'};
const dimension=384;

function reset(message) {
  worker?.terminate(); worker=null;
  index=undefined;
  ++step;
  latest=null;out.replaceChildren();input.value='';
  input.disabled=go.disabled=off.disabled=true;on.disabled=!resources;
  status.textContent=message;
}

function ready(s){
  return s && s.revision===lock.revision && s.runtimeVersion===lock.runtimeVersion;
}
function check(v){return v.length === dimension && v.every(Number.isFinite);}
function show(query){
  const score=w=>query.reduce((t,x,i)=>t+x*w[i],0);
  const seen=new Set(); const chosen=[];
  for(const r of index.records.map(x=>({...x,score:score(x.vector)})).sort((a,b)=>b.score-a.score)){
    if (seen.has(r.parent||r.id)) continue;
    seen.add(r.parent||r.id); chosen.push(r);
    if (chosen.length===5) break;
  }
  out.replaceChildren(...chosen.map(r=>{
    const row=document.createElement('li'), h=document.createElement('h2');
    h.textContent=r.title; row.append(h,document.createTextNode(r.id));
    return row;
  }));
  status.textContent='Comparação neural concluída; sem limiar jurídico de relevância.';
}
try{
  const manifest=await fetch('/manifest.json',{cache:'no-store'}).then(r=>r.ok?r.json():null);
  if(!ready(manifest))throw Error('Metadados ausentes ou incompatíveis.');
  resources=manifest;
  $('size').textContent='Ativar carrega aproximadamente '+memory(manifest.assetBytes)+' de arquivos locais. Nada será persistido em Cache Storage.';
  on.disabled=false;
}catch(e){status.textContent='Ativação indisponível. Verifique se os arquivos opcionais foram preparados.';}
on.onclick=async()=>{
  const generation=++step;
  const id=String(generation);
  on.disabled=input.disabled=go.disabled=true;off.disabled=false;
  status.textContent='Conferindo índice experimental…';
  try{
    const file=await fetch('/embeddings.json',{cache:'no-store'}).then(r=>r.ok?r.json():null);
    if(generation!==step)return;
    if(!ready(file)||file.dimensions!==dimension||!file.records.length||file.records.length>3000||
       !file.records.every(r=>check(r.vector)))throw Error('O índice offline ainda não foi preparado ou é incompatível.');
    index=file;
    worker=new Worker('/worker.mjs',{type:'module'});
    worker.addEventListener('error',()=>generation===step&&reset('O runtime WASM não iniciou. A busca da Lei Direta continua disponível.'));
    let display=-1;
    worker.addEventListener('message',({data:m})=>{
      if(generation!==step)return;
      if(m.type==='ready'&&m.id===id) {
        status.textContent='Modelo disponível apenas nesta sessão.';
        input.disabled=go.disabled=false;
      } else if(m.type==='progress'&&m.status==='progress'&&m.file?.endsWith('.onnx')&&m.total>0){
        const p=Math.min(100,Math.floor(m.loaded*20/m.total)*5);
        if(p!==display){status.textContent='Carregando pesos locais: '+p+'%.';display=p;}
      } else if(m.type==='vectors'&&m.id===latest&&check(m.vectors[0])){
        show(m.vectors[0]); go.disabled=false;
      } else if(m.type==='error'){
        reset('O experimento não concluiu: '+m.reason);
      }
    });
    status.textContent='Carregando o modelo a partir do servidor local…';
    worker.postMessage({id,op:'init'});
  }catch(e){
    if(generation===step)reset(e.message+' A busca da Lei Direta continua disponível.');
  }
};
off.onclick=()=>reset('Modelo removido da sessão. Arquivos locais preparados podem ser retirados fora do navegador.');
$('form').onsubmit=e=>{
  e.preventDefault();
  const t=input.value.trim();
  if(!worker||t.length<3)return;
  latest=crypto.randomUUID();go.disabled=true;out.replaceChildren();
  status.textContent='Calculando localmente…';
  worker.postMessage({id:latest,op:'query',texts:[t]});
};
