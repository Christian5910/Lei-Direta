"""Local educational chat endpoint. No third-party Python dependencies."""
import json, math, re, os, unicodedata, hashlib, threading, time, ssl, socket
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode, urlsplit
from urllib.error import HTTPError, URLError
ROOT=Path(__file__).resolve().parent
POLICY=json.loads((ROOT/'policy.json').read_text(encoding='utf8'))
CORPUS=ROOT/'corpus'
STOP=set(POLICY['stopwords'].split())
LOCK=threading.Lock(); TIMES=[]
def normalize(s):
    return ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c))
def tokens(s):
    return [w for w in re.findall(r'[a-z0-9]+',normalize(s)) if len(w)>1 and w not in STOP]
def conversational(q):
    return bool(re.search(r'^(?:oi|ola|bom dia|boa tarde|boa noite)[! .:3]*$|\b(?:minha|meu) (?:primeira|primeiro|ultima|ultimo|segunda|segundo|terceira|terceiro|quarta|quarto|quinta|quinto) (?:pergunta|requisicao|mensagem|pedido)\b|^de quem (?:eu )?estou falando|^e quem e (?:ele|ela)[?!. ]*$|^me responda[?!. ]*$',normalize(q).strip()))
def select(question,context='',history=(),records=None):
    if conversational(question):return []
    records=records if records is not None else json.loads((CORPUS/'index.json').read_text(encoding='utf8'))
    words=set(tokens(question)); prev=set(tokens(history[-1]['question'])) if history else set()
    if history and re.search(r'^(e agora|e se|entao|nesse caso|e nesse caso|mas |e que )',normalize(question)):
        # A follow-up inherits a few topic terms, not the whole earlier answer.
        words.update(tokens(history[-1]['question'])[:16])
    if re.search(r"\bfelca\b|\beca digital\b|\b15[.]?211\b",normalize(question)):
        by={r["id"]:r for r in records};return [by[x] for x in ("legislacao/ecad","legislacao/eca","legislacao/eca_decreto","legislacao/lgpd_15352") if x in by]
    # Generic page-local questions select the page rather than matching filler words.
    if context and re.search(r'\b(est[ae]|ess[ae]|deste|desta|desse|dessa) (norma|lei|assunto|tema)\b',normalize(question)):
        anchored=[r for r in records if r['id']==context]
        if anchored:return anchored
    # Route patent-fee questions to procedural costs, not unrelated retention periods.
    if re.search(r'\bpatentes?\b',normalize(question)) and re.search(r'\b(custa|custo|custos|taxa|taxas|preco|valor|retribuicao|anuidade|anuidades)\b',normalize(question)):
        by={r['id']:r for r in records};wanted=['procedimentos/custos','patentes/exame-anuidades','ferramentas/custos']; return [by[x] for x in wanted if x in by]
    if not words:return []
    weighted=[]
    docsets=[set(tokens(x['title']+' '+x['keywords']+' '+x['summary'])) for x in records]
    weights={w:1+math.log((len(records)+1)/(sum(w in d for d in docsets)+1)) for w in words}
    for r in records:
        title=set(tokens(r['title'])); keywords=set(tokens(r['keywords'])); summary=set(tokens(r['summary']))
        score=0
        for w in sorted(words):
            weight=weights[w]
            score+=weight*(5*(w in title)+3*(w in keywords)+1*(w in summary))
        # Context may support a follow-up, but cannot force a totally unrelated answer.
        if score>0 and r['id']==context:score+=8
        if score>0:score+=min(2,len(prev&(title|keywords|summary)))*.5
        if score>0:weighted.append((score,r))
    weighted.sort(key=lambda x:(-x[0],x[1]['id']))
    return [r for score,r in weighted[:3] if score>=max(3,weighted[0][0]*.35)]
def validate(data):
    if not isinstance(data,dict) or data.get('consent') is not True:raise ValueError('Autorize o envio ao Groq.')
    if data.get('knowledge_mode','grounded') not in ('grounded','expanded'):raise ValueError('Modo de conhecimento inválido.')
    q=data.get('question');context=data.get('context','');history=data.get('history',[])
    if not isinstance(q,str) or not 3<=len(q.strip())<=POLICY['question_chars']:raise ValueError('Pergunta deve ter 3 a 720 caracteres.')
    if not isinstance(context,str) or len(context)>100:raise ValueError('Contexto inválido.')
    if not isinstance(history,list) or len(history)>5:raise ValueError('Histórico inválido.')
    for h in history:
        if not isinstance(h,dict) or not isinstance(h.get('question'),str) or not isinstance(h.get('answer'),str) or len(h['question'])>720 or len(h['answer'])>POLICY['answer_history_chars']:raise ValueError('Histórico inválido.')
    return q.strip(),context,history
def readings(rows):
    return [{k:r[k] for k in ('id','title','route','sources','tools')} for r in rows]
def payload(q,history,rows,expanded=False):
    evidence=[];remaining=POLICY['max_evidence_chars']
    for idx,r in enumerate(rows):
        raw=(CORPUS/r['file']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=r['sha256']:raise ValueError('Corpus privado divergente; reconstrua o build.')
        text=raw.decode('utf8')[:remaining//(len(rows)-idx)];remaining-=len(text)
        evidence.append({'id':r['id'],'route':'/'+r['route'],'text':text,'sources':[{k:s[k] for k in ('title','url','article') if k in s} for s in r['sources'][:3]]})
        if remaining<=0:break
    return {'model':POLICY['model'],'temperature':POLICY['temperature'],'top_p':POLICY['top_p'],'reasoning_effort':POLICY['reasoning_effort'],'include_reasoning':False,'max_completion_tokens':POLICY['max_completion_tokens'],'stream':False,'messages':[{'role':'system','content':POLICY['system_expanded' if expanded else 'system']},{'role':'user','content':json.dumps({'question':q,'previous_pairs':history[-5:],'evidence':evidence},ensure_ascii=False)}]}
def settings_with_defaults(settings):
    """A key enables the real assistant by default; explicit test/disable flags win."""
    cfg=dict(settings)
    cfg['GROQ_API_KEY']=cfg.get('GROQ_API_KEY','').strip()
    cfg.setdefault('LEI_CHAT_PREVIEW','0')
    cfg.setdefault('LEI_CHAT_ENABLED','1' if cfg['GROQ_API_KEY'] and cfg['LEI_CHAT_PREVIEW']!='1' else '0')
    cfg.setdefault('LEI_WEB_PROVIDER','groq')
    return cfg

def env():
    result={}
    f=ROOT.parent/'.env'
    if f.is_file():
        raw=f.read_bytes()
        text=raw.decode('utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig')
        for line in text.splitlines():
            k,sep,v=line.partition('=')
            if sep and k.strip() in ('GROQ_API_KEY','LEI_CHAT_ENABLED','LEI_CHAT_PREVIEW','LEI_WEB_PROVIDER','GOOGLE_SEARCH_API_KEY','GOOGLE_SEARCH_CX'):result[k.strip()]=v.strip().strip('"\'')
    return settings_with_defaults({**result,**os.environ})

# Never return or log the upstream error body, API key, prompt or evidence.
# Provider error metadata is reduced to a fixed vocabulary, not arbitrary text.
ERRORS={
 400:('groq_request','Groq rejeitou o formato ou parâmetros da requisição.'),
 401:('groq_auth','Groq recusou a autenticação. Confira a chave efetivamente usada pelo servidor.'),
 403:('groq_permission','Groq recusou a permissão. Verifique o acesso ao modelo e as restrições da organização.'),
 404:('groq_model','Groq não encontrou o modelo ou recurso solicitado.'),
 413:('groq_size','Groq rejeitou o tamanho da requisição.'),
 422:('groq_generation','Groq não conseguiu processar a solicitação.'),
 429:('groq_rate_limit','Limite de requisições ou tokens do Groq atingido. Aguarde e confira as cotas.'),
 498:('groq_capacity','Capacidade temporariamente indisponível no Groq.'),
 500:('groq_upstream','Erro interno no Groq.'),
 502:('groq_upstream','O próprio Groq retornou Bad Gateway.'),
 503:('groq_capacity','Groq temporariamente indisponível.'),
 504:('groq_timeout','Groq excedeu o tempo de resposta.')}
KNOWN_CODES={'invalid_api_key','invalid_request_error','model_not_found','model_decommissioned','model_permission_denied','permission_denied','rate_limit_exceeded','insufficient_quota','capacity_exceeded','context_length_exceeded','invalid_request','authentication_error','invalid_value','unsupported_value','unsupported_parameter','server_error','service_unavailable','tool_use_failed','content_filter'}
KNOWN_PARAMS={'model','messages','temperature','top_p','reasoning_effort','max_completion_tokens','stream','include_reasoning'}
def failure(status,code,message,**detail):
    return status,{'error':message+' Use a pesquisa local se necessário.','code':code,**detail}
def retry_seconds(headers):
    try:
        value=float(headers.get('Retry-After',''))
        return max(1,math.ceil(value)) if math.isfinite(value) and 0<=value<=86400 else None
    except (ValueError,TypeError,AttributeError):return None
def provider_failure(status,raw=b'',headers=None):
    code,msg=ERRORS.get(status,('groq_http','Groq retornou uma resposta HTTP inesperada.'))
    info={'provider_status':status}
    if status==429:
        retry=retry_seconds(headers)
        if retry is not None:info['retry_after_seconds']=retry
    try:
        error=json.loads(raw).get('error',{})
        if isinstance(error,dict):
            for k,allowed in (('code',KNOWN_CODES),('type',KNOWN_CODES),('param',KNOWN_PARAMS)):
                if isinstance(error.get(k),str) and error[k] in allowed:info['provider_'+k]=error[k]
    except (ValueError,TypeError,AttributeError,UnicodeError):pass
    return failure(429 if status==429 else 503 if status in (498,503) else 504 if status==504 else 502,code,f'{msg} (HTTP {status} do Groq.)',**info)
def network_failure(error):
    reason=error.reason if isinstance(error,URLError) else error
    if isinstance(reason,ssl.SSLError):return failure(502,'groq_tls','Falha na validação TLS da conexão com Groq. Confira certificados e proxy do sistema; não desative a verificação TLS.')
    if isinstance(reason,(TimeoutError,socket.timeout)):return failure(504,'groq_timeout','Tempo de conexão ou resposta do Groq excedido.')
    if isinstance(reason,socket.gaierror):return failure(502,'groq_dns','Não foi possível resolver o endereço api.groq.com.')
    return failure(502,'groq_network','Não foi possível conectar ao Groq. Confira a conexão, proxy ou firewall.')
def request_groq(body,key):
    req=Request('https://api.groq.com/openai/v1/chat/completions',data=json.dumps(body,ensure_ascii=False).encode('utf8'),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json','Accept':'application/json','User-Agent':'LeiDireta/2.6'},method='POST')
    with urlopen(req,timeout=40) as r:return json.loads(r.read(256000))
def response_answer(result):
    try:
        choice=result['choices'][0]; answer=choice['message']['content']
        if isinstance(answer,str):answer=strip_reasoning(answer)
        finish=choice.get('finish_reason')
    except (KeyError,IndexError,TypeError,AttributeError):return failure(502,'groq_response_format','Groq retornou uma estrutura de resposta inesperada.')
    if not isinstance(answer,str) or not answer.strip():
        if finish=='length':return failure(502,'groq_token_budget','O limite de geração foi consumido antes da resposta final.')
        return failure(502,'groq_empty','Groq retornou uma resposta sem texto final.')
    if finish=='length':return failure(502,'groq_token_budget','A resposta do Groq foi interrompida pelo limite de geração.')
    if len(answer)>POLICY['answer_history_chars']:return failure(502,'groq_token_budget','Resposta excede o tamanho suportado; peça uma explicação mais curta.')
    return 200,{'answer':answer}

def strip_reasoning(text):
    return re.sub(r'<think\b[^>]*>.*?(?:</think\s*>|$)', '', text, flags=re.I|re.S).strip()
def needs_web(q,rows):
    if conversational(q):return False
    return bool(re.search(r'\b(felca|eca digital|atualiz\w*|atual(?:mente)?|recent\w*|hoje|vigente|vigencia|noticia\w*|pesquis\w*|mudou|nov[ao]s? lei|quanto custa|taxas?|202[6-9])\b',normalize(q))) or (not rows and len(tokens(q))>=3)
def official_url(url):
    try:
        u=urlsplit(url);return u.scheme=='https' and not u.username and not u.password and u.port is None and bool(re.search(r'\.(gov|jus|leg)\.br$',u.hostname or ''))
    except (ValueError,TypeError):return False
def google_search(q,cfg):
    # Legacy Custom Search JSON API: only for accounts already eligible before shutdown.
    if not cfg.get('GOOGLE_SEARCH_API_KEY') or not cfg.get('GOOGLE_SEARCH_CX'):raise ValueError('google_config')
    query=q[:400]+' legislação brasileira (site:gov.br OR site:leg.br OR site:jus.br)'
    req=Request('https://www.googleapis.com/customsearch/v1?'+urlencode({'key':cfg['GOOGLE_SEARCH_API_KEY'],'cx':cfg['GOOGLE_SEARCH_CX'],'q':query,'num':5,'hl':'pt-BR'}),headers={'Accept':'application/json'})
    with urlopen(req,timeout=10) as response:data=json.loads(response.read(128000))
    return [{'title':str(x.get('title','Fonte oficial'))[:200],'url':x['link'],'snippet':str(x.get('snippet',''))[:600]} for x in data.get('items',[]) if isinstance(x,dict) and official_url(x.get('link',''))][:5]
def web_prepare(body,q,rows,cfg,allowed):
    status='not-requested';sources=[]
    if not needs_web(q,rows):return status,sources
    if not allowed:return 'not-authorized',sources
    if re.search(r'\b(?:\d{3}[. -]?\d{3}[. -]?\d{3}[- ]?\d{2}|cpf|rg|meu processo|minha marca|meu pedido|minha patente)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}',normalize(q)):return 'privacy-blocked',sources
    provider=cfg.get('LEI_WEB_PROVIDER','groq').lower()
    if provider=='off':return 'disabled',sources
    if provider=='google':
        try:sources=google_search(q,cfg)
        except (ValueError,OSError,TypeError,KeyError):return 'google-unavailable',[]
        if not sources:return 'google-no-results',[]
        user=json.loads(body['messages'][1]['content']);user['web_search_snippets']=sources;body['messages'][1]['content']=json.dumps(user,ensure_ascii=False)
        body['messages'][0]['content']+=' Os resultados Google são excertos, não leitura integral; cite somente URLs recebidas e deixe claro o que não foi confirmado.'
        return 'google-results',sources
    if provider!='groq':return 'disabled',sources
    body['tools']=[{'type':'browser_search'}];body['tool_choice']='required';body['reasoning_effort']='low';body['max_completion_tokens']=4096
    body['messages'][0]['content']+=' Use a pesquisa web agora para verificar a pergunta pública em fontes oficiais. Não envie dados pessoais, histórico ou trechos privados à ferramenta de pesquisa. Cite links oficiais exatos no Markdown. A pesquisa não autoriza consulta a processos individuais.'
    return 'groq-requested',sources

def call(data,settings=None,transport=None):
    try:q,c,h=validate(data)
    except ValueError as e:return 400,{'error':str(e)}
    expanded=data.get('knowledge_mode')=='expanded'
    try:cfg=settings_with_defaults(settings) if settings is not None else env()
    except (OSError,UnicodeError):return failure(503,'local_env','Não foi possível ler o .env local.')
    if cfg.get('LEI_CHAT_ENABLED')!='1' and cfg.get('LEI_CHAT_PREVIEW')!='1':return 503,{'error':'Assistente desativado. Configure GROQ_API_KEY no servidor ou utilize a pesquisa local.'}
    if not re.search(r'[,;]|\b(e|tambem|alem)\b',re.sub(r'^qual e ', 'qual ',normalize(q))) and any(re.search(p,normalize(q)) for p in POLICY['factual_patterns']):
        return 200,{'answer':'Não tenho acesso a registros, processos ou dados individuais. Consulte o canal oficial. Posso explicar o procedimento geral pela biblioteca.','readings':[], 'mode':'local-limit'}
    try:rows=select(q,c,h); links=readings(rows)
    except (OSError,ValueError,KeyError,TypeError):return failure(500,'local_corpus','Não foi possível ler o índice do corpus privado. Reconstrua o projeto.')
    
    if not rows and not expanded:return 200,{'answer':'Não encontrei uma leitura suficiente no acervo para fundamentar esta pergunta. Reformule ou consulte os temas.','readings':[],'mode':'local-limit'}
    if cfg.get('LEI_CHAT_PREVIEW')=='1' and cfg.get('LEI_CHAT_ENABLED')!='1':return 200,{'answer':'Modo de teste: recuperação local realizada. Nenhuma mensagem foi enviada ao Groq.','readings':links,'mode':'preview'}
    key=cfg.get('GROQ_API_KEY','').strip()
    if not key:return 503,{'error':'Chave Groq não configurada no servidor.'}
    try:body=payload(q,h,rows,expanded)
    except (OSError,ValueError,KeyError,TypeError):return failure(500,'local_corpus','Corpus privado ausente ou com integridade divergente. Reconstrua o projeto.')
    try:
        if not transport:
            with LOCK:
                now=time.monotonic();TIMES[:]=[t for t in TIMES if now-t<60]
                if len(TIMES)>=6:return 429,{'error':'Limite local temporário. Aguarde antes de enviar novamente.','code':'local_rate_limit','retry_after_seconds':max(1,math.ceil(60-(now-TIMES[0])))}
                TIMES.append(now)
        web_status,web_sources=web_prepare(body,q,rows,cfg,data.get('web_consent') is True)
        result=transport(body,key) if transport else request_groq(body,key)
        status,response=response_answer(result)
        if status!=200:return status,response
        return 200,{**response,'readings':links,'mode':'groq','basis':'conversation' if conversational(q) else 'mixed' if rows else 'general','web_status':web_status,'web_sources':web_sources}
    except HTTPError as e:
        try:raw=e.read(8192)
        except OSError:raw=b''
        return provider_failure(e.code,raw,e.headers)
    except (URLError,OSError) as e:return network_failure(e)
    except (ValueError,KeyError,IndexError,TypeError,AttributeError):return failure(502,'groq_response_format','Não foi possível interpretar a resposta do Groq.')
