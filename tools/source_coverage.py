"""Coverage index (object-level, not independent validation of each sentence)."""
from pathlib import Path
from datetime import date
import json
from legal_refs import resolve
ROOT=Path(__file__).resolve().parents[1]
k=json.loads((ROOT/'data/knowledge.json').read_text())
laws=json.loads((ROOT/'data/laws.json').read_text())
k['localArticles']={a:list(level) for a,level in laws.items()}
obj=[(f"{p['id']}/{s['id']}",s) for p in k['pages'] for s in p['sections']]
valid={id for id,_ in obj}
result=[]
for id,o in obj:
 refs=[];related=o.get('related',[])
 assert id not in related and all(other in valid for other in related),id
 for r in o['refs']:
  x=resolve(k,r)
  assert x is not None,(id,r)
  refs.append({'source':r['source'],'device':r.get('article') or None,'navigation':x,'claimReview':'verificação individual externa não registrada neste índice'})
 result.append(dict(object=id,title=o['title'],page='temas/'+id+'/index.html',status=o.get('review'),references=refs,related=related))
print(json.dumps(dict(granularity='objeto e dispositivos citados',items=result),indent=2,ensure_ascii=False))
