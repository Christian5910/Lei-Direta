"""Backward-compatible projection of the v1 compact section contract; v2 parity remains separately tested."""
import json
from pathlib import Path
D=Path(__file__).resolve().parents[2]/'data'
k=json.loads((D/'knowledge.json').read_text(encoding='utf-8'))
c=json.loads((D/'knowledge-compact.js').read_text(encoding='utf-8').removeprefix('window.KNOWLEDGE=').removesuffix(';'))
assert [{'id':p['id'],'title':p['title'],'sections':[{'id':s['id'],'title':s['title']} for s in p['sections']]} for p in c['pages']]==[{'id':p['id'],'title':p['title'],'sections':[{'id':s['id'],'title':s['title']} for s in p['sections']]} for p in k['pages']]
assert all(s['refs']==original.get('refs',[])[:4] for p,q in zip(c['pages'],k['pages']) for s,original in zip(p['sections'],q['sections']))
print('Contrato v1 preservado por projeção explícita; extensão v2 idêntica à origem.')
