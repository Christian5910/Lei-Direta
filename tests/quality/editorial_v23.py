"""No dependencies; verifies preservation and truthful device metadata."""
import json, re, sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import editorial_law_audit as L
from legal_refs import resolve
read=L.read
k=read(ROOT/'data/knowledge.json')
law=read(ROOT/'data/laws.json')
inventory=read(ROOT/'docs/quality/v23/editorial-inventario.json')
claim_rows=read(ROOT/'docs/quality/v23/editorial-afirmacoes.json')['claims']
claim_ids={x['id']:x for x in claim_rows}
assert len(claim_ids)==len(claim_rows)==49
assert inventory['objects']==73 and inventory['changed']==47 and inventory['preserved']==26
indexed={o['id']:o for o in inventory['items']}
assert set(indexed)=={p['id']+'/'+s['id'] for p in k['pages'] for s in p['sections']}
for p in k['pages']:
    for s in p['sections']:
        o=p['id']+'/'+s['id']
        for b in s.get('blocks',[]):
            assert b['text'] in s['detail']
            assert b['basis'] in ('explicação','orientação','precedente')
            claim=claim_ids[o+'/'+b['id']]
            assert claim['excerpt']==b['text'] and claim['reviewResult'] is None
            assert len(b['refs'])==len(claim['references']) and len(b['refs'])>=1
            assert all(resolve(k,r) for r in b['refs'])
            assert all(r.get('locator') for r in b['refs'])
            assert re.search(r'[—–]',b['text']) is None
assert sum(map(len,law.values()))==947
assert law['lgpd']['57'][0]['text'].endswith('(VETADO).')
assert not any(re.search(r'Art\.\s*5\s+7\.',v['text']) for v in law['lgpd']['5'])
assert law['lgpd']['14-a']==[{'text':'Art. 14-A. (VETADO na Lei nº 15.134, de 6/5/2025)','historical':False}]
assert len([i for i in law['lgpd']['52'] if i['text'].startswith('§ 2º-A. (VETADO')])==1
assert all(x['historical'] for x in law['autor']['109-b'])
if len(sys.argv)>1:
    base=read(Path(sys.argv[1])/'data/laws.json')
    assert set(base)==set(law)
    for id in base:
        left=base[id]
        right=law[id]
        if id=='lgpd':
            right={i:([x for x in seq if not x['text'].startswith('§ 2º-A. (VETADO')] if i=='52' else seq) for i,seq in right.items() if i!='14-a'}
        assert left==right,('changes beyond reviewed markers',id)
synthetic='''<!doctype html><p>Art. 1º Preservar efeito.</p><p>I - parecer; <s>texto histórico</s> sem atribuir vigência.</p>
<p>Art. 20. Outro assunto.</p><p><del>Art. 57. Redação antiga.</del></p><p>Art. 57. (VETADO).</p>
<p>Art. 55-A. Letra.</p><p>§ 2º-A. (VETADO).</p>'''.encode()
acts,dups,refs=L.extract_official(synthetic)
assert list(acts)==['1','20','57','55-a']
assert not dups and acts['20']['historical'] and 'texto histórico' not in ' '.join(acts['1']['live'])
assert L.hierarchy('55-a',[dict(text='§ 2º-A. (VETADO).',historical=False)])[0]['path']=='55-a/p2-a'
assert L.hierarchy('55-a',[dict(text='§ 2º-A. (VETADO).',historical=False)])[0]['state']=='vetado_indicado_na_copia'
m=read(ROOT/'data/legal-device-review.json')['devices']
assert m['lgpd']['14-a']['temporalState']==m['lgpd']['57']['temporalState']=='vetado'
assert m['lgpd']['20']['temporalState']=='desconhecido'
assert m['autor']['109-b']['subdivisions'][0]['state']=='historico'
assert all(row['temporalState']!='vigente' for group in m.values() for row in group.values())
assert 'Não localizado' not in law['lgpd']['57'][0]['text']
a=read(ROOT/'docs/quality/v23/editorial-diff-dispositivos.json')
assert a['baselineLocalArticles']==946 and a['localArticles']==947
assert a['original']['matches']==a['original']['total']==27
assert a['legacyAnchorInspection']['counts']=={'historico':78,'sem-ancora':25}
assert all(x['historicalFragmentInOriginal'] for x in a['legacyAnchorInspection']['items'] if x['legacyState']=='historico')
print('OK: inventário 73; 49 blocos em 47 objetos, referências, preservação, vetos, hierarquia, redline e 103 ocorrências do acervo histórico.')
