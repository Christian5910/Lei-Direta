"""Reproduce the v2.4 editorial addendum over an immutable v2.3 checkout."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

from editorial_v23 import OFFICIAL_ALTS, OFFICIAL_NOTES, IN_FORCE, read, sections, write
from legal_refs import resolve

ROOT = Path(__file__).resolve().parents[1]
CHECKED = '2026-12-12'
CAMARA = 'https://www2.camara.leg.br/legin/fed/'
OFFICIAL = {
    'of_ecad_24': ('Lei 15.211/2025 · Texto atualizado na Câmara', CAMARA+'lei/2025/lei-15211-17-setembro-2025-797997-normaatualizada-pl.html', 'Câmara dos Deputados', 'lei consolidada', '2025-09-17'),
    'of_eca_24': ('Lei 8.069/1990 · Texto atualizado na Câmara', CAMARA+'lei/1990/lei-8069-13-julho-1990-372211-normaatualizada-pl.html', 'Câmara dos Deputados', 'lei consolidada', '1990-07-16'),
    'of_mci_24': ('Lei 12.965/2014 · Texto atualizado na Câmara', CAMARA+'lei/2014/lei-12965-23-abril-2014-778630-normaatualizada-pl.html', 'Câmara dos Deputados', 'lei consolidada; jurisprudência em fonte separada', '2014-04-24'),
    'of_lai_24': ('Lei 12.527/2011 · Texto atualizado na Câmara', CAMARA+'lei/2011/lei-12527-18-novembro-2011-611802-normaatualizada-pl.html', 'Câmara dos Deputados', 'lei consolidada', '2011-11-18'),
    'of_hd_24': ('Lei 9.507/1997 · Publicação original', CAMARA+'lei/1997/lei-9507-12-novembro-1997-365372-publicacaooriginal-1-pl.html', 'Câmara dos Deputados', 'publicação original; não certifica vigência', '1997-11-13'),
    'of_ec115_24': ('EC 115/2022 · Publicação original', CAMARA+'emecon/2022/emendaconstitucional-115-10-fevereiro-2022-792285-publicacaooriginal-164624-pl.html', 'Câmara dos Deputados', 'publicação original; não é o texto compilado da CF', '2022-02-11'),
    'of_cdc_24': ('Código de Defesa do Consumidor · Texto atualizado na Câmara', CAMARA+'lei/1990/lei-8078-11-setembro-1990-365086-normaatualizada-pl.html', 'Câmara dos Deputados', 'lei consolidada', '1990-09-12'),
    'of_loja_24': ('Decreto 7.962/2013 · Publicação original', CAMARA+'decret/2013/decreto-7962-15-marco-2013-775557-publicacaooriginal-139266-pe.html', 'Câmara dos Deputados', 'publicação original', '2013-03-15'),
    'pat_stf_5529': ('STF · Modulação da ADI 5529 em patentes', 'https://noticias.stf.jus.br/postsnoticias/patentes-ja-concedidas-de-farmacos-e-equipamentos-de-saude-nao-terao-mais-prazo-estendido/', 'STF', 'comunicado oficial sobre o julgamento, não é o inteiro teor', '2021-05-12'),
    'cp_senado_lei': ('Código Penal · Edição do Senado Federal', 'https://www2.senado.leg.br/bdsf/bitstream/handle/id/608973/Codigo_penal_6ed.pdf?isAllowed=y&sequence=1#page=26', 'Senado Federal', 'espelho oficial datado; conferir consolidação posterior', None),
}
LAW_ALT = {'ecad':'of_ecad_24','eca':'of_eca_24','mci':'of_mci_24','lai':'of_lai_24','hd':'of_hd_24','ec115':'of_ec115_24',
           'cdc':'of_cdc_24','loja':'of_loja_24','pi':'pi_camara','lgpd':'lgpd_camara','soft':'soft_camara','autor':'autor_camara'}
DATE = '12/12/2026'
STATUS = 'Recorte confrontado tecnicamente com fonte oficial. A aplicação e o conteúdo anterior ainda requerem revisão independente.'
NOTES = {
    'ecad':'17/03/2026 (art. 41-A; ver alterações posteriores)',
    'loja':'art. 9: 60 dias após publicação; regra conferida na publicação original',
    'pi':'art. 40 caput mantém o prazo do depósito; parágrafo único declarado inconstitucional. Ver ADI 5529 para efeitos temporais.'
}

def block_rows(report):
    for n,row in enumerate((report/'editorial-blocos.tsv').read_text(encoding='utf-8').splitlines(),1):
        if not row or row.startswith('#'):
            continue
        oid,bid,title,nature,links,body=map(str.strip,row.split('|',5))
        refs=[]
        for link in links.split(';'):
            sid,art,loc=map(str.strip,link.split(':',2))
            assert re.fullmatch(r'[a-z0-9_]+',sid) and re.fullmatch(r'(?:\d+(?:-[a-z]+)?)?',art) and loc,(n,link)
            refs.append(dict(source=sid,article=art,locator=loc))
        assert re.fullmatch(r'[a-z0-9-]+',bid) and body and '—' not in body and len(refs)>1,n
        yield oid,dict(id=bid,title=title,text=body,refs=refs,basis=nature)

def word_count(s):
    return len(re.findall(r"\b\w+(?:[-’']\w+)*\b",s,re.UNICODE))

def apply(baseline,target):
    report=target/'docs/quality/v24'
    base=read(baseline/'data/knowledge.json')
    # Build from the authoritative v2.3, rather than appending cumulatively.
    k=read(baseline/'data/knowledge.json')
    p23=read(baseline/'docs/quality/v23/editorial-inventario.json')
    s0,s1=sections(base),sections(k)
    assert list(s0)==list(s1) and len(s1)==73
    k['edition']['edition']='2.4'
    for sid,(title,url,organ,status,date) in OFFICIAL.items():
        assert sid not in k['sources']
        k['sources'][sid]=dict(title=title,url=url,publisher=organ,status=status,uploaded=False,anchors=[],published=date,checked=CHECKED)
    rows=list(block_rows(report))
    data=read(target/'data/laws.json')
    context={**k,'localArticles':{sid:list(v) for sid,v in data.items()}}
    supplements=Counter(oid for oid,_ in rows)
    pending={i['id'] for i in p23['items'] if not i['newClaimIds']}
    assert len(pending)==26 and pending<=set(supplements),(pending-set(supplements),)
    claims=[]
    for oid,b in rows:
        s=s1[oid]
        assert b['id'] not in [v['id'] for v in s.get('blocks',[])],oid
        s.setdefault('blocks',[]).append(b)
        s['detail']+='\n\n'+b['text']
        evidence=[]
        for ref in b['refs']:
            sid,num,recorte=ref['source'],ref['article'],ref['locator']
            target_ref=resolve(context,ref)
            assert target_ref,(oid,ref)
            if sid in data and num:
                assert num in data[sid],(oid,ref)
            site=k['sources'][sid]
            alt=k['sources'].get(LAW_ALT.get(sid))
            organ,act,pub,url=OFFICIAL_ALTS.get(sid,(
                *(OFFICIAL_NOTES.get(sid,(site.get('publisher'),site['title'],site.get('published')))),
                alt['url'] if alt else site['url']))
            # Keep official, individually named consultation and update status separate from the text.
            evidence.append(dict(source=sid,organ=organ or (alt and alt.get('publisher')),
                type=(alt or site).get('status'),act=act,device=num or None,
                subdivision_or_section=recorte,publication=pub,access=CHECKED,
                officialURL=url,portalTarget=target_ref,effectiveWhenVerified=NOTES.get(sid) or IN_FORCE.get(sid),
                status='recorte conferido; sem avaliação independente de vigência ou aplicação geral'))
            for r in [{'source':sid,'article':num}] + ([{'source':LAW_ALT[sid],'article':''}] if alt else []):
                if r not in s['refs']:
                    s['refs'].append(r)
        s['review']={'checked':DATE,'status':STATUS}
        claims.append(dict(id=f"{oid}/{b['id']}",object=oid,title=b['title'],
            nature=b['basis'],excerpt=b['text'],checked=CHECKED,status=STATUS,
            reviewer='conferência técnica assistida; revisão profissional independente pendente',reviewResult=None,
            references=evidence))
    before_claims=read(baseline/'docs/quality/v23/editorial-afirmacoes.json')['claims']
    assert all(c['id'] not in {v['id'] for v in before_claims} for c in claims)
    items=[]
    for old in p23['items']:
        oid=old['id']
        cur=s1[oid]
        have=[c['id'] for c in claims if c['object']==oid]
        items.append({**old,'priorGap':old['priorGap'],'v23ClaimIds':old['newClaimIds'],'v24ClaimIds':have,'newClaimIds':None,
                      'detailWordsV23':word_count(s0[oid]['detail']),'detailWordsV24':word_count(cur['detail']),
                      'coverage':('aprofundamento inédito na 2.4' if oid in pending else
                                  'recorte adicional na 2.4' if have else 'blocos da 2.3 mantidos'),
                      'sufficiency':('lacuna anterior tratada; verificar exceções no caso real'
                                     if have else 'blocos dirigidos à necessidade declarada; sem reescrita automática, não atesta acervo ou vigência'),
                      'next':'Conferir validade, exceções e uso com revisor jurídico independente.',
                      'humanReview':'pendente'})
        items[-1].pop('newClaimIds')
    write(target/'data/knowledge.json',k)
    write(report/'editorial-afirmacoes.json',dict(date=CHECKED,firstRound=len(before_claims),currentRound=len(claims),total=len(before_claims)+len(claims),historical='../v23/editorial-afirmacoes.json',claims=claims))
    write(report/'editorial-inventario.json',dict(baseline='2.3-dd61649136e05016',date=CHECKED,total=len(items),
        priorGapsAddressed=len(pending),uniqueObjectsWithBlocks=sum(bool(s.get('blocks')) for s in s1.values()),items=items))
    print(f'{len(claims)} blocos; {len(pending)} lacunas da 2.3; {len(items)} objetos; {len(k["sources"])} fontes canônicas (antes de contar a tabela INPI separada).')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--baseline',type=Path,required=True)
    ap.add_argument('--target',type=Path,default=ROOT)
    a=ap.parse_args()
    apply(a.baseline,a.target)
