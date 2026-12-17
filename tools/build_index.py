"""Build local latent semantic index, no API. Requires numpy/scikit-learn."""
import argparse, json, re, unicodedata
from urllib.parse import urlsplit
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
from sklearn.preprocessing import normalize
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description='Gera o índice de busca local.')
parser.add_argument('--output',type=Path,default=ROOT/'data/search.js')
parser.add_argument('--no-sections',action='store_true',help='Ablação sem registros das novas seções.')
parser.add_argument('--topics-only',action='store_true',help='Variante experimental sem dispositivos.')
args=parser.parse_args()
k=json.loads((ROOT/'data/knowledge.json').read_text(encoding='utf-8'))
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')
stop=set('a o as os um uma uns umas de do da dos das e ou que para por em no na nos nas com se ao aos sobre como qual quais meu minha meus minhas eu voce posso quero quando quanto onde porque ser tem ter isso esse essa'.split())
def tokens(s): return [x for x in re.findall(r'[a-z0-9]+',norm(s)) if x not in stop and len(x)>1]
records=[]
for p in k['pages']:
 for s in p['sections']:
  refs=' '.join(k['sources'][r['source']]['title']+(' artigo '+r['article'] if r['article'] else '') for r in s['refs'])
  records.append(dict(id=p['id']+'/'+s['id'],page=p['title'],title=s['title'],category=p['category'],summary=s['summary'],editorialState='reviewed-summary',sourceRefs=s['refs'],example=s['example'],text=' '.join([s['summary'], s['detail'], s['example'], *s.get('steps',[])]),aliases=s['aliases'],refs=refs,sourceArticles=[r['source']+'/'+r['article'].lower() for r in s['refs'] if r['article']]))
for i,g in enumerate(k['glossary']):
 if 'redirect' in g: continue
 records.append(dict(id='glossario/'+str(i),page='Glossário',title=g['term'],category='Glossário',text=g['definition'],aliases=g.get('aliases',''),refs=' '.join(k['sources'][r['source']]['title']+(' artigo '+r['article'] if r['article'] else '') for r in g['refs']),sourceArticles=[r['source']+'/'+r['article'].lower() for r in g['refs'] if r['article']]))
for id,t,d in [('casos','Estudo de casos e projetos','roteiro personalizado proteção projeto registro acompanhamento defesa jurídico'),('multas','Simulador de multas penas e indenizações','calcular sanções LGPD teto faturamento exemplares pena software'),('prazos','Calculadora de prazos e vigência','validade expiração domínio público patente marca software'),('custos','Organizador de custos','taxa retribuição registro valor pagamento inpi'),('violacao','Possível violação de direitos','copiaram código marca obra denunciar recurso preservar evidência'),('comparar','Comparador de modalidades','patentes marcas software direitos autorais desenho industrial'),('acervo','Inventário de arquivos e fontes','registrar material origem licença prova verificar link player incorporado cópia catálogo antes de publicar'),('mapa-dados','Mapa de dados pessoais','organizar atividades de tratamento coleta finalidade base legal destinatários retenção descarte inventário')]: records.append(dict(id='ferramentas/'+id,page='Simuladores',title=t,category='Ferramentas',text=d,aliases='',refs=''))
if not args.no_sections:
 for p in k['pages']:
  for s in p['sections']:
   for b in s.get('blocks',[]):
    assert re.fullmatch('[a-z0-9-]+',b['id']) and b['refs'] and isinstance(b['text'],str),b
    refs=b['refs']
    records.append(dict(id='trechos/'+p['id']+'/'+s['id']+'/'+b['id'],parent=p['id']+'/'+s['id'],kind='section',
      page=p['title'],title=b['title'],category=p['category'],summary=b['text'],text=b['text'],aliases=s['title'],
      refs=' '.join(k['sources'][r['source']]['title'] for r in refs),sourceRefs=refs,
      sourceArticles=[r['source']+'/'+r['article'].lower() for r in refs if r['article']]))
# Capture only scoped summaries checked against a primary source. No raw text,
# historical OCR, unchecked law copy or generated answers enter these records.
topics={r['id']:r for r in records}
device_reviews=ROOT/'docs/quality/v22/search-devices.tsv'
if not args.topics_only:
 laws=json.loads((ROOT/'data/laws.json').read_text(encoding='utf-8'))
 for line in device_reviews.read_text(encoding='utf-8').splitlines():
  if not line or line.startswith('#'): continue
  source,article,part,parent,title,summary,url=line.split('|')
  src=k['sources'][source]
  s=urlsplit(url)
  assert s.scheme=='https' and s.hostname in ('www.planalto.gov.br','planalto.gov.br') and not s.fragment
  assert re.fullmatch(r'\d+(?:-[a-z])?',article),line
  assert article in laws[source] and src.get('uploaded'),(source,article,'rota ausente')
  group=topics[parent]
  records.append(dict(id=f'legislacao/{source}/{article}',parent=parent,kind='device',
    editorialState='verified-device',sourceRef=dict(source=source,article=article),
    sourceURL=url,verifiedAt='2026-12-12',part=part,page=src['title'],category=group['category'],
    title=f'Art. {article} · {title}',summary=summary,text=summary,
    aliases=group['title'],refs=f"{src['title']} · art. {article}, {part}",
    sourceArticles=[source+'/'+article]))
assert len({x['id'] for x in records})==len(records)
texts=[' '.join(tokens(' '.join([r['title']+' '+r['title'],r['page'],r.get('summary','')+' '+r['text'],r['aliases'],r['refs']]))) for r in records]
v=TfidfVectorizer(token_pattern=r'(?u)\b\w+\b',sublinear_tf=True); X=v.fit_transform(texts); svd=TruncatedSVD(n_components=min(32,X.shape[0]-1),random_state=42); Y=normalize(svd.fit_transform(X))
segments={}
for i,r in enumerate(records):
 segments.setdefault(r.get('kind') or ('verbete' if r['id'].startswith('glossario/') else 'ferramenta' if r['id'].startswith('ferramentas/') else 'objeto'),{}).setdefault(r['category'],[]).append(i)
review=json.loads((ROOT/'data/legal-device-review.json').read_text(encoding='utf-8'))
restrict=sorted(f'{law}/{key}' for law,items in review['devices'].items() for key,item in items.items()
                 if item.get('restrictAffirmative') or item['temporalState'] in {'vetado','revogado','historico','vacatio_legis'})
model={'restrictedAffirmative':restrict,'records':records,'segments':segments,'edition':k['edition']['edition'],'vocabulary':v.vocabulary_,'idf':v.idf_.round(6).tolist(),'components':svd.components_.T.round(6).tolist(),'vectors':Y.round(6).tolist(),'stop':sorted(stop),'schemaVersion':3,'method':'BM25 por campos + TF-IDF/SVD (LSA); 32 dimensões; busca local'}
args.output.write_text('window.SEARCH_INDEX='+json.dumps(model,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8')
print('Indexed',len(records),'records;',len(v.vocabulary_),'terms')
