"""Apply the versioned v2.3 editorial addendum and generate F11 evidence.

Usage: python tools/editorial_v23.py --baseline PATH-TO-UNZIP/portal-juridico
No network. Official documents are referenced, not redistributed.
"""
import argparse
from collections import Counter
from copy import deepcopy
from datetime import date
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from legal_refs import resolve

ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'docs/quality/v23'
CHECKED='2026-12-12'
ROLE='Edição técnica assistida; responsável pela revisão jurídica independente a definir'
CAMARA_LDA='https://www2.camara.leg.br/legin/fed/lei/1998/lei-9610-19-fevereiro-1998-365399-normaatualizada-pl.html'
CAMARA_SOFT='https://www2.camara.leg.br/legin/fed/lei/1998/lei-9609-19-fevereiro-1998-364738-normaatualizada-pl.html'
CAMARA_LPI='https://www2.camara.leg.br/legin/fed/lei/1996/lei-9279-14-maio-1996-374644-normaatualizada-pl.html'
SECRETARIA_GUIA='https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_hipoteses_legais_tratamento_de_dados_pessoais_legitimo_interesse'
OFFICIAL_ALTS={'lgpd':('Câmara dos Deputados','Lei nº 13.709/2018','2018-08-15','https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html'),
               'autor':('Câmara dos Deputados','Lei nº 9.610/1998','1998-02-20',CAMARA_LDA),
               'soft':('Câmara dos Deputados','Lei nº 9.609/1998','1998-02-20',CAMARA_SOFT),
               'pi':('Câmara dos Deputados','Lei nº 9.279/1996','1996-05-15',CAMARA_LPI),
               'anpd_encarregado':('ANPD','Resolução CD/ANPD nº 18/2024','2024-07-17','https://bibliotecadigital.mj.gov.br/bitstream/1/13151/1/RES_ANPD_2024_18.html')}
OFFICIAL_NOTES={
    'anpd_rcis':('ANPD','Resolução CD/ANPD nº 15/2024','2024-04-26'),
    'anpd_rtid':('ANPD','Resolução CD/ANPD nº 19/2024','2024-08-23'),
    'anpd_porte':('ANPD','Resolução CD/ANPD nº 2/2022','2022-01-28'),
    'anpd_ue':('ANPD','Resolução CD/ANPD nº 32/2026','2026-01-27'),
    'anpd_dosi_mj':('ANPD','Resolução CD/ANPD nº 4/2023','2023-02-27'),
    'eca_idade':('ANPD','Anúncio de guia de aferição de idade','2026-12-09'),
    'eca_des_age':('ANPD','Despacho Decisório CD/ANPD nº 218/2026, DOU nº 233, seção 1, p. 143','2026-12-11'),
    'ecad':('Congresso Nacional','Lei nº 15.211/2025','2025-09-17'),
    'mci':('Congresso Nacional','Lei nº 12.965/2014','2014-04-24'),
    'lai':('Congresso Nacional','Lei nº 12.527/2011','2011-11-18'),
    'hd':('Congresso Nacional','Lei nº 9.507/1997','1997-11-13'),
}
# Datas de vigência registradas apenas para a aplicação relevante neste recorte.
IN_FORCE={'ecad':'2026-03-17 (art. 41-A, incluído pela Lei 15.352/2026)',
          'anpd_ue':'2026-01-27 para operação no alcance da decisão',
          'anpd_rcis':'2024-04-26 (publicação; conferir atos supervenientes)',
          'anpd_encarregado':'2024-07-17 (publicação; conferir atos supervenientes)',
          'anpd_dosi_mj':'2023-02-27 (publicação; consulta de 2026 não é norma)'}

def source(title, url, publisher, status, published=None):
    return {'title':title,'url':url,'status':status,'publisher':publisher,'published':published,'uploaded':False,'anchors':[],'checked':CHECKED}

ADDITIONS={
    'anpd_guia_legitimo':source('Guia ANPD: hipóteses legais e legítimo interesse',SECRETARIA_GUIA,'ANPD','guia orientativo, não é norma'),
    'anpd_dosi_mj':source('Resolução CD/ANPD 4/2023 · Dosimetria, espelho oficial','https://bibliotecadigital.mj.gov.br/bitstream/1/9179/2/RES_ANPD_2023_4.html','ANPD','regulamento de sanções administrativas','2023-02-27'),
    'mci_stf_tema533':source('STF · Andamento do Tema 533 de repercussão geral','https://portal.stf.jus.br/jurisprudenciaRepercussao/verAndamentoProcesso.asp?classeProcesso=RE&incidente=5217273&numeroTema=533','STF','precedente e andamento oficial; verificar modulação e embargos'),
    'eca_des_age':source('ANPD · Deliberação do Conselho Diretor (aferição de idade)','https://pesquisa.in.gov.br/imprensa/servlet/INPDFViewer?jornal=515&pagina=143&data=11/12/2026&captchafield=firstAccess','ANPD','ato administrativo publicado no DOU; altera o cronograma de aferição de idade','2026-12-11'),
    'autor_camara':source('Câmara · Lei nº 9.610/1998 atualizada',CAMARA_LDA,'Câmara dos Deputados','lei federal consolidada pela Câmara','1998-02-20'),
    'soft_camara':source('Câmara · Lei nº 9.609/1998 atualizada',CAMARA_SOFT,'Câmara dos Deputados','lei federal consolidada pela Câmara','1998-02-20'),
    'pi_camara':source('Câmara · Lei nº 9.279/1996 atualizada',CAMARA_LPI,'Câmara dos Deputados','lei federal consolidada pela Câmara','1996-05-15'),
}
# Compatibility with the development snapshot before the final act was found.
OLD_DRAFT={'eca_des_age':source('ANPD · Deliberação do Conselho Diretor (aferição de idade)','https://www.gov.br/anpd/pt-br/assuntos/deliberacoes-do-conselho-diretor/circuitos-deliberativos-ano-2026/cd-38-2026-votos.pdf/@@display-file/file','ANPD','processo de deliberação; inclui votos')}
assert date.fromisoformat(CHECKED)

def read(p): return json.loads(p.read_text(encoding='utf-8'))
def write(p,v): p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def sections(k): return {p['id']+'/'+s['id']:s for p in k['pages'] for s in p['sections']}
def strip_ref(r): return {k:r[k] for k in ['source','article']}

def blocks(k):
    seen=set()
    for n,row in enumerate((DOC/'editorial-blocos.tsv').read_text(encoding='utf-8').splitlines(),1):
        if not row.strip() or row.startswith('#'): continue
        topic,id,title,basis,refs,text=map(str.strip,row.split('|',5))
        assert re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',id) and (topic,id) not in seen,(n,id)
        seen.add((topic,id))
        assert basis in {'explicação','orientação','precedente'},n
        assert text==text.strip() and not re.search(r'[—–]',text),n
        entries=[]
        for ref in refs.split(';'):
            sid,number,locator=map(str.strip,ref.split(':',2))
            assert sid in k['sources'] and re.fullmatch(r'(?:\d+(?:-[a-z])?)?',number) and locator,(n,ref)
            entries.append({'source':sid,'article':number,'locator':locator})
        assert entries
        yield topic,dict(id=id,title=title,text=text,refs=entries,basis=basis)

def identity(kref):
    s=kref.get('publisher')
    if s: return s
    u=urlsplit(kref['url'])
    if 'stf.jus.br' in u.hostname: return 'STF'
    if 'inpi.gov.br' in u.hostname or '/inpi/' in u.path: return 'INPI'
    if 'anpd' in u.path: return 'ANPD'
    if 'camara.leg.br' in u.hostname: return 'Câmara dos Deputados'
    if 'planalto.gov.br' in u.hostname: return 'Presidência da República'
    if '/bn/' in u.path: return 'Fundação Biblioteca Nacional'
    return None

PENDING={
'lgpd/anonimizacao':'Conferir novos parâmetros de reidentificação e exemplo de agrupamento seguro com avaliador.',
'direitos-autorais/violacao':'Detalhar preservação lícita de indícios, remoção voluntária, suspensão e reparação sem supor autoria.',
'direitos-autorais/musica':'Verificar execução pública, licença audiovisual e gravações alternativas por edição e canal.',
'patentes/definicao':'Comparar reivindicações, invenção e modelo de utilidade com exemplos compreensíveis.',
'patentes/procedimento':'Conferir documentos obrigatórios, publicação antecipada e sigilo.',
'patentes/vigencia':'Conferir datas de transição, modulação da ADI e extinção por falta de anuidade.',
'patentes/licenca':'Conferir averbação, tipos de licença e efeitos perante terceiros.',
'patentes/divulgacao':'Conferir alcance territorial, prioridade e prova de divulgação anterior ao depósito.',
'patentes/indeferimento-nulidade':'Conferir exigência, cabimento de recurso e iniciação de nulidade.',
'marcas/vigencia':'Verificar marcos para renovação, concessões em regimes diferentes e exceções.',
'marcas/nulidade':'Conferir legitimidade, termos inicial e final nas vias administrativa e judicial.',
'marcas/busca-classificacao':'Exemplos de classes e comparação de sinais sem presumir o resultado do INPI.',
'marcas/indicacoes-geograficas':'Examinar regulamentos de uso e prova de procedência/distinção, mantendo IP e DO separadas.',
'software/violacao':'Conferir escopo de medidas civis e das hipóteses penais, sem indicar uma condenação.',
'software/interoperabilidade':'Verificar limites de citação, uso exclusivo e casos de redistribuição sem confundir exceções.',
'internet/integracoes':'Separar recursos externos, licenças, consentimento, retenção e logs reais.',
'internet/registros':'Separar obrigação de preservação, requisição cautelar, acesso e hipótese de provedor não econômico.',
'internet/decretos-marco':'Conferir decretos e canais com recorte por dever, tipo de provedor e alcance temporal.',
'internet/prazo-lai':'Conferir prorrogação, recurso e diferenças de procedimento entre esferas.',
'procedimentos/preparar':'Ajudar a distinguir as peças comprovantes de autoria, titularidade e registro por ativo.',
'procedimentos/defesa':'Desambiguar ato administrativo, reação a terceiro e orientação sobre assistência profissional.',
'procedimentos/consumo-online':'Conferir relação de consumo, deveres de informação e arrependimento com condições setoriais.',
'procedimentos/antes-de-publicar':'Ligar conferência de distribuição, dados e ativos ao dossiê sem presumir autorização.',
'responsabilidade/tipos':'Separar competências, marcos e nexo nos três regimes com exemplos.',
'responsabilidade/autor':'Conferir os dispositivos de edição fraudulenta, sanção e prova de tiragem.',
'responsabilidade/dano-civil':'Aprofundar ato, nexo, prova e responsabilidade sem culpa em hipóteses exemplificativas.',
'responsabilidade/pena-multa':'Revisar faixas, dias-multa, base temporal e critérios do juízo.'}

def apply(baseline,target):
    orig=read(baseline/'data/knowledge.json')
    path=target/'data/knowledge.json'
    k=read(path)
    s0,s1=sections(orig),sections(k)
    assert list(s0)==list(s1) and len(s0)==73
    k['edition']['edition']='2.3'
    before=len(k['sources'])
    for sid,record in ADDITIONS.items():
        assert sid not in k['sources'] or k['sources'][sid] in (record,OLD_DRAFT.get(sid)),sid
        k['sources'][sid]=record
    # Alternative HTML consolidated sources are explicit links, not fictitious anchor URLs.
    alt={'lgpd':'lgpd_camara','autor':'autor_camara','soft':'soft_camara','pi':'pi_camara'}
    acts=read(target/'data/laws.json')
    k_evidence=deepcopy(k)
    k_evidence['localArticles']={law:list(art) for law,art in acts.items()}
    content={}
    claims=[]
    for topic,b in blocks(k):
        assert topic in s1,topic
        content.setdefault(topic,[]).append(b)
        evidence_refs=[]
        for r in b['refs']:
            sid=r['source']
            site=k['sources'][sid]
            fallback=site['url']
            publisher,act,published,direct=(*OFFICIAL_NOTES.get(sid,(identity(site),site['title'],site.get('published'))),fallback)
            if sid in OFFICIAL_ALTS:
                publisher,act,published,direct=OFFICIAL_ALTS[sid]
            evidence_refs.append(dict(
                source=sid,organ=publisher,act=act,device=r['article'] or None,subdivision_or_section=r['locator'],
                officialURL=direct,portalTarget=resolve(k_evidence,r),
                publication=published,access=CHECKED,effectiveWhenVerified=IN_FORCE.get(sid),
                status='fonte oficial consultada para este recorte; alcance temporal além do indicado não auditado',
            ))
        claims.append(dict(id=f"{topic}/{b['id']}",object=topic,title=b['title'],excerpt=b['text'],
                nature=b['basis'],status='conferência técnica de referência; revisão independente pendente',
                reviewer=ROLE,reviewResult=None,checked=CHECKED,references=evidence_refs))
    for topic,new in content.items():
        sec=s1[topic]
        old=sec.pop('blocks',[])
        known_ids={b['id'] for b in new}
        if old:
            suffix='\n\n'+'\n\n'.join(b['text'] for b in old)
            assert sec['detail'].endswith(suffix),topic
            sec['detail']=sec['detail'][:-len(suffix)]
            assert {b['id'] for b in old}==known_ids,topic
        sec['detail']+='\n\n'+'\n\n'.join(b['text'] for b in new)
        sec['blocks']=new
        refs=sec.setdefault('refs',[])
        for b in new:
            for r in b['refs']:
                rr=strip_ref(r)
                alternatives=[rr]
                if rr['source'] in alt:
                    alternatives.append({'source':alt[rr['source']],'article':''})
                for variant in alternatives:
                    if variant not in refs: refs.append(variant)
        sec['review']={'checked':'12/12/2026','status':'Novos trechos confrontados com fonte oficial no recorte indicado. Revisão jurídica independente pendente.'}
    assert len(content)>30
    write(path,k)
    out=target/'docs/quality/v23'
    write(out/'editorial-afirmacoes.json',dict(date=CHECKED,nature='texto explicativo de autoria do projeto; não é transcrição nem parecer',
       scope='novos blocos enumerados; o inventário legado separado é estrutural e não implica conferência frase a frase',
       total=len(claims),claims=claims))
    states=[]
    for id0,bef in s0.items():
        aft=s1[id0]; change=id0 in content
        cited_baseline=deepcopy(k_evidence)
        citations=[resolve(cited_baseline,r) for r in bef.get('refs',[])]
        assert all(x is not None for x in citations),id0
        states.append(dict(id=id0,title=aft['title'],route=f'temas/{id0}/index.html',
           priority='P0' if id0.split('/')[0] in {'lgpd','direitos-autorais','software'} else 'P1',
           visitorNeed=bef['summary'],
           priorGap='Na versão 2.2, a explicação não desenvolvia separadamente: '+', '.join(b['title'] for b in content[id0])+'.' if change else PENDING[id0],
           after='acréscimos com fonte por bloco; texto anterior preservado' if change else 'preservado, não reavaliado por afirmação',
           detailWordsBefore=len(bef['detail'].split()),detailWordsAfter=len(aft['detail'].split()),
           technicalStatus='parcial' if change else 'não iniciado nesta rodada',
           newClaimIds=[id0+'/'+p['id'] for p in content.get(id0,[])],
           priorRefStates=dict(Counter(x['anchorState'] for x in citations)),
           worksWith=aft.get('related',[]),
           next='Revisar os novos blocos e o conteúdo anterior, exceções e vigência com pessoa habilitada.' if change else PENDING[id0],
           reviewer=ROLE,humanReview='pendente'))
    write(out/'editorial-inventario.json',dict(reference='2.2-5139a12c2a901129',date=CHECKED,objects=len(states),
         changed=len(content),preserved=len(states)-len(content),claims=len(claims),items=states))
    print(f"{len(claims)} blocos em {len(content)} objetos; {len(states)} inventariados; fontes {before} → {len(k['sources'])}")
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline',required=True,type=Path)
    p.add_argument('--target',type=Path,default=ROOT)
    args=p.parse_args()
    apply(args.baseline.resolve(),args.target.resolve())
