"""Review only the 70 outstanding cases of the frozen v2.4 F11.

Use the published Câmara captures from v2.4, the owner-supplied Pesquisa.zip,
and the official decisions/altering acts listed in docs/quality/v25/editorial.md.
Default is dry-run. --write-candidate changes only law text, reader review, and F11.
"""
import argparse
from collections import Counter
from html import unescape
import json
from pathlib import Path
import re
from zipfile import ZipFile
from editorial_law_audit import A, article_id, digest, hierarchy, html_text, norm, output, read, space
from editorial_law_audit_v24 import SPEC24, extract, rows_from, without_notes

ROOT=Path(__file__).resolve().parents[1]
DATE='2026-12-12'
CAM='https://www2.camara.leg.br/legin/fed/lei/'
STF='https://portal.stf.jus.br/processos/'
ACTS={
 '869':('STF · Julgamento da ADI 869',STF+'detalhe.asp?incidente=1563583','adi869.htm'),
 '2404':('STF · Julgamento da ADI 2404',STF+'listarProcessos.asp?classe=ADI&numeroProcesso=2404','adi2404.htm'),
 '12010':('Lei 12.010/2009 · Adoção e poder familiar',CAM+'2009/lei-12010-3-agosto-2009-590057-norma-pl.html','eca12010.html'),
 '13509':('Lei 13.509/2017 · Promulgação de partes vetadas',CAM+'2017/lei-13509-22-novembro-2017-785783-promulgacaodevetos-154911-pl.html','eca13509.html'),
 '14811':('Lei 14.811/2024 · Redação dada ao ECA, art. 247 § 1º',CAM+'2024/lei-14811-12-janeiro-2024-795244-publicacaooriginal-170834-pl.html','eca14811.html'),
 '15555':('Lei 15.555/2026 · Alteração do art. 54, publicação original',CAM+'2026/lei-15555-26-novembro-2026-800231-publicacaooriginal-182159-pl.html','eca15555.html'),
 '15450':('Lei 15.450/2026 · Art. 14 § 6º e cláusula de vigência',CAM+'2026/lei-15450-30-junho-2026-799437-publicacaooriginal-180138-pl.html','eca15450.html'),
 '9455':('Lei 9.455/1997 · Revogação do art. 233',CAM+'1997/lei-9455-7-abril-1997-349431-norma-pl.html',None),
 '13431':('Lei 13.431/2017 · Revogação do art. 248','https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13431.htm',None),
 '10196':('Lei 10.196/2001 · Disposições transitórias de patentes','https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10196.htm',None),
 '260-e':('Lei 12.594/2012 · Texto que acrescentou o art. 260-E ao ECA','https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12594.htm',None),
 '198':('STJ · Caso de prazo da Defensoria em procedimento regido pelo ECA','https://scon.stj.jus.br/SCON/GetInteiroTeorDoAcordao?dt_publicacao=22%2F05%2F2026&num_registro=202600638701#page=6',None),
 'senado-lgpd':('Senado Federal · Compilação da LGPD, 2ª ed. de 2026','https://www2.senado.leg.br/jspui/bitstream/id/962304/1/Lei_geral_protecao_dados_pessoais_2ed_2026.pdf#page=40',None),
}

# Para comparar, sem alterar a grafia da fonte: notas parentéticas não legislativas,
# locuções de substituição expressa, e numerais ordinais mergulhados em estilos HTML.
NOTE=re.compile(r'\(\s*(?:(?:vide(?: Constituição Federal)?|regulamento)|expressão[^)]{1,220}?substituída[^)]{1,190}|parágrafo vetado pelo presidente[^)]{1,320})\)',re.I)
MARK=re.compile(r'\((revogad[oa]|vetad[oa])\b[^)]*\)\s*[.]?',re.I)
ORD=re.compile(r'(?P<n>\d+)\s*(?:º|°|(?<=\d)\s+o)(?=\W|$)',re.I)
HREFS={'19-a':'13509','19-b':'13509','54':'15555','247':'869','249':'12010','254':'2404','233':'9455','248':'13431','14':'15450'}
OLD_PROBLEMS=frozenset(['diferenca_textual_pendente','variante_de_espelhos_pendente','remissao_forma_pendente'])
ARCH={'eca':'Pesquisa/L8069.html','pi':'Pesquisa/L9279.htm','lgpd':'Pesquisa/L13709compilado.htm','soft':'Pesquisa/L9609.htm'}
# Explicitly enumerate risk-bearing recoveries. Never apply diffs in bulk.
WHOLE_ARCH_ECA=frozenset('14 21 23 24 36 45 49 54 57 129 132 148 155 157 162 169 190-a 197-c 201 249 250 258-a 258-b'.split())
VARIANTS={('eca','33'):'crase em locução, sem mudança dos deveres enumerados',
 ('eca','94'):'singular/plural em expressão de proteção; o dever não foi reescrito',
 ('eca','102'):'concordância nominal no § 2º; citações literais devem indicar o espelho',
 ('eca','120'):'concordância e grafia na descrição do regime; não é dado de cálculo',
 ('eca','143'):'grafia É/E no caput; retenção da cópia e do sentido proibitivo',
 ('eca','175'):'grafia, crase e hifenização; conferir a fonte literal',
 ('eca','196'):'Planalto “dos autos do Ministério”; Câmara “dos autos ao Ministério”. Nenhum prazo ou destinatário deve ser inferido deste conflito.',
 ('eca','221'):'“juízos”/“juízes” em espelhos diversos; não modificar o sujeito do dever por analogia',
 ('eca','256'):'“atribuída”/“atribuído” nos espelhos; preservada a grafia do arquivo e recuperada a pena cotejada',
 ('eca','261'):'crase incidental no início; sem forma nova estabilizada',
 ('eca','267'):'vírgula e marcador ordinal da remissão; não converter disposições finais em regra de cálculo',
 ('soft','14'):'Câmara “em grosseiro”, Planalto arquivado “erro grosseiro”; literal depende de conferência do DOU',
 ('lgpd','55-f'):'Câmara omite “deste artigo”, Senado 2026 e Planalto arquivado o incluem; preservar sem extrapolar para outras remissões',
}
RISK_PENDING={('eca','198'):'A redação ainda remete ao CPC de 1973, com incisos revogados. O evento e as disposições posteriores precisam ser examinados; não calcular prazo recursal por esta cópia.',
 ('eca','263'):'O dispositivo transcreve alterações penais de 1990. Não é leitura do Código Penal em vigor; conferir cada dispositivo no diploma de destino antes de usar.',
}
EXPLICIT_ECA_STATUSES={
 '14':'O § 5º consta nos dois espelhos; um lapso de estilo o ocultava. O § 6º foi incluído pela Lei 15.450/2026, que prevê 180 dias após publicação de 01/07/2026. O trecho futuro não entrou na transcrição em 12/12/2026.',
 '54':'Lei 15.555/2026, DOU 27/11/2026: incisos I e VII e § 3º com nova redação; inciso II revogado. Aberto o link oficial para a data e o texto.',
 '249':'O art. 3º da Lei 12.010/2009 substituiu a expressão antiga por poder familiar. A redação antiga continua na fonte histórica; a linha autônoma de pena volta à cópia.',
 '250':'A Lei 12.038/2009 alterou o caput e acrescentou os §§ 1º e 2º. A cópia tem essas linhas; o parser as recolocava no histórico devido ao sobrescrito.',
 '258-a':'A faixa que estava numa linha independente voltou à transcrição. A sanção administrativa do ECA não é o teto de multa da LGPD.',
 '258-b':'A faixa que estava numa linha independente voltou à transcrição. A sanção administrativa do ECA não é o teto de multa da LGPD.',
}
PH247='ou a suspensão da programação da emissora até por dois dias, bem como da publicação do periódico até por dois números'
PH254='em horário diverso do autorizado'
EDU='Conferência técnica e editorial; revisão jurídica independente pendente.'

def annotation(s):
    s=MARK.sub(lambda m:'('+m[1].lower()+')',s)
    s=NOTE.sub('',s)
    return re.sub(r'\(vetado\)[.\s]*\(vetado\)','(vetado)',s,flags=re.I)

def sig(s,mechanical=False):
    s=annotation(s)
    s=ORD.sub(lambda m:m['n'],s)
    s=without_notes([s])
    if mechanical:
        s=re.sub(r'[^\w]','',s)
    return s

def sigs(s,mechanical=False):
    return [sig(x,mechanical) for x in s]

def local_act(s):return dict(text=space(s),historical=False)
def local_history(x):return {**x,'historical':True}

def strip_html(blob):
    return space(unescape(re.sub(r'<[^>]*>',' ',html_text(blob))))

def archive_article(rows,num):
    found=[i for i,(p,h) in enumerate(rows) if (m:=A.match(p)) and article_id(m)==num]
    assert len(found)==1,(num,found)
    i=found[0]
    output=[]
    for j,(p,h) in enumerate(rows[i:],i):
        if j!=i and p and (A.match(p) or re.match(r'^(?:Capítulo|Seção|Subseção|Brasília|Disposições Finais)',p,re.I)):break
        if p and (j==i or re.match(r'^(?:§|Parágrafo|[IVXLCDM]+\s*[-–.]|[a-z]\)|\d+\.|Pena\s*[-–]|Medida Administrativa\s*[-–])',p,re.I)):
            if h and re.fullmatch(r'[º°o\s]+',h):
                # HTML can mark only an ordinal glyph as struck; regularize the positioning for matching.
                p=re.sub(r'^(§\s*\d+)(?=\s+[A-Za-zÁÉÍÓÚÀáéíóúà])',r'\1º',p,count=1)
            output.append(p)
    return output

def existing_history(previous,current):
    sigs_current=set(sigs(current,True))
    return [r for r in previous if r['historical'] and sig(r['text'],True) not in sigs_current
            and not re.search(r'pátrio poder\s+poder familiar',r['text'],re.I)]

def source_obj(key):
    return dict(title=ACTS[key][0],url=ACTS[key][1]) if key else None

def resolve(old,cam,archive):
    law,num=old['law'],old['article']
    key=law,num
    prior=archive[1]
    texts=[p['text'] for p in prior if not p['historical']]
    current=cam[num]['live']
    r=dict(disposition='pendente_texto_residual',notice='A comparação apresentou diferenças que ainda não foram isoladas. Confira a redação oficial antes de usar este dispositivo.',restrict=True,temporalState='desconhecido',authority=None,result=prior)
    if law=='eca' and num in ('247','254'):
        assert any((PH247 if num=='247' else PH254) in p['text'] for p in prior if p['historical'])
        assert any('inconstitucional' in t.lower() for t in current)
        assert (PH247 if num=='247' else PH254) in ' '.join(current)
        original=archive_article(archive[0],num)
        assert any('Pena' in s for s in original)
        if num=='247':
            assert len(current)==4 and current[3].startswith('§ 2º')
            assert len(original)==4 and PH247 not in original[3] and 'apreensão da publicação' in original[3]
            active=[*original[:3],original[3].split(' (Expressão',1)[0].rstrip('.')+'.']
            msg='ADI 869: o STF afastou a parte do § 2º sobre suspender programação ou publicação. O julgamento não retirou a previsão de apreensão nem o restante do artigo. A redação do § 1º decorre da Lei 14.811/2024.'
        else:
            assert len(current)==2 and len(original)==2 and PH254 not in original[0]
            head=original[0].split(' (Expressão',1)[0]
            assert 'ou sem aviso' in head
            active=[head,original[1]]
            msg='ADI 2404: o STF afastou o trecho sobre horário diverso do autorizado, sem retirar o dever de aviso de classificação em rádio e TV. A linha de sanção não pode ser aplicada à hipótese afastada. A íntegra anterior está no histórico.'
        r.update(disposition='efeito_parcial_adi',notice=msg,authority=source_obj(HREFS[num]),result=[*existing_history(prior,active),*map(local_act,active)])
    elif law=='eca' and num in ('233','248'):
        assert not texts and len(current)==1 and 'revogado' in current[0].lower()
        r.update(disposition='revogado_confirmado',temporalState='revogado',notice='O texto anterior consta apenas como histórico. A fonte alteradora confirma a revogação; não usar como regra ou sanção corrente.',authority=source_obj(HREFS[num]))
    elif law=='eca' and num in WHOLE_ARCH_ECA:
        original=archive_article(archive[0],num)
        left=sigs(original,True)
        right=sigs(current,True)
        # For verified markers, keep the DOU-linked literal from the Câmara when the archive only shows a link.
        if num in ('14','54','162'):
            # § 6 of art.14 is only a future-law reference. It is not a text to add.
            current=[p for p in current if not (num=='14' and p.startswith('§ 6') and re.search(r'\bVide Lei',p))]
            # For 162, the revoked §1 marker already exists in archive with exact same state; keep the source form to make it visible.
            right=sigs(current,True)
        if num=='148':
            # Only the known singular/crase variant in inc. VI may differ.
            excluded=lambda v: not v.startswith('viaplicarpenalidadesadministrativas')
            if [v for v in left if excluded(v)]==[v for v in right if excluded(v)] and len(left)==len(right):
                r.update(disposition='reparo_e_variante_preservada',result=[*existing_history(prior,original),*map(local_act,original)],
                         notice='Alíneas antes omitidas foram restauradas. O inciso VI mantém a grafia do Planalto arquivado; o espelho da Câmara varia em crase e número.')
        if left==right:
            r.update(disposition='reparo_com_duas_fontes',result=[*existing_history(prior,original),*map(local_act,original)],restrict=False,
                     notice=EXPLICIT_ECA_STATUSES.get(num,'A cópia recupera partes que o parser omitiu ou marcou como antigas. A conferência usou a captura original e o texto atualizado da Câmara; não determina a incidência num caso concreto.'),
                     authority=source_obj(HREFS.get(num)))
            if num=='190-a':
                r.update(restrict=True,notice='Parágrafos ausentes foram cotejados e restaurados. As remissões internas do § 1º e § 2º não autorizam formar prazo ou orientação operacional no portal.')
        elif num in ('54','162'):
            # This is allowed only if all non-marker Câmara paragraphs except the already compared
            # punctuation have corresponding evidence, in the same order, in the original archive.
            c=[x for x in right if 'revogado' not in x]
            o=[x for x in left if 'revogado' not in x]
            if c==o:
                r.update(disposition='reparo_com_revogacao_parcial',result=[*existing_history(prior,current),*map(local_act,current)],restrict=num=='162',
                         notice=EXPLICIT_ECA_STATUSES.get(num,'O § 1º é revogado; atos e prazos restantes precisam do evento processual aplicável.'),authority=source_obj(HREFS.get(num)))
    elif law=='eca' and num=='256':
        original=archive_article(archive[0],num)
        if len(original)==len(current)==2 and sig(original[1],True)==sig(current[1],True):
            r.update(disposition='reparo_e_variante_preservada',result=[*existing_history(prior,original),*map(local_act,original)],
                     notice='Linha de pena recolocada após confronto de duas fontes. Há diferença de concordância no caput entre Planalto e Câmara, mantida sem arbitragem.')
    elif law=='eca' and num=='260-e':
        assert any(t.startswith('III - considerar') for t in texts) and any(t.startswith('II - considerar') for t in current)
        r.update(disposition='variante_oficial_preservada',authority=source_obj('260-e'),
          notice='O ato que acrescentou o art. 260-E (Lei 12.594/2012) e a cópia local usam inciso III para avaliação de bens doados. A Câmara exibe II. Não renumerar pela compilação nem usar para cálculo tributário.')
    elif law=='eca' and num in ('198','260'):
        only_without_revoked=[s for s in current if not re.match(r'^(?:[IVX]+\s*-|§\s*\d+º)\s*\(Revogado',s,re.I)]
        if sigs(only_without_revoked,True)==sigs(texts,True):
            r.update(disposition='revogacao_parcial_identificada',
                     notice=RISK_PENDING[key] if num=='198' else 'O § 1º foi revogado pela Lei 9.532/1997. A cópia mantém o histórico e não calcula deduções de imposto.',
                     authority=source_obj('198') if num=='198' else None)
    elif key in RISK_PENDING:
        r['notice']=RISK_PENDING[key]
        if num=='263':
            r.update(disposition='ato_alterador_historico',temporalState='historico')
    elif law=='pi' and num in ('229','229-a','229-b'):
        r.update(disposition='transicao_confirmada_literal_variavel',authority=source_obj('10196'),
          notice='Disposição transitória para pedidos antigos, com marcos e remissões próprios. A Lei 10.196/2001 confirma a referência à legislação anterior; os espelhos variam na grafia. Não é prazo para depósito novo.')
    elif key in VARIANTS:
        problem=VARIANTS[key]
        r.update(disposition='variante_oficial_preservada',notice=problem[0].upper()+problem[1:]+'.',authority=source_obj('senado-lgpd' if key==('lgpd','55-f') else None))
    elif law=='eca' and num=='51':
        if sigs(texts,True)==sigs([x for x in current if not (x.startswith('§ 4') and 'revogado' in x.lower())],True):
            r.update(disposition='revogacao_de_paragrafo_confirmada',notice='O § 4º anterior está revogado. Os outros parágrafos foram comparados sem retirar seu histórico.',restrict=False)
    elif sigs(texts)==sigs(current) or sigs(texts,True)==sigs(current,True):
        r.update(disposition='nota_tipografia_isolada',notice='Diferença isolada em nota editorial, marcador ou pontuação; não é prova de vigência geral.',restrict=False)
        if law=='eca' and num in ('19-a','19-b'):
            r.update(disposition='promulgacao_parcial_confirmada',notice='Os parágrafos promulgados em 2018 estão separados do marcador do veto anterior. A promulgação não reescreve os demais prazos.',authority=source_obj('13509'))
    return r

def run(baseline,official,original,supplement,write):
    frozen=read(baseline/'docs/quality/v24/editorial-diff-dispositivos.json')
    prior=read(baseline/'data/laws.json')
    schema=read(baseline/'data/legal-device-review.json')
    olditems=[p for p in frozen['items'] if p['disposition'] in OLD_PROBLEMS]
    assert len(olditems)==70
    capture={law:official/meta['file'] for law,meta in frozen['sources'].items()}
    cam={}
    for law in {row['law'] for row in olditems}:
        blob=capture[law].read_bytes()
        assert digest(blob)==frozen['sources'][law]['sha256'],law
        cam[law],_=extract(law,blob)
    with ZipFile(original) as z:
        blob=z.read(ARCH['eca'])
        originals={m['arquivo']:m['sha256'] for m in read(baseline/'research/manifesto.json')}
        assert originals[ARCH['eca']]==digest(blob)
        ark=rows_from(blob,'eca',True)
    supplemental={}
    for code,(title,url,filename) in ACTS.items():
        if filename and (supplement/filename).is_file():
            raw=(supplement/filename).read_bytes()
            supplemental[code]=dict(title=title,url=url,sha256=digest(raw))
    # Operative changes require checking the accompanying decision or alteration independent of the consolidated copy.
    shots=read(ROOT/'docs/quality/v25/editorial-precedentes.json')
    assert shots['authority']=='Supremo Tribunal Federal'
    for code,article in {'869':'eca/247','2404':'eca/254'}.items():
        row=shots['decisions'][code]
        assert row['article']==article and row['judgmentURL']==ACTS[code][1] and row['professionalReview'] is None
        if code not in supplemental:
            supplemental[code]={'title':ACTS[code][0],'url':row['judgmentURL'],'sha256':None,'mode':'conferência oficial de processo e informativo; captura HTTP bruta indisponível no ambiente'}
    for code,phrases in {'15555':('Revoga-se o inciso II','Esta Lei entra em vigor'), '14811':('corrente de vídeo',),
                         '13509':('Podem ser padrinhos',),'15450':('entra em vigor','180'), '12010':()}.items():
        act=supplemental.get(code)
        if not act:
            raise ValueError(f'Missing primary evidence {code}; no write.')
        txt=strip_html((supplement/ACTS[code][2]).read_bytes()).lower()
        assert all(p.lower() in txt for p in phrases),(code,phrases)
    records=[]
    for ri in olditems:
        law,num=ri['law'],ri['article']
        old=prior[law][num]
        result=resolve(ri,cam[law],(ark,old))
        new=result.pop('result')
        meta=schema['devices'][law][num]
        meta.update(verifiedComparison=result['disposition'],readerNotice=result['notice'],authoritySource=result['authority'],
                    restrictAffirmative=result['restrict'],checked=DATE,temporalState=result['temporalState'],
                    subdivisions=hierarchy(num,new))
        if old!=new:
            prior[law][num]=new
        records.append({**result,'law':law,'article':num,'prior':ri['disposition'],'officialURL':ri['officialURL'],
                         'changed':old!=new,'previousHash':digest(json.dumps(old,ensure_ascii=False)),
                         'currentHash':digest(json.dumps(new,ensure_ascii=False)),
                         'officialCaptureHash':frozen['sources'][law]['sha256'],'reviewStatus':EDU})
    vacancy=schema['devices']['eca']['10-a']
    assert vacancy['temporalState']=='vacatio_legis' and '10-a' not in prior['eca']
    vacancy.update(readerNotice='O art. 10-A não integra a cópia local: a Lei 15.556/2026 prevê início após 180 dias da publicação oficial. Não usar o texto futuro como regra atual.',
        authoritySource={'title':'Lei 15.556/2026 · Publicação original e art. 5º','url':CAM+'2026/lei-15556-27-novembro-2026-800239-publicacaooriginal-182176-pl.html'},restrictAffirmative=True)
    schema.update(edition='2.5',checked=DATE)
    counts=dict(Counter(x['disposition'] for x in records))
    report=dict(checked=DATE,previousBuild='2.4-f74c1d9fb9c3c8a0',items=records,legalReview='pendente',counts=counts,
                supplementedPrimaryCaptures=supplemental,snapshot=frozen['sources'],changed=sum(x['changed'] for x in records),
                restrictions=sum(x['restrict'] for x in records),method='Cotejo de arquivos originais, leis alteradoras e decisões; status técnico, não vigência certificada.')
    assert sum(map(len,prior.values()))==950
    print(json.dumps({k:report[k] for k in ('counts','changed','restrictions')},ensure_ascii=False))
    for x in records:
        if x['disposition']=='pendente_texto_residual':print(x['law'],x['article'],x['disposition'])
    if write:
        output(ROOT/'data/laws.json',prior)
        output(ROOT/'data/legal-device-review.json',schema)
        output(ROOT/'docs/quality/v25/editorial-diff-dispositivos.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline',type=Path,required=True)
    p.add_argument('--official',type=Path,required=True)
    p.add_argument('--original-zip',type=Path,required=True)
    p.add_argument('--supplement',type=Path,required=True)
    p.add_argument('--write-candidate',action='store_true')
    a=p.parse_args()
    run(a.baseline,a.official,a.original_zip,a.supplement,a.write_candidate)
