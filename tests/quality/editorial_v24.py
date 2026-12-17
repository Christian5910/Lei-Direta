"""Regression of canonical editorial changes and reviewed extraction repairs."""
import json
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[2]
BASE=Path(sys.argv[1])
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def sections(doc):
    return {f"{x['id']}/{s['id']}":s for x in doc['pages'] for s in x['sections']}
def lawrows(doc,l,a):
    return [r['text'] for r in doc[l][a] if not r['historical']]

a=read(BASE/'data/knowledge.json')
b=read(ROOT/'data/knowledge.json')
assert a['edition']['edition']=='2.3' and b['edition']['edition']=='2.4'
assert all(a['sources'][key]==b['sources'][key] for key in a['sources'])
s0,s1=sections(a),sections(b)
f11=ROOT/'docs/quality/v24'
i=read(f11/'editorial-inventario.json')
c=read(f11/'editorial-afirmacoes.json')
assert list(s0)==list(s1) and len(s1)==i['total']==73
assert i['priorGapsAddressed']==c['currentRound']==26 and i['uniqueObjectsWithBlocks']==73
assert c['firstRound']==49 and c['total']==75
all_blocks={}
for oid,s in s1.items():
    old=s0[oid]
    for key in ['title','summary','example']:
        assert s.get(key)==old.get(key),(oid,key)
    assert s['detail'].startswith(old['detail'])
    assert all(r in s['refs'] for r in old['refs'])
    assert s['blocks'][:len(old.get('blocks',[]))]==old.get('blocks',[])
    for block in s['blocks']:
        assert s['detail'].count(block['text'])==1
        all_blocks[f"{oid}/{block['id']}"]=block
assert len(all_blocks)==75
for claim in c['claims']:
    assert claim['excerpt']==all_blocks[claim['id']]['text']
    assert all(r['officialURL'].startswith('https://') and r['subdivision_or_section'] and r['access']=='2026-12-12' for r in claim['references'])
    assert claim['reviewResult'] is None

x,y=(read(p/'data/laws.json') for p in (BASE,ROOT))
assert all(set(v)<=set(y[law]) for law,v in x.items())
assert sum(map(len,x.values()))==947 and sum(map(len,y.values()))==950
r=read(f11/'editorial-diff-dispositivos.json')
schema=read(ROOT/'data/legal-device-review.json')['devices']
assert r['recheckedPreviousPriority']==74 and r['previousPriorityCount']==74
assert r['original']['matches']==r['original']['total']==27 and len(r['sources'])==10
assert sum(v['localBefore'] and v['priorStatus']=='fora_do_lote_23' for v in r['items'])==478
d={(l,a) for l,laws in y.items() for a in laws if laws[a]!=x[l].get(a)}
assert d=={(v['law'],v['article']) for v in r['items'] if v['locallyChanged']} and len(d)==38
for law,z in [('eca','8-a'),('lai','8-a'),('lai','8-b')]:
    child=lawrows(y,law,z)
    assert child[0].startswith('Art. 8º-'+z[-1].upper())
    assert child[0] not in lawrows(y,law,'8')
assert schema['eca']['10-a']['temporalState']=='vacatio_legis' and '10-a' not in y['eca']
assert len(lawrows(y,'eca','258-c'))==3
for a in ('241','241-a','241-b','241-c','241-d'):
    previous=x['eca'][a]
    current=y['eca'][a]
    assert lawrows(y,'eca',a)[1].startswith('Pena')
    assert any(t['historical'] for t in current)
    assert len(current)>=len(previous)
assert lawrows(y,'autor','113') and not lawrows(y,'autor','109-b') and not lawrows(y,'mci','28-a')
assert schema['autor']['94']['temporalState']=='revogado' and schema['pi']['229-c']['temporalState']=='revogado'
assert all(schema['lgpd'][a]['temporalState']=='vetado' for a in ('14-a','57'))
assert any(v.get('temporalState')=='vetado' for v in schema['lgpd']['52']['subdivisions'])
assert any(v.get('temporalState')=='revogado' for v in schema['pi']['40']['subdivisions'])
assert all(v['legalReview']=='pendente' for group in schema.values() for v in group.values())
print('PASS v2.4 editorial: 26 lacunas atendidas e 49 blocos anteriores intactos; 10 conjuntos comparados, 74 itens prioritários + 478 antes não comparados, 38 reparos com provas, história e vetos preservados.')
