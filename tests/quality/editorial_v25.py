"""Verify narrow editorial delta, authorities, and safe law-reader statuses in v2.5."""
import json
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[2]
BASE=Path(sys.argv[1])
DOC=ROOT/'docs/quality/v25'
def data(p):return json.loads(p.read_text(encoding='utf-8'))
def secs(x):return {p['id']+'/'+s['id']:s for p in x['pages'] for s in p['sections']}
def text(x,law,a,hist=False):
    return ' '.join(r['text'] for r in x[law][a] if r['historical']==hist)
def unwrap(p):
    return json.loads(p.read_text(encoding='utf-8').split('=',1)[1].rstrip(';\n'))
old=data(BASE/'data/laws.json')
new=data(ROOT/'data/laws.json')
v=data(ROOT/'data/legal-device-review.json')['devices']
f11=data(DOC/'editorial-diff-dispositivos.json')
assert list(old)==list(new) and sum(map(len,new.values()))==950
assert all(list(old[l])==list(new[l]) for l in old)
changed={(law,a) for law in old for a in old[law] if old[law][a]!=new[law][a]}
assert changed=={(r['law'],r['article']) for r in f11['items'] if r['changed']} and len(changed)==26
assert len(f11['items'])==70 and sum(f11['counts'].values())==70
assert f11['legalReview']=='pendente'
for a,away,keep in (('247','suspensão da programação','apreensão da publicação'),('254','em horário diverso do autorizado','sem aviso de sua classificação')):
    assert away not in text(new,'eca',a)
    assert away in text(new,'eca',a,True)
    assert keep in text(new,'eca',a)
    assert 'Pena - multa' in text(new,'eca',a)
    assert v['eca'][a]['restrictAffirmative'] and v['eca'][a]['authoritySource']['url'].startswith('https://portal.stf.jus.br')
assert 'poder familiar' in text(new,'eca','249') and 'pátrio poder poder familiar' not in text(new,'eca','249')
assert 'Pena - multa' in text(new,'eca','249')
assert 'recensear os educandos' in text(new,'eca','54') and 'II – (revogado)' in text(new,'eca','54')
assert '10-a' not in new['eca'] and v['eca']['10-a']['temporalState']=='vacatio_legis'
assert any('§ 5' in x['text'] and not x['historical'] for x in new['eca']['14'])
for n in ['233','248']:
    assert v['eca'][n]['temporalState']=='revogado' and not text(new,'eca',n)
assert v['eca']['198']['restrictAffirmative'] and v['eca']['263']['restrictAffirmative']
assert text(new,'eca','260-e')==text(old,'eca','260-e')
assert text(new,'soft','14')==text(old,'soft','14')
assert v['lgpd']['7']['verifiedComparison']=='nota_tipografia_isolada'
k0=data(BASE/'data/knowledge.json')
k1=data(ROOT/'data/knowledge.json')
assert k1['edition']['edition']=='2.5' and k1['sources']==k0['sources']
s0,s1=secs(k0),secs(k1)
assert list(s0)==list(s1) and len(s1)==73
assert {i for i in s0 if s0[i]!=s1[i]}=={'patentes/exame-anuidades','procedimentos/acompanhar'}
for key in s0:
    assert s0[key]['summary']==s1[key]['summary']
    assert [b['text'] for b in s0[key]['blocks']]==[b['text'] for b in s1[key]['blocks']]
p=s1['patentes/exame-anuidades']
assert 'Pelo parágrafo único do art. 33' in p['detail']
assert {r['article']:r['locator'] for r in p['blocks'][0]['refs']}['84']=='caput e §§ 1º e 2º'
matrix=data(DOC/'editorial-afirmacoes.json')
assert len(matrix['summaries'])==73 and len(matrix['blocks'])==75 and matrix['counts']['alta']==37
assert matrix['professionalReview'] is None and all(r['professionalReview'] is None and r['condition'] is not None and r['references'] for r in matrix['blocks'])
if len(sys.argv)>2 and sys.argv[2]=='--dist':
    pub=unwrap(ROOT/'dist/data/knowledge-compact.js')
    ranges=pub['restrictedAffirmative']
    assert all(a in ranges for a in ['eca/247','eca/254','eca/10-a','soft/14','autor/109-b'])
    assert all(a not in ranges for a in ['eca/249','lgpd/7','pi/33'])
    review=unwrap(ROOT/'dist/data/law-review.js')['laws']
    assert len(review['eca']['247'])==5 and review['eca']['10-a'][1]=='vacatio_legis'
print('PASS 70 decisões editoriais, 26 correções de segmentos, 950 chaves, ADIs parciais, histórico, revisão de 75 blocos e 73 resumos sem parecer inventado.')
