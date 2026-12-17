"""Resolve a curated reference; matching JS implementation is tested for parity."""
import re
from urllib.parse import urlsplit, urldefrag

def clean(u):
    if not isinstance(u,str):
        return None
    try:
        p = urlsplit(u)
        if p.scheme=='https' and p.hostname and not (p.username or p.password or p.port) and re.search(r'\.(?:gov|jus|leg)\.br$',p.hostname):
            return u
    except ValueError:
        pass
    return None

def resolve(k,r):
    id=r.get('source')
    if not isinstance(id,str) or re.fullmatch(r'[a-z][a-z0-9_]*',id) is None or id not in k['sources']:
        return None
    s=k['sources'][id]; canonical=clean(s.get('url'))
    if not canonical: return None
    article=str(r.get('article') or '').lower()
    if article and not re.fullmatch(r'[0-9]+(?:-[a-z])?',article):return None
    f='art'+article
    catalog=article and f in s.get('anchors',[])
    hist=clean(s.get('article_url')) if article and f in s.get('article_anchors',[]) else None
    link=lambda u:urldefrag(u)[0]+'#'+f
    historical=link(hist) if hist else None
    url=link(canonical) if catalog else canonical
    reader='legislacao/'+id+'/index.html?art='+article if article and article in k.get('localArticles',{}).get(id,[]) else None
    state='catalogo' if catalog else 'historico' if historical else 'sem-ancora' if article else 'fonte'
    observation=k.get('sourceReview',{}).get(id)
    observation=observation.get('state') if isinstance(observation,dict) else observation
    warning=''
    if observation=='changed':
        warning='Fonte alterada desde a captura; síntese em revisão.'
    elif historical and not catalog:
        warning='A âncora cadastrada está no texto com histórico. Confira a redação compilada.'
    elif article and not catalog:
        warning='Sem âncora cadastrada no texto oficial. Procure o número do artigo na página da fonte.'
    return dict(url=url,canonicalURL=canonical,articleURL=historical,reader=reader,label=s['title']+(' · art. '+article if article else ''),anchorState=state,warning=warning)
