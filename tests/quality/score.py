"""Evaluate project evidence under base WQF 2.0 fixed-weight data."""
from pathlib import Path
import json, sys
D=Path(__file__).resolve().parents[2]/'docs'/'quality'
rubric=json.loads((D/'rubric.json').read_text(encoding='utf-8'))
audit=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else D/'audit.json').read_text(encoding='utf-8'))
defs={c['id']:c['weight'] for c in rubric['criteria']}
assert sum(defs.values())==1000
assert audit['criteria'].keys()==defs.keys() and audit['gates'].keys()==set(rubric['gates'])
denom=covered=score=0
tests=[]
for id,entry in audit['criteria'].items():
    weight=defs[id]
    state=entry['status'];note=entry['score']
    assert entry['evidence'].strip(),id
    if state=='NA':assert note is None;continue
    denom+=weight
    if state=='NOT_TESTED':assert note is None;tests.append(id);continue
    assert state=='SCORED' and type(note) is int and 0<=note<=5
    covered+=weight
    score+=weight*note/5
pending=[];fails=[]
for id,entry in audit['gates'].items():
    status=entry['status']
    assert entry['evidence'].strip() and status in ('PASS','FAIL','NOT_TESTED','NA'),id
    if status=='NA':assert id=='G09'
    if status in ('NOT_TESTED','FAIL'):pending.append(id)
    if status=='FAIL':fails.append(id)
print(json.dumps(dict(points=round(score,2),absolute_max=1000,coverage_pct=round(covered*100/denom,2),
   status='BLOQUEADO' if fails else 'AVALIAÇÃO INCOMPLETA' if covered and (pending or tests) else 'GATES APROVADOS' if covered else 'NÃO AVALIADO',
   pending_gates=pending,not_tested=tests), indent=2, ensure_ascii=False))
