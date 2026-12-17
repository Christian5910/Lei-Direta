"""Build real, linked HTML documents. JS enhances a document, never routes it."""
import json, html
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from legal_refs import resolve
ROOT=Path(__file__).resolve().parents[1]
K=json.loads((ROOT/'data/knowledge.json').read_text(encoding='utf-8'))
K['sources'].update(json.loads((ROOT/'data/tariff-sources.json').read_text(encoding='utf-8')))
L=json.loads((ROOT/'data/laws.json').read_text(encoding='utf-8'))
K['localArticles']={s:list(v) for s,v in L.items()}
K['sourceReview']=json.loads((ROOT/'data/source-review.json').read_text(encoding='utf-8'))
LAW_EDITORIAL=json.loads((ROOT/'data/law-editorial.json').read_text(encoding='utf-8'))
LAW_NOTES=json.loads((ROOT/'data/law-notes.json').read_text(encoding='utf-8'))
P={p['id']:p for p in K['pages']}
F={f"{p['id']}/{s['id']}":s for p in P.values() for s in p['sections']}
BRAND=K['edition']['title']
AUTHOR=K['edition']['author']
YEAR=K['edition']['year']
H=lambda x:html.escape(str(x),quote=True)
NAME='Entenda a lei. Encontre a fonte.'
PAGESET=set()
prefix=''
def link(path='index.html'):
    return H(prefix+path)
def icon(id,cls='i'):
    return f'<svg class="{cls}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><use href="{link("assets/icons.svg#"+id)}"></use></svg>'
def a(path,t,cls=''):
    return f'<a href="{link(path)}"'+(f' class="{H(cls)}"' if cls else '')+f'>{H(t)}</a>'
def ext(url,t):
    return f'<a href="{H(url)}" rel="noopener noreferrer" target="_blank">{H(t)} {icon("external")}</a>'
def path_sec(s):
    return 'temas/'+s+'/index.html'
def chip(s,t):
    return a(s,t,'chip')
def section_link(s):
    return a(path_sec(s),F[s]['title'])
def q(term):
    return 'busca/index.html#'+urlencode({'q':term})
areas=[
 ('dados','Dados e privacidade','Entenda o que podem fazer com seus dados e o que verificar quando seu projeto coleta informações.','shield',['lgpd']),
 ('criacao','Criação e propriedade intelectual','Descubra o que protege textos, código, nomes, aparência e soluções técnicas.','book',['direitos-autorais','software','marcas','patentes']),
 ('digital','Internet e direitos digitais','Procure os caminhos para casos de conteúdo online, proteção de menores e acesso à informação.','globe',['internet']),
 ('pratica','Registros e consequências','Confira como registrar, acompanhar um pedido e distinguir pena, multa e reparação.','grid',['procedimentos','responsabilidade']),
]
chapters={id:area for area in areas for id in area[-1]}
tools=[
 ('casos','Estudo de casos e projetos','Defina o perfil de um projeto e veja o que conferir para publicar, registrar ou defender cada ativo.','sliders'),
 ('comparar','Comparar modalidades','Compare a proteção de uma marca, um texto, código ou solução técnica.','grid'),
 ('multas','Multas, penas e indenizações','Simule limites de multas e consulte as regras legais. O resultado não determina uma pena ou indenização real.','calculator'),
 ('prazos','Prazos e vigência','Compare datas de referência para o prazo de patentes, marcas, obras e software.','clock'),
 ('custos','Custos e retribuições','Organize os custos de registro, exame e manutenção a partir das tabelas oficiais.','calculator'),
 ('violacao','Possível violação de direitos','Saiba que documentos guardar e diferencie contestar um registro de reagir a um uso.','shield'),
 ('acervo','Inventário de arquivos e fontes','Anote a origem e a licença de imagens, textos, código e outros materiais que seu projeto utiliza.','book'),
 ('mapa-dados','Mapa de dados pessoais','Liste o que cada função usa, para onde vão os dados e quando descartá-los.','list'),
]
groups={
'lgpd':[('Entenda a LGPD','conceitos alcance principios base-legal anonimizacao'),('Exerça seus direitos','direitos decisoes-automatizadas peticao'),('Organize o tratamento','agentes encarregado registro-operacoes retencao publicar-projeto ripd'),('Situações específicas','criancas cookies seguranca transferencia sancoes')],
'direitos-autorais':[('Criação, registro e prazo','obras autoria registro vigencia'),('Uso, citação e permissões','uso citacao licencas contratos catalogo musica'),('Possível violação','violacao')],
'software':[('Proteção e autoria','protecao titularidade'),('Licenças e uso','licencas licenca-contrato interoperabilidade'),('Registro e defesa','registro versoes violacao')],
'marcas':[('Da escolha ao registro','marca busca-classificacao registro'),('Vigência e defesa','vigencia nulidade'),('Aparência e procedência','desenho indicacoes-geograficas')],
'patentes':[('Antes de depositar','definicao requisitos divulgacao'),('Pedido e vigência','procedimento exame-anuidades vigencia'),('Licença e defesa','licenca indeferimento-nulidade')],
'internet':[('Uso da internet','marco registros integracoes'),('Acesso à informação','acesso prazo-lai'),('Proteção e denúncias','infancia decretos-marco')],
'procedimentos':[('Preparar e acompanhar','preparar custos acompanhar defesa'),('Publicar e contratar','antes-de-publicar consumo-online contratos-tecnologia')],
'responsabilidade':[('Entenda as diferenças','tipos dano-civil pena-multa'),('Por matéria','lgpd autor industrial')],
}
def head(t,k='',d=''):
    return f'<div class="page-head"><h1>{H(t)}</h1>{f"<p class=lead>{H(d)}</p>" if d else ""}</div>'
def crumbs(items):
    return '<nav class="breadcrumbs" aria-label="Caminho">'+a('index.html','Início')+''.join(f'{icon("chevron")}'+(a(u,t) if u else f'<span aria-current="page">{H(t)}</span>') for u,t in items)+'</nav>'
def ref(r,show_local=True):
    decision=resolve(K,r)
    if not decision: return '<li>Referência pendente de revisão.</li>'
    parts=[ext(decision['url'],decision['label'])]
    if decision['articleURL']:parts.append(ext(decision['articleURL'],'Ir ao artigo no texto com histórico'))
    if decision['reader'] and show_local:parts.append(a(decision['reader'], 'Ponto de leitura ou cópia'))
    if r.get('locator'):parts.append('<small class="ref-note">Trecho indicado: '+H(r['locator'])+'.</small>')
    if decision['warning']:parts.append('<small class="ref-note">'+H(decision['warning'])+'</small>')
    return '<li>'+' '.join(parts)+'</li>'
def refs(rs,show_local=True):
    return '<ul class="references">'+''.join(ref(r,show_local) for r in rs)+'</ul>'
def card(t,d,url,ic='arrow',label=''):
    return f'<a class="ld-directory-link" href="{link(url)}"><span class="ld-directory-copy">{f"<small>{H(label)}</small>" if label else ""}<strong>{H(t)}</strong><span>{H(d)}</span></span>{icon("chevron")}</a>'
def grid(body,style='std'):
    return f'<div class="ld-directory {"ld-directory-wide" if style in ("wide","areas") else ""}">{body}</div>'
def headings(t,d=''):
    return f'<div class="section-heading"><h2>{H(t)}</h2>{f"<p>{H(d)}</p>" if d else ""}</div>'
def source_kind(id,s):
    title=s['title']
    if title.startswith(('Lei ', 'Decreto-lei ', 'Emenda Constitucional ', 'EC ', 'Constituição ')):return 'lei'
    if id=='lgpd_camara':return 'lei'
    if id in ('pat_stf','mci_stf','mci_stf_tema533'):return 'decisao'
    if id=='eca_des_age':return 'ato'
    if id=='anpd_minuta_dosi' or 'Minuta' in title:return 'consulta'
    if title.startswith(('Resolução ', 'Decreto ', 'Portaria ', 'Instrução Normativa ', 'Enunciado ')):return 'ato'
    return 'guia'
def source_organ(url):
    u=urlsplit(url);h=u.hostname or ''
    if h in ('antigo.bn.gov.br','www.bn.gov.br','bn.gov.br'):return 'Biblioteca Nacional'
    for lead,label in [('planalto','Planalto'),('camara','Câmara dos Deputados'),('senado','Senado Federal'),('stf','STF'),('tjpr','TJPR'),('inpi','INPI')]:
        if h.startswith(lead+'.') or '.'+lead+'.' in h:return label
    for path,label in [('/anpd/','ANPD'),('/inpi/','INPI'),('/cultura/','Ministério da Cultura'),('/cgu/','CGU'),('/bn/','Biblioteca Nacional'),('/anatel/','Anatel')]:
        if path in u.path or u.path.endswith(path[:-1]):return label
    return h.removeprefix('www.')
def editorial_details(s, level=3, identity=''):
    blocks=s.get('blocks',[])
    claims={b['text']:b for b in blocks}
    assert len(claims)==len(blocks),(s['id'],'duplicação de blocos')
    assert all(b['text'] in s['detail'].split('\n\n') for b in blocks),(s['id'],'um bloco precisa corresponder ao parágrafo canônico')
    out=''
    for a0 in s['detail'].split('\n\n'):
        b=claims.get(a0)
        if b:
            out+=f'<section class="legal-claim" id="{H(identity+b["id"])}" tabindex="-1"><h{level}>{H(b["title"])}</h{level}><p>{H(a0)}</p>'+refs(b['refs'])+'</section>'
        else:
            out+=f'<p>{H(a0)}</p>'
    if s.get('steps'):out+=f'<h{level}>O que conferir</h{level}><ol>'+''.join(f'<li>{H(step)}</li>' for step in s['steps'])+'</ol>'
    return out

def chapter_item(key,s):
    id=s['id']
    deep=path_sec(key+'/'+id)
    details=editorial_details(s,4,'obj-'+id+'-')+'<h4>Exemplo</h4><p>'+H(s['example'])+'</p>'
    trail=''.join('<li>'+section_link(x)+'</li>' for x in s.get('related',[]))
    return f'''<article class="chapter-object reading" id="obj-{H(id)}" tabindex="-1">
    <h3><a href="#leitura-{H(id)}">{H(s["title"])}</a></h3><p class="answer-lead">{H(s["summary"])}</p>
    <details id="leitura-{H(id)}" class="ld-topic-disclosure"><summary>Ler explicação, exemplo e fontes</summary>
    {details}<h4>Fontes gerais do objeto</h4>{refs(s["refs"])}
    {("<h4>Leia também</h4><ul>"+trail+"</ul>") if trail else ""}
    <p>{a(deep,"Abrir página independente para salvar ou anotar", "chip")}</p></details></article>'''

topic_tools={'lgpd':['mapa-dados','casos','multas'],'direitos-autorais':['acervo','prazos','violacao'],'software':['prazos','acervo','casos'],'marcas':['custos','prazos','comparar'],'patentes':['prazos','custos','comparar'],'internet':['mapa-dados','casos'],'procedimentos':['custos','casos'],'responsabilidade':['multas','violacao']}
def tools_for_topics(keys):
    ids={t for key in keys for t in topic_tools.get(key.split('/')[0],[])}
    return ('<section class="ld-section"><h2>Ferramentas para estudar este assunto</h2><div class="chips">'+''.join(chip('ferramentas/'+id+'/index.html',title) for id,title,_,_ in tools if id in ids)+'</div></section>') if ids else ''
def chat_box(context='',title='Tira-dúvidas com IA'):
    prompts = ('Explique esta norma em palavras simples.','Quais direitos e deveres esta norma estabelece?','Como esta norma se aplica a um projeto digital?') if context.startswith('legislacao/') else ('Quais são meus direitos na LGPD?','Como proteger os dados de um site?','Quanto custa registrar uma patente?') if not context else ('Explique este assunto em palavras simples.','Mostre um exemplo prático deste assunto.')
    if context in ('legislacao/eca','legislacao/ecad'):prompts=('O que é a Lei Felca e quando entrou em vigor?','Como ECA, ECA Digital e LGPD se relacionam?','Quais cuidados devo ter em um site educacional para menores?')
    choices='<div class="ld-chat-prompts" aria-label="Sugestões de perguntas">'+''.join(f'<button type="button" data-chat-prompt="{H(q)}">{H(q)}</button>' for q in prompts)+'</div>'
    return f'''<section class="ld-chat" data-chat-context="{H(context)}"><div class="ld-chat-heading"><div><h2>{H(title)}</h2><p class="muted">GPT-OSS-120B · Consulta educacional opcional</p></div></div><p class="ld-chat-intro">Faça uma pergunta sobre seus direitos, uma lei ou um projeto. A IA pode usar o acervo e, com sua autorização, pesquisar fontes públicas. Respostas podem conter erros; confira as fontes. O assistente não consulta processos individuais. Não envie dados pessoais ou confidenciais.</p>{choices}<div class="ld-chat-log" role="log" aria-live="polite" aria-label="Mensagens da conversa" tabindex="0"></div><p class="ld-chat-status" role="status" aria-live="polite"></p><form class="ld-chat-form" data-js-only><div class="ld-composer-head"><label for="chat-question">Sua pergunta</label><button type="button" class="button ld-secondary-action" data-chat-clear>Nova conversa</button></div><textarea id="chat-question" minlength="3" maxlength="720" rows="3" required placeholder="O que você gostaria de entender?"></textarea><label class="ld-chat-consent"><input type="checkbox" required data-chat-consent> Autorizo o envio ao Groq da pergunta, de trechos do acervo e dos últimos cinco pares de mensagens. A escolha fica neste navegador e pode ser revogada.</label><label class="ld-chat-consent"><input type="checkbox" data-chat-web> Permito pesquisa na internet quando necessária (Groq/Exa ou Google, conforme configuração do servidor). Pode consumir cota; não envie dados pessoais.</label><div class="toolbar"><button class="primary" type="submit">Enviar pergunta {icon('arrow')}</button><button type="button" data-chat-stop hidden>Cancelar envio</button><span class="ld-chat-shortcut">Ctrl + Enter para enviar</span></div></form><noscript>O assistente requer JavaScript. A biblioteca continua disponível.</noscript></section>'''

def term_aliases(i):
    return ''.join(f'<span id="termo-{j}" hidden></span>' for j,alias in enumerate(K["glossary"]) if alias.get("redirect")==i)

def term_link(j,g):
    return f'<a class="chip" data-term="{j}" href="{link(f"glossario/{j}/index.html")}">{H(g["term"])}</a><template data-term-definition="{j}"><h2>{H(g["term"])}</h2><p>{H(g["definition"])}</p><p>{section_link(g["related"])}</p><ul>{"".join(ref(r) for r in g["refs"])}</ul></template>'

def source_sections(source_id):
    return [(key,sec) for key,sec in F.items() if any(r['source']==source_id for r in sec['refs']+ [r for block in sec.get('blocks',[]) for r in block['refs']])]

def law_links(keys):
    used={r['source'] for key in keys for r in F[key]['refs']+[r for b in F[key].get('blocks',[]) for r in b['refs']]}
    return [(id,p) for id,p in LAW_EDITORIAL.items() if id in used]

def law_paths(keys):
    paths=law_links(keys)
    return '<nav class="ld-law-paths" aria-label="Leis relacionadas"><span>Leis relacionadas</span><ul>'+''.join('<li>'+a(f'legislacao/{id}/index.html',p['title'])+'</li>' for id,p in paths)+'</ul></nav>' if paths else ''

def filter_controls(noun, placeholder, categories=(), topics=()):
    # Controls stay hidden unless their enhancement script loads.
    types='<div><label for="source-kind">Tipo de fonte</label><select id="source-kind"><option value="">Todos os tipos</option>'+''.join(f'<option value="{k}">{H(v)}</option>' for k,v in categories)+'</select></div>' if categories else ''
    topic_select='<div><label for="source-topic">Assunto</label><select id="source-topic"><option value="">Todos os assuntos</option>'+''.join(f'<option value="{k}">{H(v)}</option>' for k,v in topics)+'</select></div>' if topics else ''
    return f'<div class="filter-controls" id="filter-controls" hidden><div><label for="local-filter">{H(noun)}</label><input type="search" id="local-filter" placeholder="{H(placeholder)}" autocomplete="off" maxlength="160"></div>{types}{topic_select}<button id="filter-reset" type="button" hidden>Limpar filtro</button></div><p id="filter-total" role="status"></p>'
def button(id,label,ic,extra=''):
    return f'<button class="action" id="{id}" type="button" {extra}>{icon(ic)}<span>{H(label)}</span></button>'
def begin(rel):
    global prefix
    prefix='../'*(len(Path(rel).parts)-1) or './'
def make(rel,t,desc,body,kind='',item='',active='',extra=()):
    pages=[
      ('temas/index.html','Temas','grid','themes'),
      ('legislacao/index.html','Legislação','book','laws'),
      ('ferramentas/index.html','Ferramentas','sliders','tools'),
      ('assistente/index.html','Assistente IA','search','assistant'),
      ('espaco/index.html','Meu espaço','bookmark','space')
    ]
    # A parent destination describes a section, not the current document.
    def nav_link(u,n,ic,key):
        state=' aria-current="page"' if rel==u else ' aria-current="location"' if key==active or (key=='themes' and active=='gloss') else ''
        return f'<a href="{link(u)}"{state}>{icon(ic)}<span>{H(n)}</span></a>'
    current=next((n for _,n,_,key in pages if key==active),'Pesquisa' if kind=='search' else 'Início' if kind=='home' else 'Sobre')
    search_state=' aria-current="page"' if kind=='search' else ''
    tasks='<div class="nav-task nav-task-primary"><p>Estudar</p>'+''.join(nav_link(*row) for row in pages[:2])+'</div><div class="nav-task nav-task-primary"><p>Usar recursos</p>'+''.join(nav_link(*row) for row in pages[2:])+'</div><div class="nav-task ld-nav-resources"><p>Mais recursos</p>'+a('mapa/index.html','Mapa do site')+a('glossario/index.html','Termos jurídicos')+a('sobre/index.html','Sobre e metodologia')+'</div>'
    direct=''.join(nav_link(*row).replace('<a href=', '<a class="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-on-header no-underline hover:bg-white/10 focus-visible:outline-gold" href=',1) for row in pages)
    theme_button=button('theme','Tema escuro','sun','aria-pressed="false" data-js-only hidden title="Alternar tema"')
    actions=button('contrast','Contraste','contrast','aria-pressed="false" data-js-only')+button('install-btn','Instalar app','download','hidden')
    footer=f'''<footer class="site-footer"><div class="shell">
      <div class="footer-grid grid gap-4 md:grid-cols-3">
       <div class="footer-intro"><a class="footer-brand" href="{link()}"><img src="{link("assets/brand-mark.svg")}" width="33" height="33" alt="">{H(BRAND)}</a><p>Entenda a legislação brasileira em palavras comuns. Confira as fontes das explicações e das respostas da IA.</p></div>
       <div class="footer-links"><h2>Explore</h2><ul><li>{a('temas/index.html','Temas e objetos de estudo')}</li><li>{a('legislacao/index.html','Legislação e fontes')}</li><li>{a('ferramentas/index.html','Ferramentas práticas')}</li><li>{a('sobre/index.html','Sobre a plataforma')}</li><li>{a('mapa/index.html','Mapa do site')}</li></ul></div>
       <div class="footer-app"><h2>Aplicativo e leitura</h2><p id="offline-state" aria-live="polite">O acesso offline é preparado com JavaScript ativo.</p><p>{a('sobre/index.html#instalar','Como instalar')} · <a href="#topo">Voltar ao topo</a></p><p>A pesquisa local e as anotações ficam no dispositivo. O assistente envia mensagens ao Groq quando autorizado; a pesquisa externa é opcional.</p></div>
      </div>
      <div class="footer-end"><span>© {YEAR} Christian de Oliveira Rodrigues</span><span>Informação para estudo, não aconselhamento jurídico individual.</span></div>
    </div></footer>'''
    scripts=['assets/prefs.js','assets/routes.js','assets/navigation.js','assets/law-finder.js','assets/search-ui.js','assets/pwa-register.js','assets/context-glossary.js',*extra]
    if kind=='home':scripts.append('assets/legacy.js')
    page=f'''<!doctype html>
<html lang="pt-BR" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="site-base" content="{H(prefix)}">
<meta name="theme-color" content="#123d2c">
<meta name="description" content="{H(desc)}">
<meta name="author" content="{H(AUTHOR)}">
{('<meta name="robots" content="noindex,follow">' if kind in ('search','space','redirect') else '')}
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="{H(BRAND)}">
<meta property="og:type" content="website">
<meta property="og:title" content="{H(t)}">
<meta property="og:description" content="{H(desc)}">
<title>{H(t)} | {H(BRAND)}</title>
<link rel="manifest" href="{link('manifest.json')}">
<link rel="apple-touch-icon" href="{link('assets/apple-touch-icon.png')}">
<link rel="icon" href="{link('assets/icon.svg')}" type="image/svg+xml">
<link rel="icon" href="{link('assets/favicon-32.png')}" sizes="32x32" type="image/png">
<script src="{link(scripts[0])}"></script>
<link rel="stylesheet" href="{link('assets/tailwind.css')}">
<link rel="stylesheet" href="{link('assets/rawline.css')}">
<link rel="stylesheet" href="{link('assets/style.css')}">
{''.join(f'<script defer src="{link(x)}"></script>' for x in scripts[1:])}
</head>
<body data-kind="{H(kind)}" data-item="{H(item)}">
<a href="#main" class="skip">Ir ao conteúdo</a>
<header class="site-header"><div class="shell header-inner">
 <a href="{link()}" id="topo" class="identity" aria-label="{H(BRAND)}: início"><img src="{link('assets/brand-mark.svg')}" alt="" width="41" height="41"><span>{H(BRAND)}</span></a>
 <div class="header-controls"><button type="button" class="action menu-toggle" id="mobile-menu" aria-controls="navigation-panel" aria-expanded="false" hidden>{icon('list')}<span>Explorar</span></button></div>
 {theme_button}
 <div class="search-wrap">
  <form action="{link('busca/index.html')}" id="search-form" role="search" autocomplete="off" data-js-only>
   <label class="sr-only" for="query">Pesquisar uma pergunta, um termo ou um artigo</label>
   <input id="query" type="search" required minlength="3" placeholder="Busque uma lei, um direito ou uma dúvida…" enterkeyhint="search" aria-describedby="search-tip">
   <button type="button" id="search-options-toggle" class="ld-search-options-toggle" aria-label="Opções de pesquisa" aria-controls="search-options" aria-expanded="false" title="Opções de pesquisa">{icon('sliders')}</button>
   <button class="search-submit" aria-label="Pesquisar" title="Pesquisar" type="submit">{icon('search')}</button>
  </form>
  <span id="search-tip" class="sr-only">Digite três letras ou números. Use as setas para escolher uma sugestão ou Enter para pesquisar. Você também pode enviar a pergunta ao assistente.</span>
  <div id="suggest-pop" class="suggest-pop" hidden><p id="suggest-title">Sugestões do acervo</p><div id="suggest-list" role="listbox" aria-labelledby="suggest-title" hidden></div><p class="suggest-empty" id="suggest-message" hidden></p><div class="ld-suggest-actions"><button type="button" id="search-all">Ver todos os resultados</button><button type="button" id="search-ask-ai">Perguntar à IA</button></div></div>
  <section id="search-options" class="ld-search-options" hidden aria-labelledby="search-options-title">
   <div class="ld-search-options-head"><h2 id="search-options-title">Como deseja consultar?</h2><button type="button" id="search-options-close" aria-label="Fechar opções de pesquisa">Fechar</button></div>
   <div class="ld-search-modes"><button type="button" id="search-free-mode">Pesquisar termo ou pergunta</button><a href="{link('busca/index.html#query-editor')}">Pesquisa avançada e revisão</a><a href="{link('assistente/index.html')}">Conversar com a IA</a></div>
   <details id="header-long-study"><summary>Escrever pergunta longa</summary><form id="header-long-form"><label for="header-long-query">Pergunta ou assuntos</label><textarea id="header-long-query" rows="3" minlength="3" maxlength="4000" required></textarea><p class="ld-search-hint">Até 720 caracteres por pergunta. Textos maiores serão abertos para divisão e revisão.</p><button type="submit" class="primary">Pesquisar texto</button><p id="header-long-status" role="status"></p></form></details>
   <details id="header-guided-study"><summary>Consulta guiada</summary><p>Escolha um assunto e uma necessidade, sem interpretar uma pergunta.</p><form id="header-guided-form"><div><label for="header-guided-object">Assunto</label><select id="header-guided-object" required></select></div><div><label for="header-guided-action">Necessidade</label><select id="header-guided-action" required></select></div><button class="primary" type="submit" disabled>Consultar leitura</button></form><p id="header-guided-status" role="status"></p><div id="header-guided-result" aria-live="polite"></div><a href="{link('busca/index.html#guided-study')}">Abrir consulta guiada completa</a></details>
   <div class="ld-search-mode-footer">{a('temas/index.html','Todos os temas')}{a('legislacao/index.html','Localizar uma lei')}{a('glossario/index.html','Buscar um termo')}</div>
  </section>
  <a id="search-fallback" class="search-fallback" href="{link('temas/index.html')}">Consultar temas</a>
  <div class="sr-only" role="status" aria-live="polite" id="suggest-status"></div>
 </div>
 <nav class="direct-nav col-span-full flex-wrap items-center gap-x-2 border-t border-solid border-white/20 pt-1 text-sm" aria-label="Destinos principais">{direct}</nav>
</div>
<div class="subbar" id="navigation-panel"><div class="shell sub-inner">
 <nav class="main-nav" id="main-nav" aria-label="Navegação principal">{tasks}</nav>
 <div class="nav-secondary"><a href="{link('sobre/index.html#instalar')}">Como instalar</a><div class="preferences" role="group" aria-label="Preferências do site">{actions}</div></div>
 <p class="ios-tip" id="install-ios" hidden>No iPhone ou iPad, abra no Safari e use Compartilhar → Adicionar à Tela de Início.</p>
</div></div></header>
<main class="shell main-content" id="main" tabindex="-1">{body}</main>
{footer}
<button type="button" class="back-top" id="back-top" aria-label="Voltar ao topo" title="Voltar ao topo" hidden>{icon('up')}</button>
<div id="toast" role="status" aria-live="polite"></div>
<dialog id="note-dialog" aria-labelledby="note-title"><form method="dialog"><h2 id="note-title">Anotação local</h2><label for="note-value">Sua anotação</label><textarea id="note-value" maxlength="5000" rows="5" aria-describedby="note-help"></textarea><p id="note-help">Use dados fictícios. Para apagar, deixe o campo em branco e salve.</p><p id="note-error" role="alert"></p><div class="toolbar"><button class="primary" value="save">Salvar</button><button value="cancel">Cancelar</button></div></form></dialog>
</body></html>
'''
    path=ROOT/rel
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(page,encoding='utf-8',newline='\n')
    PAGESET.add(rel)
static_actions=('assets/workspace.js','data/knowledge-compact.js','assets/portfolio.js','assets/actions.js')
live=('assets/legal-refs.js','data/knowledge.js','assets/workspace.js','assets/portfolio.js','assets/actions.js','assets/interactive.js')
compact_live=tuple('data/knowledge-compact.js' if item=='data/knowledge.js' else item for item in live)
tool_deps={**{t:('assets/simulation-rules.js',) for t in ('multas','prazos','custos')},'casos':('assets/case-rules.js','assets/case-flow.js'),'acervo':('assets/inventory.js',),'mapa-dados':('assets/data-map.js',)}
# Presentation: editorial opening, then directory and learning sequence.
rel='index.html';begin(rel)
body=f'''<section class="ld-home-intro" aria-labelledby="home-title"><div class="ld-home-main"><p class="ld-home-kicker">LGPD · Privacidade · Direitos digitais</p><h1 id="home-title">A lei, em palavras comuns.</h1><p class="lead">Entenda como seus dados são usados, conheça seus direitos e encontre explicações sobre propriedade intelectual e projetos digitais.</p><form id="home-search" class="ld-home-search" data-js-only role="search"><label for="home-query">O que você quer entender?</label><div class="ld-home-search-row"><input type="search" id="home-query" required minlength="3" maxlength="720" placeholder="Ex.: Posso pedir a exclusão dos meus dados?" autocomplete="off"><button type="submit" class="primary">{icon('search')} Buscar</button></div><p id="home-search-status" role="status"></p></form><div class="ld-home-examples"><span>Experimente:</span>{a(q('Quais são meus direitos na LGPD?'),'Meus direitos')}{a(q('Qual a base legal para tratar dados?'),'Bases legais')}{a(q('Quanto custa uma patente?'),'Custos de patente')}</div><div class="ld-home-actions">{a('legislacao/index.html','Consultar a legislação','button primary')}{a('temas/index.html','Explorar os temas','ld-text-link')}</div></div><aside class="ld-home-guide"><h2 id="task-title">Por onde começar?</h2><ul><li><a href="{link('temas/lgpd/index.html')}">Entenda a LGPD</a><p>Entenda seus direitos, as bases legais e os deveres de quem trata dados.</p></li><li><a href="{link('temas/direitos-autorais/index.html')}">Criação e uso de obras</a><p>Saiba quando você precisa de autorização para usar uma obra.</p></li><li><a href="{link('ferramentas/casos/index.html')}">Estude um projeto</a><p>Identifique os direitos e cuidados jurídicos do seu projeto.</p></li></ul></aside></section>
<section class="ld-lgpd-focus" aria-labelledby="lgpd-focus"><div><p class="ld-home-kicker">Tema central</p><h2 id="lgpd-focus">Lei Geral de Proteção de Dados</h2><p>Descubra quando a lei se aplica, como exercer seus direitos e como organizar a privacidade de um projeto.</p>{a('legislacao/lgpd/index.html','Entender a LGPD','button primary')}</div><div class="ld-lgpd-paths">{card('Seus dados e seus direitos','Confirmação, acesso, correção e outros pedidos.',path_sec('lgpd/direitos'))}{card('Bases legais','Quando o tratamento é permitido.',path_sec('lgpd/base-legal'))}{card('Privacidade em projetos','Cuidados antes de publicar um site.',path_sec('lgpd/publicar-projeto'))}</div></section><section class="ld-home-library" aria-labelledby="home-library"><div class="ld-section-intro"><h2 id="home-library">Explore por assunto</h2><p>O acervo reúne explicações, dispositivos oficiais e exemplos de estudo.</p></div><div class="ld-subjects">{''.join(card(t,d,f'temas/area/{id}/index.html',i) for id,t,d,i,_ in areas)}</div></section>
<section class="ld-home-services"><div class="ld-section-intro"><h2>Da leitura à prática</h2><p>Ferramentas para estudar hipóteses e organizar seus próprios materiais.</p></div><div class="ld-directory ld-directory-wide">{card('Simuladores e ferramentas','Compare prazos, custos e situações hipotéticas.','ferramentas/index.html')}{card('Meu espaço','Salve leituras, anotações e dossiês no dispositivo.','espaco/index.html')}{card('Consulta guiada','Escolha um objeto jurídico e a necessidade de estudo.','busca/index.html#guided-study')}{card('Mapa do site','Encontre todos os recursos em um diretório.','mapa/index.html')}</div></section>
<section class="ld-home-assistant"><div class="ld-section-intro"><p>Pesquise o acervo no seu dispositivo ou tire uma dúvida com o assistente online.</p></div>{chat_box('', 'Pergunte ao assistente')}</section>'''
make(rel,NAME,'LGPD, direitos autorais, marcas, patentes e software. Consulte a lei com exemplos e fontes oficiais.',body,'home',extra=('assets/chat.js',))
rel='temas/index.html';begin(rel)
body=crumbs([('','Temas')])+head('Temas jurídicos','','Comece pelo assunto que você deseja entender. Cada tema reúne explicações, exemplos, artigos da legislação e ferramentas.')
body+='<nav class="ld-library-nav" aria-label="Acervo">'+a('legislacao/index.html','Legislação e fontes')+a('glossario/index.html','Termos jurídicos')+a('mapa/index.html','Mapa do site')+'</nav>'
body+='<div class="ld-library-index">'
for id,t,d,i,ids in areas:
    body+=f'<section class="ld-library-group"><div><h2>{a(f"temas/area/{id}/index.html",t)}</h2><p>{H(d)}</p></div><ul>'+''.join('<li>'+a(path_sec(x),P[x]['title'])+'<span>'+H(P[x]['description'])+'</span></li>' for x in ids)+'</ul></section>'
body+='</div><details class="ld-all-chapters" aria-labelledby="all-chapters"><summary id="all-chapters">Índice alfabético de capítulos</summary><ul class="chapter-directory">'+''.join('<li>'+a(path_sec(id),P[id]['title'])+'</li>' for id in sorted(P,key=lambda i:P[i]['title'].casefold()))+'</ul></details>'
make(rel,'Temas jurídicos','Consulte os temas de direito brasileiro.',body,kind='directory',active='themes')
for id,t,d,i,ids in areas:
    rel=f'temas/area/{id}/index.html';begin(rel)
    b=crumbs([('temas/index.html','Temas'),('',t)])+head(t,'Área de estudo',d)
    b+=grid(''.join(card(P[x]['title'],P[x]['description'],path_sec(x),i,f"{len(P[x]['sections'])} objetos de estudo") for x in ids))
    make(rel,t,d,b,kind='directory',active='themes')
for p in P.values():
    k=p['id']; area=chapters[k]; area_path=f'temas/area/{area[0]}/index.html'
    crumbs0=[('temas/index.html','Temas'),(area_path,area[1])]
    rel=path_sec(k);begin(rel)
    by={s['id']:s for s in p['sections']}
    assert {s for _,ids in groups[k] for s in ids.split()}==by.keys(),k
    b=crumbs(crumbs0+[('',p['title'])])+head(p['title'],p['category'],p['description'])
    b+=law_paths([k+'/'+x for x in by])
    contents=''.join(f'<li><a href="#grupo-{i}">{H(label)}</a><ul>'+''.join(f'<li><a href="#obj-{H(id)}">{H(by[id]["title"])}</a></li>' for id in ids.split())+'</ul></li>' for i,(label,ids) in enumerate(groups[k],1))
    b+='<details class="chapter-contents panel" open><summary>Sumário deste percurso</summary><nav aria-label="Sumário do percurso"><ul>'+contents+'</ul></nav></details>'
    b+='<div class="chapter-reading"><p>Leia as respostas em sequência. Abra a explicação no próprio percurso ou selecione o título para ir à página do assunto.</p><button type="button" id="chapter-details" hidden>Abrir todas as explicações</button>'
    for j,(name,ids) in enumerate(groups[k],1):
        b+=f'<section class="ld-section chapter-group" id="grupo-{j}" tabindex="-1">{headings(name)}'+''.join(chapter_item(k,by[x]) for x in ids.split())+'</section>'
    b+='</div>'+chat_box('capitulo/'+k)
    make(rel,p['title'],p['description'],b,'chapter',k,'themes',('assets/chapter.js','assets/chat.js'))
    series=[s for _,ids in groups[k] for s in ids.split()]
    for i,id in enumerate(series):
        s=by[id]; key=k+'/'+id; rel=path_sec(key);begin(rel)
        label=next(t for t,ids in groups[k] if id in ids.split())
        details=editorial_details(s)
        terms=[(j,g) for j,g in enumerate(K['glossary']) if g.get('related')==key and 'redirect' not in g]
        def term_links():
            return ''.join(term_link(j,g) for j,g in terms)
        nextprev=''.join(f'<li><span>{label0}</span>'+a(path_sec(k+'/'+series[j]),by[series[j]]['title'])+'</li>' for j,label0 in ((i-1,'Anterior'),(i+1,'Próxima leitura')) if 0<=j<len(series))
        review=s.get('review')
        provenance=(f'<p class="review-note">Conferência de fontes: {H(review["checked"])}. {H(review["status"])}</p>' if review else '')
        toc_links=[('resposta','Resposta rápida'),('detalhe','Aprofundamento'),('exemplo','Exemplo'),('fontes','Fontes oficiais')]
        toc_links_html=''.join(f'<li><a href="#{H(id0)}">{H(title)}</a></li>' for id0,title in toc_links[:3]+[(b['id'],b['title']) for b in s.get('blocks',[])]+toc_links[3:])
        toc=f'<details class="section-index panel" open><summary>Nesta página</summary><nav aria-label="Nesta página"><ul>{toc_links_html}</ul></nav></details>'
        study_link=chip('ferramentas/casos/index.html#'+urlencode({'assunto':key}),'Estudar num dossiê')
        content=f'''<article class="reading ld-legal-reading min-w-0" aria-labelledby="resposta"><h2 class="summary-label" id="resposta" tabindex="-1">Resposta rápida</h2><p class="answer-lead">{H(s['summary'])}</p>
           {law_paths([key])}{f'<section class="ld-inline-terms"><h2>Termos desta leitura</h2><div class="chips">{term_links()}</div></section>' if terms else ''}<section class="reading-detail"><h2 id="detalhe" tabindex="-1">Entenda a regra em detalhe</h2>{details}</section>
           <section class="example"><h2 id="exemplo" tabindex="-1">Exemplo</h2><p>{H(s['example'])}</p></section>
           <p class="study-entry" data-js-only>{study_link}</p>
           <section class="source-panel"><h2 id="fontes" tabindex="-1">Fontes oficiais</h2>{provenance}{refs(s['refs'])}</section>
           <div class="toolbar" data-js-only><button type="button" data-save="{H('biblioteca/'+key)}" aria-pressed="false">{icon("bookmark")}<span>Salvar trecho</span></button><button type="button" data-note="{H(k)}">{icon("note")}<span>Anotar no capítulo</span></button><button type="button" data-copy="{H('biblioteca/'+key)}">{icon("link")}<span>Copiar link</span></button><button type="button" data-print>{icon("print")}<span>Imprimir</span></button></div>{tools_for_topics([key])}</article>'''
        aside=f'''<aside class="reading-aside ld-related"><div><h2>Leia também</h2><ul>{''.join('<li>'+section_link(x)+'</li>' for x in s.get('related',[]))}</ul></div><nav class="ld-reading-next" aria-label="Continuar no capítulo"><h2>Continue no capítulo</h2><ul>{nextprev}</ul><p>{a(path_sec(k),'Ver todos os assuntos deste capítulo')}</p></nav></aside>'''
        b=crumbs(crumbs0+[(path_sec(k),p['title']),('',s['title'])])+head(s['title'],label)+f'<div class="reading-grid">{toc}<div class="ld-reading-column">{content}{aside}{chat_box(key)}</div></div>'
        make(rel,s['title'],s['summary'],b,'topic',key,'themes',(*static_actions,'assets/chat.js'))
rel='glossario/index.html';begin(rel)
b=crumbs([('','Glossário')])+head('Glossário jurídico','Termos','Consulte a definição ou abra a seção que usa o termo em um caso.')
terms=sorted([(i,g) for i,g in enumerate(K['glossary']) if 'redirect' not in g],key=lambda x:x[1]['term'].casefold())
b+=filter_controls('Filtrar termos','Ex.: anuidade')+'<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" id="filtered-cards">'
b+=''.join(f'<div id="termo-{i}" class="filter-item" data-filter-text="{H(g["term"]+" "+g["definition"])}">{term_aliases(i)}{term_link(i,g)}<p class="ld-term-brief">{H(g["definition"])}</p></div>' for i,g in terms)+'</div>'
make(rel,'Glossário jurídico','Consulte termos jurídicos em linguagem simples.',b,'filter',active='gloss',extra=('assets/filter.js',))
for i,g in enumerate(K['glossary']):
    rel=f'glossario/{i}/index.html';begin(rel)
    if 'redirect' in g:
      target=g['redirect']; term=K['glossary'][target]
      b=crumbs([('glossario/index.html','Glossário'),('',term['term'])])+head(term['term'],'Glossário',term['definition'])+'<div class="panel">'+a(f'glossario/{target}/index.html','Abrir a entrada atual')+'</div>'
      make(rel,term['term'],term['definition'],b,'redirect',f'glossario/{target}',active='gloss',extra=('assets/legacy.js',))
    else:
      b=crumbs([('glossario/index.html','Glossário'),('',g['term'])])+head(g['term'],'Glossário',g['definition'])
      b+='<div class="reading panel"><h2>Veja o termo em uso</h2><p>'+section_link(g['related'])+'</p><h2>Fontes oficiais</h2>'+refs(g['refs'])+'</div>'
      make(rel,g['term'],g['definition'],b,active='gloss')
rel='legislacao/index.html';begin(rel)
b=crumbs([('','Legislação')])+head('Legislação e fontes','','Encontre uma norma pelo nome ou número. Abra sua explicação para estudar os dispositivos ou consulte a publicação oficial.')
kinds={'lei':'Leis e emendas','ato':'Regulamentos e outros atos','decisao':'Decisões judiciais','guia':'Guias, serviços e materiais','consulta':'Consultas e propostas'}
variants={'lgpd_camara':'lgpd','autor_camara':'autor','soft_camara':'soft','pi_camara':'pi','of_ecad_24':'ecad','of_eca_24':'eca','of_mci_24':'mci','of_lai_24':'lai','of_hd_24':'hd','of_ec115_24':'ec115','of_cdc_24':'cdc','of_loja_24':'loja','cp_senado_lei':'cp','anpd_dosi_mj':'dosi','anpd_guia_legitimo':'anpd_legitimo'}
variants={k:v for k,v in variants.items() if k in K['sources'] and v in K['sources']}
# The guide itself and its launch news are related, not two editions of a law.
variants.pop('anpd_guia_legitimo',None)
TOPIC_NAMES={p['id']:p['title'] for p in P.values()}
def source_topics(id):
    canonical=variants.get(id,id)
    family={canonical,*[k for k,v in variants.items() if v==canonical]}
    return sorted({key.split('/')[0] for sid in family for key,_ in source_sections(sid)} | {p['topic'].split('/')[0] for p in LAW_EDITORIAL.get(canonical,{}).get('points',[])})
def family_profile(id):return LAW_EDITORIAL.get(variants.get(id,id))
def source_row(id,s,variant=False):
    canonical=variants.get(id,id); main=K['sources'][canonical];t=source_kind(canonical,main);organ=source_organ(s['url']);profile=family_profile(id)
    context={'mci_stf':'Marco Civil da Internet','mci_stf_tema533':'Marco Civil da Internet','pat_stf':'LPI propriedade industrial','lgpd_camara':'LGPD'}.get(id,'')
    topics=source_topics(id); topic_text=' '.join(TOPIC_NAMES[k] for k in topics)
    aliases=profile['aliases'] if profile else ''
    reader=id in L or source_kind(id,s) in ('lei','ato','decisao')
    title=profile['title'] if profile and not variant else s['title']
    caption=s['title'] if title!=s['title'] else ''
    primary_topic=profile['points'][0]['topic'].split('/')[0] if profile else (topics[0] if len(topics)==1 else '')
    topic_label=TOPIC_NAMES.get(primary_topic) or (' · '.join(TOPIC_NAMES[k] for k in topics) if topics else 'Referência geral')
    heading=H(title) if reader else ext(s['url'],title)
    metadata=f'{organ} · {s["status"]}'
    action=(a(f'legislacao/{id}/index.html','Ler resumo e explicação','button ld-law-cta')+ext(s['url'],'Texto oficial')) if reader else ''
    return f'<article class="filter-item source-tile {"ld-source-variant" if variant else ""}" id="fonte-{H(id)}" data-kind="{t}" data-canonical="{H(canonical)}" data-topics="{H(" ".join(topics))}" data-filter-text="{H(s["title"]+" "+s["status"]+" "+organ+" "+kinds[t]+" "+context+" "+aliases+" "+topic_text)}"><div><h3>{heading}</h3>{f"<p class=ld-source-number>{H(caption)}</p>" if caption else ""}<p class="ld-source-meta">{H(metadata)}</p><p class="ld-source-topic">{H(topic_label)}</p></div>{f"<div class=ld-source-links>{action}</div>" if action else ""}</article>'
# An index of the major acts is navigation, not a second source list.
b+='<div class="ld-catalog"><nav class="ld-catalog-quick" aria-label="Normas principais"><h2>Normas principais</h2><ul>'+''.join(f'<li><a href="#fonte-{H(id)}">{H(LAW_EDITORIAL[id]["title"])}</a></li>' for id in ('lgpd','soft','autor','pi','ecad','lgpd_15352'))+'</ul></nav>'
b+=filter_controls('Nome, sigla ou número','Ex.: LGPD ou 9.609/1998',kinds.items(),[*TOPIC_NAMES.items(),('geral','Referências gerais')])
b+='<div id="filtered-cards" class="ld-source-groups">'
for typ,label in kinds.items():
    rows=[(id,v) for id,v in K['sources'].items() if source_kind(id,v)==typ and id not in variants]
    b+=f'<details class="ld-source-group" data-filter-group {"open" if typ=="lei" else ""}><summary>{H(label)} <span>{len(rows)} entradas principais</span></summary><div class="ld-source-list">'
    for id,v in sorted(rows,key=lambda x:x[1]['title'].casefold()):
        b+=f'<div class="ld-source-family" data-source-family="{H(id)}">'+source_row(id,v)
        copies=[k for k,val in variants.items() if val==id]
        if copies:b+='<details class="ld-source-editions" data-filter-group><summary>Publicações alternativas ('+str(len(copies))+')</summary>'+''.join(source_row(k,K['sources'][k],True) for k in copies)+'</details>'
        b+='</div>'
    b+='</div></details>'
b+='</div><p class="ld-catalog-end">As publicações alternativas preservam seus endereços anteriores. As indicações de revisão descrevem o estado do acervo. Consulte a publicação oficial para conferir a redação vigente.</p></div>'
make(rel,'Legislação e fontes','Leis, regulamentos, guias e canais oficiais do Brasil.',b,'filter',active='laws',extra=('assets/filter.js',))
for id,s in [(i,v) for i,v in K['sources'].items() if i in L or source_kind(i,v) in ('lei','ato','decisao')]:
    rel=f'legislacao/{id}/index.html';begin(rel)
    b=crumbs([('legislacao/index.html','Legislação'),('',s['title'])])+head(s['title'],'Legislação explicada','Use a fonte oficial para conferir a redação vigente.')
    observation=K['sourceReview'].get(id,{})
    status='<p role="note"><strong>Conferência:</strong> '+H(observation['basis'])+'</p>' if isinstance(observation,dict) and observation.get('basis') else ''
    if observation=='changed' or (isinstance(observation,dict) and observation.get('state')=='changed'):
        status+='<p role="note"><strong>Revisão pendente:</strong> fonte alterada desde a captura.</p>'

    linked=source_sections(id)
    canonical_id=variants.get(id,id)
    if canonical_id!=id:
        linked=list(dict(source_sections(canonical_id)+linked).items())
    profile=family_profile(id)
    note=LAW_NOTES.get(canonical_id)
    # Alternative publications have their original route; send readers to the canonical overview.
    canonical=variants.get(id)
    links=[('resumo-lei','Resumo'),('leituras-lei','Leituras relacionadas'),('fonte-oficial','Fonte e revisão')]
    if profile:links.insert(1,('pontos-lei','Pontos de atenção'));links.insert(2,('exemplo-lei','Exemplo e limites'))
    if profile and profile.get('relations'):links.insert(-1,('normas-relacionadas','Leis relacionadas'))
    if note:links.insert(1,('normas-relacionadas','Norma relacionada'))
    if profile and profile.get('timeline'):links.insert(2,('atualizacoes-lei','Marcos e atualizações'))
    if id in L:links.append(('leitor-lei','Consultar artigos'))
    terms=[(j,g) for j,g in enumerate(K['glossary']) if g.get('related') in {key for key,_ in linked} and 'redirect' not in g]
    if terms:links.insert(-1,('termos-lei','Termos relacionados'))
    toc='<details class="section-index panel" open><summary>Nesta página</summary><nav aria-label="Nesta página"><ul>'+''.join(f'<li><a href="#{anchor}">{H(label)}</a></li>' for anchor,label in links)+'</ul></nav></details>'
    body='<article class="reading ld-law-reading"><section id="resumo-lei" tabindex="-1"><h2>Resumo em palavras comuns</h2>'
    if profile:
        body+=f'<p class="answer-lead">{H(profile["summary"])}</p>'
        if canonical:body+='<p>Esta publicação é uma versão alternativa; '+a(f'legislacao/{canonical}/index.html','ver explicação principal')+'. Os dispositivos comentados remetem à norma principal.</p>'
    elif canonical and canonical in LAW_EDITORIAL:
        body+='<p>Esta é uma publicação alternativa. A explicação principal está em '+a(f'legislacao/{canonical}/index.html',LAW_EDITORIAL[canonical]['title'])+'.</p>'
    elif note:
        body+='<h3>'+H(note['title'])+'</h3><p class="answer-lead">'+H(note['text'])+'</p><p>'+section_link(note['topic'])+'</p>'
    elif linked:
        body+='<p class="answer-lead">'+H(linked[0][1]['summary'])+'</p><p class="muted">Resumo do assunto relacionado, baseado no acervo existente; não é uma revisão integral desta fonte.</p>'
    else:body+='<p>A explicação desta fonte ainda está em revisão. Consulte a publicação oficial.</p>'
    if source_topics(id):body+='<p class="ld-source-topic">Assuntos: '+H(' · '.join(TOPIC_NAMES[k] for k in source_topics(id)))+'</p>'
    body+='</section>'
    if profile:
        body+='<section id="pontos-lei" tabindex="-1"><h2>O que você precisa saber</h2>'
        for point in profile['points']:
            body+='<section class="ld-law-point"><h3>'+H(point['title'])+'</h3><p>'+H(point['text'])+'</p>'+refs([{'source':canonical_id,'article':n} for n in point['articles']],False)+ '<p class="ld-point-link">'+section_link(point['topic'])+'</p></section>'
        body+='</section><section id="exemplo-lei" tabindex="-1"><h2>Exemplo de estudo</h2><p>'+H(profile['example'])+'</p><h3>Limites</h3><p>'+H(profile['limit'])+'</p></section>'
    if profile and profile.get('timeline'):
        body+='<section id="atualizacoes-lei" tabindex="-1"><h2>Marcos e atualizações</h2><ol class="ld-law-timeline">'+''.join('<li><strong>'+H(event['date'])+'</strong><p>'+H(event['text'])+' '+(a('legislacao/'+event['source']+'/index.html','Ver norma') if event.get('source') else ext(event['url'],'Ver publicação oficial'))+'</p></li>' for event in profile['timeline'])+'</ol><p class="muted">Marcos selecionados, não histórico integral de alterações. Confira o texto consolidado.</p></section>'
    if profile and profile.get('relations'):
        body+='<section id="normas-relacionadas" tabindex="-1"><h2>Como esta lei se conecta a outras normas</h2><ul class="ld-law-network">'+''.join('<li>'+a('legislacao/'+r['source']+'/index.html',K['sources'][r['source']]['title'])+'<p>'+H(r['reason'])+'</p></li>' for r in profile['relations'] if r['source'] in K['sources'])+'</ul></section>'
    if note:body+='<section id="normas-relacionadas" tabindex="-1"><h2>Norma relacionada</h2><p>'+a('legislacao/'+note['related']+'/index.html','Ler resumo: '+K['sources'][note['related']]['title'],'button ld-law-cta')+'</p></section>'
    body+='<section id="leituras-lei" tabindex="-1"><h2>Leituras relacionadas</h2>'
    if linked:
        # Group by chapter and expose the most relevant title first; avoid duplicating the main legal explanation.
        for chapter in P:
            entries=[(key,sec) for key,sec in linked if key.split('/')[0]==chapter]
            if entries:
                body+=f'<details class="ld-law-chapter" {"open" if not profile and len(linked)<=4 else ""}><summary>{H(P[chapter]["title"])} ({len(entries)})</summary><ul>' + ''.join('<li>'+section_link(key)+'<p>'+H(sec['summary'])+'</p></li>' for key,sec in entries)+'</ul></details>'
    else:body+='<p>Nenhuma leitura específica vinculada ao registro. '+a('temas/index.html','Explore os temas')+'.</p>'
    body+='</section>'
    if profile:body+='<details class="ld-law-practice"><summary>Pratique: o que verificar no exemplo?</summary><p>'+H(profile["example"])+'</p><p><strong>Confira:</strong> '+H(profile["limit"])+'</p></details>'
    elif linked:body+='<details class="ld-law-practice"><summary>Veja um exemplo do assunto relacionado</summary><p>'+H(linked[0][1]['example'])+'</p><p>'+section_link(linked[0][0])+' · A aplicação da norma deve ser conferida na fonte oficial.</p></details>'
    if terms:body+='<section id="termos-lei" tabindex="-1"><h2>Termos relacionados</h2><div class="chips">'+''.join(term_link(j,g) for j,g in terms)+'</div></section>'
    body+='<section id="fonte-oficial" class="ld-law-source" tabindex="-1"><h2>Fonte oficial e revisão</h2><p>'+ext(s['url'],'Abrir publicação oficial')+'</p><p>Estado do acervo: '+H(s['status'])+'.</p>'
    if profile:body+='<p>Recorte conferido em '+H(profile['checked'])+'. '+H(profile['review'])+' '+ext(profile['verified_url'],'Texto usado para a conferência')+'</p>'
    body+=status+('<p>A cópia de estudo é provisória. Pode conter redação histórica, vetos, omissões ou erros de extração. A data do aplicativo não comprova a vigência.</p>' if id in L else '<p>Esta página reúne leituras do acervo, não uma transcrição nem confirmação da redação vigente.</p>')+'</section>'
    body+='</article>'
    # A direct ?art= link must open the reader without making a visitor search through the overview.
    reader=('<section id="leitor-lei" class="ld-law-reader" tabindex="-1"><h2>Consultar artigos na cópia de estudo</h2><p>Localize um artigo pelo número. Para decisões, confira a redação oficial.</p><button type="button" class="primary" id="load-law-reader" data-js-only>Consultar artigos</button><p id="law-reader-status" role="status"></p><div id="tool-content"></div><noscript>O leitor da cópia exige JavaScript. Use a publicação oficial acima.</noscript></section>' if id in L else '')
    if canonical and canonical in LAW_EDITORIAL:reader='<p class="ld-canonical-return">'+a(f'legislacao/{canonical}/index.html','Voltar à explicação principal')+'</p>'+reader
    b+=f'<div class="reading-grid ld-law-grid">{toc}<div class="ld-law-column">{body}{reader}{tools_for_topics([key for key,_ in linked]+([point["topic"] for point in profile["points"]] if profile else []))}{chat_box("legislacao/"+canonical_id)}</div></div>'
    make(rel,s['title'],'Entenda a norma, seus principais assuntos e as fontes oficiais.',b,'law' if id in L else 'source',id,'laws',('assets/law-reader.js','assets/chat.js') if id in L else ('assets/chat.js',))
tool_preview={'casos':'Escolha um projeto fictício, identifique seus ativos e organize os próximos passos.','comparar':'Selecione modalidades de proteção e compare seus requisitos.','multas':'Escolha a hipótese, informe os valores e confira o cálculo e seus limites.','prazos':'Escolha o tipo de direito e a data de referência.','custos':'Inclua serviços e valores consultados nas tabelas oficiais.','violacao':'Organize fatos hipotéticos e documentos que precisa conferir.','acervo':'Liste conteúdos, origem, licença e forma de utilização.','mapa-dados':'Identifique finalidade, dados tratados e retenção.'}
rel='ferramentas/index.html';begin(rel)
b=crumbs([('','Ferramentas')])+head('Ferramentas práticas','Aplicar','Use as ferramentas para estudar um projeto ou conferir como a lei organiza prazos e consequências.')
tool_groups=[('Planejar e organizar',['acervo','casos','mapa-dados']),('Calcular e comparar',['custos','prazos','comparar','multas']),('Investigar uma situação',['violacao'])]
cta={'acervo':'Montar inventário','casos':'Estudar um projeto','mapa-dados':'Mapear dados','custos':'Somar custos','prazos':'Calcular prazo','comparar':'Comparar proteções','multas':'Simular hipóteses','violacao':'Organizar evidências'}
by_tool={id:(t,d,i) for id,t,d,i in tools}
for label,ids in tool_groups:
    b+='<section class="ld-service-group"><h2>'+H(label)+'</h2><div class="ld-service-list">'
    for id in ids:
        t,d,i=by_tool[id]
        b+='<article><div><h3>'+H(t)+'</h3><p>'+H(d)+'</p><small>'+H(tool_preview[id])+'</small></div>'+a(f'ferramentas/{id}/index.html',cta[id],'button ld-tool-cta')+'</article>'
    b+='</div></section>'
make(rel,'Ferramentas','Estudos de caso, prazos, registros e simuladores.',b,kind='directory',active='tools')
for id,t,d,i in tools:
    rel=f'ferramentas/{id}/index.html';begin(rel)
    b=crumbs([('ferramentas/index.html','Ferramentas'),('',t)])+head(t,'Ferramenta',d)+'<div id="tool-content" class="min-w-0"></div><noscript>Ative o JavaScript para usar os controles interativos.</noscript>'
    b+='<section class="ld-section ld-tool-related"><h2>Leituras e legislação relacionadas</h2><ul>'+''.join('<li>'+a(path_sec(k),P[k]['title'])+'</li>' for k,ts in topic_tools.items() if id in ts)+'</ul>'+law_paths([key for key in F if id in topic_tools.get(key.split('/')[0],[])])+'</section>'
    runtime=compact_live[:-1] if id=='casos' else compact_live
    make(rel,t,d,b,'tool',id,'tools',(*tool_deps.get(id,()),*runtime,*(['assets/revisao-v24.js'] if id in ('multas','prazos') else [])))
rel='espaco/index.html';begin(rel)
b=crumbs([('','Meu espaço')])+head('Meu espaço','Dados no dispositivo','Favoritos, notas, dossiês e operações de tratamento salvos neste navegador.')+'<div id="tool-content"></div><noscript>Ative o JavaScript para acessar seu espaço.</noscript>'
make(rel,'Meu espaço','Consulte e exporte o que salvou neste navegador.',b+'<details class="panel" id="space-help"><summary>Como começar a usar Meu espaço</summary><p>Abra um trecho de estudo e use Salvar trecho ou Anotar no capítulo. Nas ferramentas, selecione um dossiê para organizar o projeto. Exporte seu backup para preservar dados.</p></details>','space',active='space',extra=(*compact_live,'assets/space-help.js'))
rel='busca/index.html';begin(rel)
b=crumbs([('','Pesquisa')])+head('Pesquisa jurídica','Pesquisa local','Use uma frase, um termo ou um artigo com o nome da lei. Você pode reunir várias perguntas em até 720 caracteres. Não inclua números de documentos ou dados de outras pessoas.')
b+='<nav class="ld-library-nav" aria-label="Modalidades de consulta"><a href="#query-editor" data-js-only>Pesquisa livre</a><a href="#guided-study" data-js-only>Consulta guiada</a>'+a('assistente/index.html','Assistente IA (online)')+'</nav>'
b+='<details id="query-editor" class="query-editor panel" hidden><summary>Escrever ou editar pergunta</summary><form id="query-editor-form" autocomplete="off"><label for="query-edit">Pergunta ou assuntos</label><textarea id="query-edit" rows="4" aria-describedby="query-count query-editor-help" required></textarea><p id="query-editor-help">Divida perguntas maiores. Evite colocar CPF, endereço, protocolo ou outros dados identificáveis aqui.</p><p id="query-count" role="status"></p><button type="submit">Pesquisar</button></form></details>'
b+='<div id="query-overview" hidden></div><div class="research-controls toolbar" id="research-controls" hidden><label for="search-category">Filtrar por tema</label><select id="search-category"><option value="">Todos os temas</option></select><button type="button" id="answer-toggle" aria-expanded="false" aria-controls="answer-box">Abrir tira-dúvidas</button></div><div id="answer-box" hidden></div><p id="results-info" aria-live="polite"></p><div id="search-results" class="search-results"></div><noscript>Ative o JavaScript para pesquisar. Consulte o <a href="../temas/index.html">índice de temas</a> sem JavaScript.</noscript>'
b+='<details class="panel ld-guided" id="guided-study" data-js-only><summary class="min-h-11">Consulta guiada experimental</summary><p>Escolha um objeto e uma necessidade de estudo. Não informe dados pessoais ou de processos. A seleção abre trechos do acervo sem interpretar uma pergunta. Casos concretos e condições adicionais exigem outra leitura.</p><form class="grid gap-3 sm:grid-cols-2"><div class="min-w-0"><label for="guided-object">Objeto jurídico</label><select id="guided-object" required></select></div><div class="min-w-0"><label for="guided-action">Necessidade</label><select id="guided-action" required></select></div><div class="col-span-full"><button class="primary" type="submit">Consultar leitura</button></div></form><div id="guided-result" class="min-w-0 mt-4" aria-live="polite"></div></details>'
b+='<div class="research-alternatives panel border-s-4 border-gold"><p><strong>Outros caminhos para consultar:</strong> a pesquisa automática é experimental e pode omitir objetivos ou selecionar uma leitura inadequada.</p><div class="chips">'+a('temas/index.html','Temas','chip')+a('legislacao/index.html','Legislação','chip')+a('glossario/index.html','Glossário','chip')+'</div></div>'
make(rel,'Pesquisa','Resultados de perguntas, termos e artigos.',b,'search',active='search',extra=('assets/legal-refs.js','data/knowledge.js','data/guided-units.js','assets/guided.js','assets/query-page.js'))
rel='sobre/index.html';begin(rel)
b=crumbs([('','Sobre')])+head('Sobre a plataforma','Lei Direta','Uma porta de entrada para consultar e entender o direito brasileiro, com links para conferir cada explicação.')
b+='''<article class="reading panel"><h2>Como o conteúdo é organizado</h2><p>O conteúdo parte da LGPD, das orientações da ANPD e dos serviços do INPI. Os capítulos reúnem objetos de estudo; cada objeto tem uma página e aponta para seus dispositivos. As cópias no leitor são material de estudo, sujeito a diferenças em relação ao texto oficial.</p>
<h2>Como as fontes são conferidas</h2><p>Os links podem levar ao texto oficial inteiro quando não há âncora cadastrada para o artigo. Um link com histórico de redações não confirma o que está vigente. Quando uma diferença entre capturas exigir nova conferência, o material fica sinalizado até revisão. Não use a data da versão do site como data de conferência do dispositivo.</p>
<h2>Como funciona a pesquisa</h2><p>A busca roda no navegador. Compara palavras, termos próximos, grafias e o sentido estatístico do texto. As sugestões aparecem a partir de três caracteres. A busca recupera respostas escritas na biblioteca; não cria pareceres nem envia sua pergunta a uma API. O assistente IA é uma modalidade separada: quando autorizado, envia a pergunta, trechos de estudo e até cinco pares anteriores ao Groq. Não envie dados pessoais ou confidenciais. O histórico do chat fica em memória nesta aba e não é salvo nos dossiês. As escolhas de autorização do assistente e de pesquisa externa são lembradas neste navegador. Se permitir pesquisa externa, a pergunta pública poderá ser encaminhada ao serviço de pesquisa configurado (Groq/Exa ou Google); não envie dados pessoais. Desmarque as opções no chat ou apague as preferências em Meu espaço para revogá-las. A revogação não exclui mensagens já enviadas ao provedor. A pesquisa convencional transfere a pergunta localmente entre páginas; links antigos podem conter o termo no fragmento do endereço. O identificador de um dossiê reaberto pode aparecer no histórico do navegador.</p>
<h2 id="instalar">Instalar o aplicativo</h2><p>Em um navegador compatível, use <strong>Instalar app</strong> quando a opção aparecer no topo. No iPhone ou iPad, abra a página no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início, se a opção estiver disponível. A instalação depende do navegador. Use HTTPS em uma hospedagem ou o servidor local do pacote.</p>
<p>Espere o rodapé informar que as páginas estão prontas para uso offline. Os links de órgãos públicos continuam precisando de internet. Dados salvos podem ser removidos pelo navegador; exporte um backup no Meu espaço.</p>
<h2>Créditos</h2><p>Christian de Oliveira Rodrigues, 2026. Ícones de interface: <a href="https://icons.getbootstrap.com/" rel="noopener noreferrer" target="_blank">Bootstrap Icons</a> (MIT). O layout usa <a href="https://tailwindcss.com/" rel="noopener noreferrer" target="_blank">Tailwind CSS</a> compilado em arquivo local.</p>
<p>Plataforma independente de informação, sem vínculo com órgãos públicos. Os simuladores não indicam pena, condenação ou indenização definitiva.</p></article>'''
make(rel,'Sobre a plataforma','Metodologia, instalação, privacidade e créditos.',b)
rel='assistente/index.html';begin(rel)
b=crumbs([('','Assistente IA')])+head('Assistente jurídico','Consulta online opcional','Estude a legislação com apoio generativo. A biblioteca local continua independente.')+chat_box('', 'Conversa')
make(rel,'Assistente IA','Tira-dúvidas educacional com Groq.',b,'assistant',active='assistant',extra=('assets/chat.js',))
rel='mapa/index.html';begin(rel)
sections_map=[('Biblioteca',[(path_sec(key),sec['title']) for key,sec in F.items()]+[(path_sec(key),p['title']) for key,p in P.items()]+[(f'temas/area/{id}/index.html',title) for id,title,_,_,_ in areas]),('Termos jurídicos (rotas de referência)',[(f'glossario/{i}/index.html',g['term']) for i,g in enumerate(K['glossary']) if 'redirect' not in g]),('Legislação',[(f'legislacao/{id}/index.html',v['title']) for id,v in K['sources'].items() if id in L or source_kind(id,v) in ('lei','ato','decisao')]),('Ferramentas',[(f'ferramentas/{id}/index.html',t) for id,t,_,_ in tools]),('Outros recursos',[('index.html','Início'),('temas/index.html','Biblioteca'),('legislacao/index.html','Catálogo de fontes'),('glossario/index.html','Consulta de termos'),('busca/index.html','Pesquisa local'),('assistente/index.html','Assistente IA'),('espaco/index.html','Meu espaço'),('sobre/index.html','Sobre')])]
b=crumbs([('','Mapa do site')])+head('Mapa do site','Navegação','Encontre um recurso por categoria e ordem alfabética.')
for label,items in sections_map:b+='<section class="ld-section"><h2>'+H(label)+'</h2><ul class="chapter-directory">'+''.join('<li>'+a(url,t)+'</li>' for url,t in sorted(items,key=lambda x:x[1].casefold()))+'</ul></section>'
make(rel,'Mapa do site','Diretório de recursos do Lei Direta.',b,kind='directory')
(ROOT/'tools'/'pages.json').write_text(json.dumps(sorted(PAGESET),indent=2)+'\n',encoding='utf-8',newline='\n')
print(f'Multipágina: {len(PAGESET)} documentos HTML')

# Lightweight direct lookup for the header, independent of the full semantic index.
quick=[]
for sid,profile in LAW_EDITORIAL.items():
    quick.append({'id':'legislacao/'+sid,'title':profile['title'],'page':K['sources'][sid]['title'],'aliases':profile['aliases']})
for sid,note in LAW_NOTES.items():
    quick.append({'id':'legislacao/'+sid,'title':K['sources'][sid]['title'],'page':note['title'],'aliases':note['title']})
(ROOT/'assets/law-finder.js').write_text('/* Generated by build_pages.py. */\n(function(g){const rows='+json.dumps(quick,ensure_ascii=False,separators=(',',':'))+';const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/\\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();const compact=s=>norm(s).replace(/ /g,"");function find(q){const n=norm(q), c=compact(q);if(c.length<3||["lei","leis","norma","normas"].includes(n))return [];const numeric=/^(?:lei\\s*)?[0-9][0-9./ -]*$/i.test(q.trim());const digits=q.replace(/[^0-9]/g,"");return rows.map(r=>{const title=norm(r.title),page=norm(r.page),alias=norm(r.aliases),both=r.title+" "+r.page+" "+r.aliases;const nums=both.match(/\\d[\\d.]*\\/\\d{4}|\\b\\d{4,}\\b/g)||[];const preferred={"lei felca":"ecad","felca":"ecad","eca digital":"ecad","estatuto digital da crianca e do adolescente":"ecad","eca":"eca","lgpd":"lgpd","lai":"lai","lpi":"pi","cdc":"cdc","marco civil":"mci","lei do software":"soft","lei de direitos autorais":"autor"};const score=preferred[n]===r.id.split("/")[1]?300:numeric?(nums.some(x=>x.replace(/[^0-9]/g,"").startsWith(digits))?120:0):title===n||page===n?110:alias.split(" ").includes(n)?100:title.startsWith(n)||page.startsWith(n)?90:(title.includes(n)||page.includes(n)||alias.includes(n))?70:0;return {r,score};}).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.r.title.localeCompare(b.r.title,"pt-BR")).slice(0,5).map(x=>x.r);}const direct=q=>/^(?:lei\\s*)?[0-9][0-9./ -]*$/i.test(q.trim())||["lgpd","eca","eca digital","lei felca","felca","lai","lpi","cdc","marco civil","lei do software","lei de direitos autorais","estatuto digital da crianca e do adolescente"].includes(norm(q));g.LawFinder=Object.freeze({find,direct});if(typeof module!=="undefined")module.exports=g.LawFinder;})(typeof window!=="undefined"?window:globalThis);\n',encoding='utf-8',newline='\n')
