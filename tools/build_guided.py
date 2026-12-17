"""Resolve stable references; fail on drift rather than silently change evidence."""
import json,hashlib
from pathlib import Path
D=Path(__file__).resolve().parents[1]/'data'
k=json.loads((D/'knowledge.json').read_text(encoding='utf-8')); a=json.loads((D/'legal-device-review.json').read_text(encoding='utf-8'))['devices']; u=json.loads((D/'guided-units.json').read_text(encoding='utf-8'))
s={p['id']+'/'+x['id']:x for p in k['pages'] for x in p['sections']}
assert u['schema']==1 and len({x['id'] for x in u['units']})==len(u['units'])
assert len({(x['object'],x['action']) for x in u['units']})==len(u['units'])
for x in u['units']:
 v=s[x['section']]; ps=v['detail'].split('\n\n')
 assert all(hashlib.sha256(ps[p['index']].encode()).hexdigest()==p['sha256'] for p in x['passages']),x['id']
 assert all(r in v['refs'] and r['source'] in k['sources'] for r in x['refs']),x['id']
 for r in x['refs']:
  status=a.get(r['source'],{}).get(r['article'],{})
  assert not status.get('restrictAffirmative') and status.get('temporalState') not in ('vetado','revogado','historico','vacatio_legis'),(x['id'],r)
  # Pending textual differences remain visible; never label these as verified legal answers.
 x['sourceStatus']=[{**r,'comparison':a.get(r['source'],{}).get(r['article'],{}).get('verification','não comparado neste contrato'),'temporal':a.get(r['source'],{}).get(r['article'],{}).get('temporalState','não verificado')} for r in x['refs']]
(D/'guided-units.js').write_text('window.GUIDED_UNITS='+json.dumps(u,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8')
print(f"{len(u['units'])} unidades; referências e hashes válidos")
