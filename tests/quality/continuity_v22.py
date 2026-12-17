"""Compare stable IDs/URLs and report every changed baseline object and article."""
from pathlib import Path
import hashlib,json,sys
base=Path(sys.argv[1]).resolve()
cur=Path(__file__).resolve().parents[2]
load=lambda root,p:json.loads((root/p).read_text())
def objects(d):
 return {(p['id']+'/'+s['id']):s for p in d['pages'] for s in p['sections']}
a,b=(load(r,'data/knowledge.json') for r in (base,cur))
x,y=map(objects,(a,b))
assert x.keys()<=y.keys(),set(x)-set(y)
assert a['edition']['title']==b['edition']['title']=='Lei Direta'
assert a['edition']['author']==b['edition']['author']=='Christian de Oliveira Rodrigues'
assert a['edition']['year']==b['edition']['year']==2026
assert set(a['sources'])<=set(b['sources'])
assert [g['term'] for g in a['glossary']]==[g['term'] for g in b['glossary'][:len(a['glossary'])]]
assert all(b['checkpoints'][id].keys()>=m.keys() for id,m in a['checkpoints'].items())
P,Q=map(lambda r:set(load(r,'tools/pages.json')),(base,cur))
assert P<=Q,P-Q
for k in ('icon.svg','pwa-192.png','pwa-512.png','apple-touch-icon.png','pwa-maskable-512.png'):
 assert (base/'assets'/k).read_bytes()==(cur/'assets'/k).read_bytes(),k
m,n=map(lambda r:load(r,'data/laws.json'),(base,cur))
chars=lambda d:{(k+'/'+x):p for k,v in d.items() for x,p in v.items()}
m,n=map(chars,(m,n))
assert set(m)<=set(n),set(m)-set(n)
r=dict(routesOld=len(P),routesNew=len(Q),addedRoutes=sorted(Q-P),objectsOld=len(x),objectsNew=len(y),
  revisedObjects=sorted(k for k in x if x[k]!=y[k]),addedObjects=sorted(y.keys()-x.keys()),changedDocuments=sorted(k for k in a['sources'] if a['sources'][k]!=b['sources'][k]),
  revisedTranscripts=sorted(k for k in m if m[k]!=n[k]),addedTranscripts=sorted(n.keys()-m.keys()),
  baselineTranscriptionHash=hashlib.sha256((base/'data/laws.json').read_bytes()).hexdigest(),
  candidateTranscriptionHash=hashlib.sha256((cur/'data/laws.json').read_bytes()).hexdigest())
print(json.dumps(r,ensure_ascii=False,indent=2))
