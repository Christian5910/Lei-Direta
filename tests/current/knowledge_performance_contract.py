"""Current editorial and performance contract; prior catalog contract remains historical."""
from pathlib import Path
import sys,json,hashlib,zipfile,subprocess
from html.parser import HTMLParser
from urllib.parse import urljoin
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R))
from backend import chat
K=json.loads((R/'data/knowledge.json').read_text(encoding='utf8'));P=json.loads((R/'data/law-editorial.json').read_text(encoding='utf8'));D=R/'dist'
keys={p['id']+'/'+s['id'] for p in K['pages'] for s in p['sections']};assert len(P)==15 and len(P['lgpd']['points'])==12 and sum(len(x['points']) for x in P.values())==41
rows=json.loads((R/'backend/corpus/index.json').read_text(encoding='utf8'));by={r['id']:r for r in rows};assert len(rows)==128
for sid,p in P.items():
 assert all(x['topic'] in keys and x['articles'] for x in p['points']);assert p['checked']=='2026-12-17' and p['verified_url'].startswith('https://')
 r=by['legislacao/'+sid];b=(R/'backend/corpus'/r['file']).read_bytes();assert hashlib.sha256(b).hexdigest()==r['sha256'] and p['summary'] in b.decode('utf8')
for p in (D/'legislacao').glob('*/index.html'):
 s=p.read_text(encoding='utf8');assert 'Resumo em palavras comuns' in s and 'ld-law-practice' in s and 'data-chat-prompt' in s,p
 assert 'O acervo ainda não possui uma explicação específica' not in s,p
assert len(list((D/'legislacao').glob('*/index.html')))==39
home=(D/'index.html').read_text(encoding='utf8');assert 'id="home-search"' in home and 'id="lgpd-focus"' in home
assert all(f'id="termo-{i}"' in (D/'glossario/index.html').read_text(encoding='utf8') for i in range(len(K['glossary'])))
class Parse(HTMLParser):
 def __init__(self,b):super().__init__();self.files=[];self.feed(b.decode('utf8'))
 def handle_starttag(self,t,a):
  a=dict(a)
  if t=='script' and 'src'in a:self.files.append(a['src'])
  if t=='link' and a.get('rel')=='stylesheet':self.files.append(a['href'])
def size(get,rel):
 b=get(rel);p=Parse(b);return len(b)+sum(len(get(urljoin('/'+rel,f).lstrip('/'))) for f in p.files)
for rel in ['legislacao/lgpd/index.html','legislacao/soft/index.html']:
 p=Parse((D/rel).read_bytes());assert not any(f.endswith(('data/laws.js','data/law-review.js','data/knowledge.js')) for f in p.files);assert any(f.endswith('assets/law-reader.js') for f in p.files)
 if len(sys.argv)>1:
  with zipfile.ZipFile(sys.argv[1]) as z:
   old=size(lambda f:z.read('portal-juridico/dist/'+f),rel);new=size(lambda f:(D/f).read_bytes(),rel);assert new<old*.25;print(rel,old,new)
settings={'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'synthetic'};calls=[]
def transport(body,key):
 calls.append(body);return {'choices':[{'message':{'content':'Texto simulado, não jurídico.'}}]}
q={'consent':True,'knowledge_mode':'expanded','question':'Usucapião extrajudicial'}
status,r=chat.call(q,settings,transport);assert status==200 and r['basis']=='general' and not r['readings'];assert not json.loads(calls[-1]['messages'][1]['content'])['evidence'];assert 'Conhecimento geral da IA' in calls[-1]['messages'][0]['content']
status,r=chat.call({**q,'question':'Quanto custa uma patente?'},settings,transport);assert r['basis']=='mixed';assert [x['id'] for x in r['readings']]==['procedimentos/custos','patentes/exame-anuidades','ferramentas/custos']
assert chat.select('Explique esta norma em palavras simples.','legislacao/lai')[0]['id']=='legislacao/lai'
assert chat.call({**q,'question':'Qual o resultado do meu processo?'},settings,transport)[1]['mode']=='local-limit';assert len(calls)==2
assert chat.call({**q,'knowledge_mode':'grounded'},settings,transport)[1]['mode']=='local-limit';assert len(calls)==2
assert chat.call({**q,'consent':False},settings,transport)[0]==400
assert not (D/'backend').exists() and not (D/'.env').exists()
class Catalog(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.feed((D/'legislacao/index.html').read_text(encoding='utf8'))
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'source-tile' in a.get('class','').split():self.rows.append(dict(id=a['id'],family=a['data-canonical'],kind=a['data-kind'],topics=a['data-topics'].split(),text=a['data-filter-text']))
cat=Catalog();assert len(cat.rows)==97 and len({r['family'] for r in cat.rows})==83
subprocess.run(['node',str(R/'tests/current/catalog_filter.test.cjs')],input=json.dumps(cat.rows,ensure_ascii=False).encode(),check=True,cwd=R)
print('OK: 15 perfis/41 pontos, 39 páginas com síntese e interação, LGPD, 53 rotas de glossário contextual, carregamento inicial, modo ampliado/limites/consentimento.')
