"""Inventory and observe curated official sources; never rewrite the corpus."""
import argparse, json, re, hashlib, zipfile
from datetime import datetime,timezone
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,urldefrag
from urllib.request import build_opener,HTTPRedirectHandler,Request
from concurrent.futures import ThreadPoolExecutor
from legal_refs import clean
ROOT=Path(__file__).resolve().parents[1]
LOAD=lambda p:json.loads(p.read_text(encoding='utf-8'))
D=LOAD(ROOT/'data/knowledge.json')
if (ROOT/'data/tariff-sources.json').is_file(): D['sources'].update(LOAD(ROOT/'data/tariff-sources.json'))
LEGAL=LOAD(ROOT/'data/laws.json')
SUM=lambda payload:hashlib.sha256(payload).hexdigest()
LIMIT=8*1024*1024
class FragmentScanner(HTMLParser):
    def __init__(self):super().__init__();self.anchors=set()
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if v and (k=='id' or k=='name' and tag=='a'):self.anchors.add(v)
def scan(raw):
    head=raw[:2048].lower()
    enc='utf-8' if raw.startswith(b'\xef\xbb\xbf') or b'utf-8' in head else 'windows-1252'
    try:text=raw.decode(enc)
    except UnicodeDecodeError:text=raw.decode(enc,errors='replace')
    p=FragmentScanner();p.feed(text)
    return p.anchors
def key(u): return urldefrag(u)[0].lower()
class Official(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,hdrs,newurl):
        if not clean(newurl):raise ValueError('Redirect para fora dos domínios oficiais.')
        return super().redirect_request(req,fp,code,msg,hdrs,newurl)
def live(job):
    u,fragments=job
    o=dict(origin=u,status='NOT_TESTED',checked=None,final=None,http=None,bodySha256=None,fragments={})
    if not clean(u):return o
    o['checked']=datetime.now(timezone.utc).isoformat(timespec='seconds')
    try:
        r=build_opener(Official()).open(Request(u,headers={'User-Agent':'Lei-Direta-source-check/2.2 (documentos oficiais)'}),timeout=5)
        with r:
            raw=r.read(LIMIT+1)
            o.update(final=r.geturl(),http=r.status)
            if len(raw)>LIMIT:raise ValueError('Resposta acima do orçamento para inspeção.')
            o['bodySha256']=SUM(raw)
            ishtml=(r.headers.get_content_type() in ('text/html','application/xhtml+xml'))
            p=scan(raw) if ishtml else None
            o['fragments']={a:(a in p if p is not None else None) for a in fragments}
            o['status']='HTML_OBSERVED' if ishtml else 'NON_HTML_OBSERVED'
            o['content_type']=r.headers.get_content_type()
    except Exception as e:
        o.update(status='FETCH_UNAVAILABLE',http=getattr(e,'code',None),error=type(e).__name__)
    return o
def publisher(u):
    p=urlsplit(u); host=p.hostname or ''
    for domain,name in [('planalto.gov.br','Presidência da República / Planalto'),('camara.leg.br','Câmara dos Deputados'),('senado.leg.br','Senado Federal'),
       ('in.gov.br','Imprensa Nacional / DOU'),('inpi.gov.br','INPI'),('mj.gov.br','Ministério da Justiça e Segurança Pública'),
       ('stf.jus.br','STF'),('tjpr.jus.br','TJPR'),('bn.gov.br','Biblioteca Nacional')]:
        if host==domain or host.endswith('.'+domain):return name
    for part,name in [('/anpd/','ANPD'),('/inpi/','INPI'),('/cultura/','Ministério da Cultura'),('/cgu/','CGU'),('/mdic/','MDIC')]:
        if part in p.path:return name
    return host
def doc_type(k,s):
    t=s['title']
    if k in ('mci_stf','pat_stf'):return 'precedente/decisão'
    if k=='anpd_minuta_dosi' or 'Minuta' in t:return 'consulta/minuta'
    if t.startswith(('Lei ', 'Decreto-lei ', 'EC ', 'Emenda ')) or k=='lgpd_camara':return 'lei/emenda'
    if t.startswith(('Resolução ', 'Decreto ', 'Portaria ', 'Enunciado ', 'Instrução Normativa ')):return 'ato/orientação normativa'
    return 'guia, serviço ou material institucional'
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--archive',type=Path,help='Pesquisa.zip original')
    cli.add_argument('--live',nargs='*',default=[],help='IDs públicos a consultar; sem envio de entradas do visitante')
    cli.add_argument('--previous',type=Path,help='Inventário anterior para indicar diferenças entre duas capturas HTTP')
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--queue-review',action='store_true',help='Registra mudanças observadas em data/source-review.json; não modifica sínteses.')
    a=cli.parse_args()
    manifest=LOAD(ROOT/'research/manifesto.json')
    local,rows,jobs={},[],{}
    if a.archive:
        with zipfile.ZipFile(a.archive) as z:
            for d in manifest:
                n=d['arquivo']
                item={'name':n,'expectedSha256':d['sha256'],'archiveState':'MISSING','sha256':None}
                if n in z.namelist() and z.getinfo(n).file_size<=LIMIT:
                    raw=z.read(n);item['sha256']=SUM(raw);item['archiveState']='MATCH' if item['sha256']==item['expectedSha256'] else 'HASH_DIFF'
                    if d['url_original'] and item['archiveState']=='MATCH':local[key(d['url_original'])]=(item,scan(raw))
                rows.append(item)
    for sid in a.live:
        if sid not in D['sources']:cli.error('ID de fonte desconhecido: '+sid)
        s=D['sources'][sid]
        for uri,anchors in ((s.get('url'),s.get('anchors',[])),(s.get('article_url'),s.get('article_anchors',[]))):
            if uri:jobs.setdefault(urldefrag(uri)[0],set()).update(anchors+([urlsplit(uri).fragment] if urlsplit(uri).fragment else []))
    with ThreadPoolExecutor(max_workers=4) as pool:observations=list(pool.map(live,[(u,sorted(fr)) for u,fr in jobs.items()]))
    current={x['origin']:x for x in observations}
    before={x['origin']:x for x in LOAD(a.previous)['online']} if a.previous else {}
    results=[]
    for id,s in D['sources'].items():
        number=re.search(r'(?<!\d)\d[\d.]{0,9}/\d{4}(?!\d)',s['title'])
        act={'id':id,'title':s['title'],'type':doc_type(id,s),'publisherOfPage':publisher(s['url']),'numberInTitle':number[0] if number else None,
             'officialURL':s['url'],'published':s.get('published'),'effectiveFrom':s.get('effective'),
             'changesVerified':None,'reviewer':'auditoria técnica automatizada; vigência não avaliada por este script',
             'documentStatus':s.get('status'),'localReaderArticles':len(LEGAL.get(id,{})),'destinations':[]}
        for role,u,frag in [('canônico',s['url'],s.get('anchors',[])),('histórico',s.get('article_url'),s.get('article_anchors',[]))]:
            if not u:continue
            archived=local.get(key(u))
            act['destinations'].append(dict(role=role,url=u,catalogued=frag,archive=archived[0] if archived else None,
              foundInOriginal=[f for f in frag if f in archived[1]] if archived else None,
              missingInOriginal=[f for f in frag if f not in archived[1]] if archived else None))
        results.append(act)
    diff=[dict(origin=u,previous=before[u]['bodySha256'],observed=data['bodySha256'],status='capture_diff_manual_review') for u,data in current.items()
          if u in before and before[u]['bodySha256'] and data['bodySha256'] and before[u]['bodySha256']!=data['bodySha256']]
    evidence=dict(schema=1,sources=results,archive=rows,online=observations,changedCaptures=diff,
       caveat='Presença no DOM, hash ou HTTP não confirma vigência nem que a âncora corresponde ao dispositivo. Nenhuma síntese foi alterada.')
    a.out.parent.mkdir(parents=True,exist_ok=True)
    a.out.write_text(json.dumps(evidence,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    if a.queue_review:
        if not a.previous:cli.error('--queue-review depende de --previous')
        queue=ROOT/'data/source-review.json'; review=LOAD(queue)
        changed={x['origin'] for x in diff}
        for d in results:
            if any(urldefrag(x['url'])[0] in changed for x in d['destinations']):
                review[d['id']]={'state':'changed','checked':datetime.now(timezone.utc).date().isoformat(),'basis':'Diferença de captura detectada; confira o dispositivo antes de atualizar a síntese.'}
        queue.write_text(json.dumps(review,indent=2,ensure_ascii=False,sort_keys=True)+'\n',encoding='utf-8')
    print(f"{len(results)} fontes; {sum(r['archiveState']=='MATCH' for r in rows)}/{len(rows)} hashes do manifesto coincidem; {len(observations)} tentativas HTTP.")
if __name__=='__main__':main()
