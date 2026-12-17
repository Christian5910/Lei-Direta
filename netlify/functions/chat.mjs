import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const candidate=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../backend');
const ROOT=fs.existsSync(path.join(candidate,'policy.json'))?candidate:path.resolve(process.cwd(),'backend');
const policy=JSON.parse(fs.readFileSync(path.join(ROOT,'policy.json'),'utf8'));
const corpus=path.join(ROOT,'corpus');
const stop=new Set(policy.stopwords.split(' '));
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const tokens=s=>normalize(s).match(/[a-z0-9]+/g)?.filter(w=>w.length>1&&!stop.has(w))||[];
const words=s=>new Set(tokens(s));
export function conversational(q){return /^(?:oi|ola|bom dia|boa tarde|boa noite)[! .:3]*$|\b(?:minha|meu) (?:primeira|primeiro|ultima|ultimo|segunda|segundo|terceira|terceiro|quarta|quarto|quinta|quinto) (?:pergunta|requisicao|mensagem|pedido)\b|^de quem (?:eu )?estou falando|^e quem e (?:ele|ela)[?!. ]*$|^me responda[?!. ]*$/.test(normalize(q).trim());}
export function select(question,context='',history=[],records=JSON.parse(fs.readFileSync(path.join(corpus,'index.json'),'utf8'))){
 if(conversational(question))return [];
 if(/\bfelca\b|\beca digital\b|\b15[.]?211\b/.test(normalize(question))){const by=new Map(records.map(r=>[r.id,r]));return ['legislacao/ecad','legislacao/eca','legislacao/eca_decreto','legislacao/lgpd_15352'].map(x=>by.get(x)).filter(Boolean);}
 if(context&&/\b(est[ae]|ess[ae]|deste|desta|desse|dessa) (norma|lei|assunto|tema)\b/.test(normalize(question))){const found=records.filter(r=>r.id===context);if(found.length)return found;}
 if(/\bpatentes?\b/.test(normalize(question))&&/\b(custa|custo|custos|taxa|taxas|preco|valor|retribuicao|anuidade|anuidades)\b/.test(normalize(question))){const by=new Map(records.map(r=>[r.id,r]));return ['procedimentos/custos','patentes/exame-anuidades','ferramentas/custos'].map(x=>by.get(x)).filter(Boolean);}
 const query=words(question),prev=words(history.at(-1)?.question||'');if(history.length&&/^(e agora|e se|entao|nesse caso|e nesse caso|mas |e que )/.test(normalize(question)))for(const w of tokens(history.at(-1).question).slice(0,16))query.add(w);if(!query.size)return [];
 const docs=records.map(r=>words(r.title+' '+r.keywords+' '+r.summary));
 const weights=new Map([...query].map(w=>[w,1+Math.log((records.length+1)/(docs.filter(d=>d.has(w)).length+1))]));
 const ranked=records.map((r,i)=>{const title=words(r.title),keys=words(r.keywords),summary=words(r.summary);let score=0;
 for(const w of [...query].sort())score+=weights.get(w)*(5*Number(title.has(w))+3*Number(keys.has(w))+Number(summary.has(w)));
 if(score>0){if(r.id===context)score+=8;score+=Math.min(2,[...prev].filter(w=>docs[i].has(w)).length)*.5;}return {r,score};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||(a.r.id<b.r.id?-1:a.r.id>b.r.id?1:0));
 return ranked.slice(0,3).filter(x=>x.score>=Math.max(3,ranked[0].score*.35)).map(x=>x.r);
}
export function validate(d){
 if(!d||!['grounded','expanded'].includes(d.knowledge_mode??'grounded')||d.consent!==true||typeof d.question!=='string'||d.question.trim().length<3||d.question.trim().length>720||typeof (d.context??'')!=='string'||(d.context??'').length>100||!Array.isArray(d.history??[])||(d.history??[]).length>5||!(d.history??[]).every(h=>h&&typeof h.question==='string'&&typeof h.answer==='string'&&h.question.length<=720&&h.answer.length<=policy.answer_history_chars))throw Error('Consentimento ou entrada inválida.');
 return [d.question.trim(),d.context??'',d.history??[]];
}
const json=(status,d)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const providerMessages={400:['groq_request','Groq rejeitou o formato ou parâmetros da requisição.'],401:['groq_auth','Groq recusou a autenticação. Confira a chave configurada no servidor.'],403:['groq_permission','Groq recusou a permissão. Confira o acesso ao modelo.'],404:['groq_model','Groq não encontrou o modelo ou recurso.'],413:['groq_size','Groq rejeitou o tamanho da requisição.'],422:['groq_generation','Groq não conseguiu processar a solicitação.'],429:['groq_rate_limit','Limite de requisições ou tokens do Groq atingido.'],498:['groq_capacity','Capacidade temporariamente indisponível no Groq.'],500:['groq_upstream','Erro interno no Groq.'],502:['groq_upstream','O próprio Groq retornou Bad Gateway.'],503:['groq_capacity','Groq temporariamente indisponível.'],504:['groq_timeout','Groq excedeu o tempo de resposta.']};
const fail=(status,code,error,detail={})=>json(status,{error:error+' Use a pesquisa local se necessário.',code,...detail});
const safeCodes=new Set(['invalid_api_key','invalid_request_error','model_not_found','model_decommissioned','model_permission_denied','permission_denied','rate_limit_exceeded','insufficient_quota','capacity_exceeded','context_length_exceeded','invalid_request','authentication_error','invalid_value','unsupported_value','unsupported_parameter','server_error','service_unavailable','tool_use_failed','content_filter']);
const safeParams=new Set(['model','messages','temperature','top_p','reasoning_effort','max_completion_tokens','stream','include_reasoning']);
async function providerFailure(response){const s=response.status,[code,msg]=providerMessages[s]||['groq_http','Groq retornou uma resposta HTTP inesperada.'];const info={provider_status:s};if(s===429){const raw=response.headers.get('retry-after'),n=Number(raw);if(raw&&Number.isFinite(n)&&n>=0&&n<=86400)info.retry_after_seconds=Math.max(1,Math.ceil(n));}try{const err=(await response.json()).error;for(const [k,allowed] of [['code',safeCodes],['type',safeCodes],['param',safeParams]])if(allowed.has(err?.[k]))info['provider_'+k]=err[k];}catch{}return fail(s===429?429:[498,503].includes(s)?503:s===504?504:502,code,`${msg} (HTTP ${s} do Groq.)`,info);}
export function needsWeb(q,rows){if(conversational(q))return false;return /\b(felca|eca digital|atualiz\w*|atual(?:mente)?|recent\w*|hoje|vigente|vigencia|noticia\w*|pesquis\w*|mudou|nov[ao]s? lei|quanto custa|taxas?|202[6-9])\b/.test(normalize(q))||(!rows.length&&tokens(q).length>=3);}
function officialUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/\.(gov|jus|leg)\.br$/.test(u.hostname);}catch{return false;}}
export async function prepareWeb(body,q,rows,settings,allowed,transport){let webStatus='not-requested',webSources=[];
 if(!needsWeb(q,rows))return {webStatus,webSources};if(!allowed)return {webStatus:'not-authorized',webSources};if(/\b(?:\d{3}[. -]?\d{3}[. -]?\d{3}[- ]?\d{2}|cpf|rg|meu processo|minha marca|meu pedido|minha patente)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/.test(normalize(q)))return {webStatus:'privacy-blocked',webSources};
 const provider=(settings.LEI_WEB_PROVIDER||'groq').toLowerCase();if(provider==='google'){
 try{if(!settings.GOOGLE_SEARCH_API_KEY||!settings.GOOGLE_SEARCH_CX)throw Error('missing');const params=new URLSearchParams({key:settings.GOOGLE_SEARCH_API_KEY,cx:settings.GOOGLE_SEARCH_CX,q:q.slice(0,400)+' legislação brasileira (site:gov.br OR site:leg.br OR site:jus.br)',num:'5',hl:'pt-BR'});const r=await transport('https://www.googleapis.com/customsearch/v1?'+params,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('provider');const result=await r.json();webSources=(result.items||[]).filter(x=>officialUrl(x.link)).slice(0,5).map(x=>({title:String(x.title||'Fonte oficial').slice(0,200),url:x.link,snippet:String(x.snippet||'').slice(0,600)}));if(!webSources.length)return {webStatus:'google-no-results',webSources};const user=JSON.parse(body.messages[1].content);user.web_search_snippets=webSources;body.messages[1].content=JSON.stringify(user);body.messages[0].content+=' Os resultados Google são excertos, não leitura integral; cite somente URLs recebidas e deixe claro o que não foi confirmado.';return {webStatus:'google-results',webSources};}catch{return {webStatus:'google-unavailable',webSources:[]};}}
 if(provider!=='groq')return {webStatus:'disabled',webSources};body.tools=[{type:'browser_search'}];body.tool_choice='required';body.reasoning_effort='low';body.max_completion_tokens=4096;body.messages[0].content+=' Use a pesquisa web agora para verificar a pergunta pública em fontes oficiais. Não envie dados pessoais, histórico ou trechos privados à ferramenta de pesquisa. Cite links oficiais exatos no Markdown. A pesquisa não autoriza consulta a processos individuais.';return {webStatus:'groq-requested',webSources};}
export async function handler(req,context,settings=process.env,transport=fetch){
 if(req.method!=='POST')return json(405,{error:'Use POST.'});
 if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return json(403,{error:'Origem ou formato inválido.'});
 settings={...settings,GROQ_API_KEY:(settings.GROQ_API_KEY||'').trim()};
 const enabled=settings.LEI_CHAT_ENABLED??(settings.GROQ_API_KEY&&settings.LEI_CHAT_PREVIEW!=='1'?'1':'0');
 if(enabled!=='1')return json(503,{error:'Assistente não habilitado. Configure GROQ_API_KEY no servidor ou use a pesquisa local.'});
 let q,c,h,expanded=false,webConsent=false;try{const reader=req.body.getReader();let size=0,chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>policy.max_body_bytes){await reader.cancel();return json(413,{error:'Entrada muito longa.'});}chunks.push(Buffer.from(value));}const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));[q,c,h]=validate(data);expanded=data.knowledge_mode==='expanded';webConsent=data.web_consent===true;}catch{return json(400,{error:'Entrada inválida ou consentimento ausente.'});}
 try{
 if(!/[,;]|\b(e|tambem|alem)\b/.test(normalize(q).replace(/^qual e /,'qual '))&&policy.factual_patterns.some(p=>new RegExp(p).test(normalize(q))))return json(200,{answer:'Não tenho acesso a registros, processos ou dados individuais. Consulte o canal oficial. Posso explicar o procedimento geral pela biblioteca.',readings:[],mode:'local-limit'});
 const rows=select(q,c,h),readings=rows.map(({id,title,route,sources,tools})=>({id,title,route,sources,tools}));

 if(!rows.length&&!expanded)return json(200,{answer:'Não encontrei uma leitura suficiente no acervo para fundamentar esta pergunta. Reformule ou consulte os temas.',readings:[],mode:'local-limit'});
 if(!settings.GROQ_API_KEY)return json(503,{error:'Chave Groq não configurada no servidor.'});
 let remaining=policy.max_evidence_chars;const evidence=[];
 for(const [idx,r] of rows.entries()){const raw=fs.readFileSync(path.join(corpus,r.file));if(createHash('sha256').update(raw).digest('hex')!==r.sha256)throw Error('Corpus divergente');const text=raw.toString('utf8').slice(0,Math.floor(remaining/(rows.length-idx)));remaining-=text.length;evidence.push({id:r.id,route:"/"+r.route,text,sources:r.sources.slice(0,3).map(({title,url,article})=>({title,url,article}))});if(remaining<=0)break;}
 const body={model:policy.model,temperature:policy.temperature,top_p:policy.top_p,reasoning_effort:policy.reasoning_effort,include_reasoning:false,max_completion_tokens:policy.max_completion_tokens,stream:false,messages:[{role:'system',content:expanded?policy.system_expanded:policy.system},{role:'user',content:JSON.stringify({question:q,previous_pairs:h.slice(-5),evidence})}]};
 const {webStatus,webSources}=await prepareWeb(body,q,rows,settings,webConsent,transport);
 const response=await transport('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+settings.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(40000)});
 if(!response.ok)return providerFailure(response);
 let result;try{result=await response.json();}catch{return fail(502,'groq_response_format','Não foi possível interpretar a resposta do Groq.');}
 const choice=result?.choices?.[0],rawAnswer=choice?.message?.content,answer=typeof rawAnswer==='string'?rawAnswer.replace(/<think\b[^>]*>[\s\S]*?(?:<\/think\s*>|$)/gi,'').trim():rawAnswer;
 if(choice?.finish_reason==='length')return fail(502,'groq_token_budget','O limite de geração do Groq foi atingido antes de concluir a resposta.');
 if(typeof answer!=='string'||!answer.trim())return fail(502,'groq_empty','Groq retornou uma resposta sem texto final.');
 if(answer.length>policy.answer_history_chars)return fail(502,'groq_token_budget','Resposta excede o tamanho suportado; peça uma explicação mais curta.');
 return json(200,{answer,readings,mode:'groq',basis:conversational(q)?'conversation':rows.length?'mixed':'general',web_status:webStatus,web_sources:webSources});
 }catch(e){if(e?.name==='TimeoutError'||e?.name==='AbortError')return fail(504,'groq_timeout','Tempo de resposta do Groq excedido.');if(e instanceof TypeError)return fail(502,'groq_network','Falha de conexão com o Groq.');return fail(500,'local_backend','Falha interna ao preparar ou processar a consulta.');}
}
export default (req,context)=>handler(req,context);
export const config={path:'/api/chat',rateLimit:{action:'rate_limit',aggregateBy:['ip'],windowSize:60,windowLimit:5}};
