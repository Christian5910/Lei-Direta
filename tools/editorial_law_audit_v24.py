"""Compare the ten local law sets to official captures. No network; changes are opt-in and narrowly enumerated."""
import argparse
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
import re
from zipfile import ZipFile

from editorial_law_audit import (A, SKIP, SPEC, ROOT, Paragraphs, html_text, hierarchy, article_id, digest, extract_official,
                                legacy_anchors, norm, origin_checks, output, read, space)
from editorial_v24 import CHECKED, OFFICIAL

DOC = ROOT/'docs/quality/v24'
FROZEN = ROOT/'docs/quality/v23/editorial-diff-dispositivos.json'
SPEC24 = {**SPEC, **{law:(law+'.html',OFFICIAL['of_'+law+'_24'][1],'of_'+law+'_24')
                     for law in ['ec115','mci','hd','lai','ecad','eca']}}
# ECA caput and autonomous sanction rows; the archive and its current Câmara counterpart
# match under the narrowly defined typographic comparison for each explicitly allowed device.
ECA_FULL = frozenset('228 229 230 231 232 234 235 236 237 238 239 240 241 241-a 241-b 241-c 241-d 242 243 244 244-a 244-b 244-c 245 246 251 252 253 255 257 258'.split())
ARCHIVE_ECA = 'Pesquisa/L8069.html'
PARENT_KEYS = {('eca','8'):('8-a',),('lai','8'):('8-a','8-b')}
RECOVER = {('eca','8-a'): 'Pesquisa/L8069.html',('lai','8-a'):'Pesquisa/L12527.html',
           ('lai','8-b'):'Pesquisa/L12527.html',('eca','258-c'):'Pesquisa/L8069.html',
           ('autor','113'):'Pesquisa/L9610.html'}
ALLOWED = set(RECOVER) | set(PARENT_KEYS) | {('eca',num) for num in ECA_FULL}
# Only labels known to be editorial are filtered for the secondary comparison.
NOTE = re.compile(r'\((?:(?:[^)]{0,85})?(?:redação dada|acrescid[oa]|incluíd[oa]|transformad[oa]|renumerad[oa]|republicad[oa])[^)]{0,260}|'
                  r'(?:vigência|regulamento|promulgação partes vetadas)|vide\s+(?:lei|decreto|adin|resolução)[^)]{0,160})\)',re.I)
TITLES = r'^(?:CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O|Par[áa]grafo|§|[IVXLCDM]+\s*[-–.]|[a-z]\)|\d+\.|Pena\s*[-–]|Medida Administrativa\s*[-–])'
LEGAL_SPECIAL = {
 ('lgpd','55-a'):('revogacao_parcial_confirmada','Os §§ 1º a 3º foram revogados pela Lei 14.460/2022. O caput continua distinto dos parágrafos.','desconhecido'),
 ('lgpd','55-b'):('revogacao_confirmada','Revogação pela Lei 14.460/2022 aparece nos espelhos. Preservado o marcador da captura original.','revogado'),
 ('lgpd','55-c'):('revogacao_parcial_confirmada','Preserva-se inciso V revogado; o V-A é dispositivo distinto, incluído pela Lei 14.460/2022.','desconhecido'),
 ('lgpd','55-f'):('variante_de_espelhos_pendente','A Câmara omite “deste artigo”; a edição 2026 do Senado e a cópia local o registram. Não há base para substituir a redação por essa diferença entre espelhos.','desconhecido'),
 ('autor','94'):('revogacao_confirmada','O conteúdo existe apenas em histórico. A Câmara indica a revogação pela Lei 12.853/2013.','revogado'),
 ('autor','109-b'):('mp_rejeitada_historico','O Congresso registra o encerramento da tramitação e devolução da MP 1.068/2021; conservar o texto histórico, sem regra corrente.','historico'),
 ('mci','28-a'):('mp_rejeitada_historico','A devolução da MP 1.068/2021 não torna sua regra parte do Marco Civil atual. Conservar a redação histórica.','historico'),
 ('pi','229-c'):('revogacao_confirmada','A Câmara registra revogação pela Lei 14.195/2021. A anuência prévia da Anvisa do texto antigo continua histórica.','revogado'),
 ('pi','40'):('inconstitucionalidade_e_revogacao_parcial','Caput permanece o termo do depósito. Parágrafo único consta como inconstitucional (ADI 5529) e revogado (Lei 14.195/2021). Não confundir o estado do parágrafo com o do artigo inteiro.','desconhecido'),
 ('soft','14'):('variante_de_espelhos_pendente','Câmara, § 5º, exibe “em grosseiro”; o Planalto arquivado, “erro grosseiro”. Não substituir redação por esse espelho. Conferir fac-símile original antes de novo uso literal.','desconhecido'),
 ('lgpd','26'):('pontuacao_e_notas','A diferença remanescente depois das notas é o sinal antes do inciso seguinte. Mantidas condições e referências.','desconhecido'),
 ('pi','143'):('pontuacao_e_notas','Diferença entre travessão e ponto em marcador de inciso. Caducidade segue separada da renovação.','desconhecido'),
 ('pi','193'):('pontuacao_e_notas','A Câmara não reproduz as aspas repetidas na referência ao inciso II. Nenhum termo normativo foi identificado como novo.','desconhecido'),
 ('pi','229'):('remissao_forma_pendente','Variantes de pontuação e forma de remissão à Lei 5.772/1971. Não normalizar suprimindo palavras como “da” devido à possibilidade de alteração de sentido.','desconhecido'),
 ('pi','229-a'):('remissao_forma_pendente','Variantes de aspas e indicador ordinal na remissão; preservar o texto local.','desconhecido'),
 ('pi','229-b'):('remissao_forma_pendente','Variantes de pontuação e aspas na referência ao art. 9º; preservar a redação local.','desconhecido'),
 ('eca','10-a'):('vacatio_legis_confirmada','Lei 15.556/2026, art. 5º: vigência após 180 dias da publicação oficial. No recorte de 12/12/2026 o texto novo não produz efeito e a Câmara exibe só remissão.','vacatio_legis'),
}
OFFICIAL_ECA15556 = 'https://www2.camara.leg.br/legin/fed/lei/2026/lei-15556-27-novembro-2026-800239-publicacaooriginal-182176-pl.html'
MP107 = 'https://www.congressonacional.leg.br/pt_BR/materias/medidas-provisorias/-/mpv/149726'
SUPPLEMENT = {
 ('eca','4'):('Lei 15.512/2026','Caput inclui o direito à natureza; conferir o restante em separado.'),
 ('ecad','36-a'):('Lei 15.504/2026','Destino temporário das multas do ECA Digital; não é sanção da LGPD.'),
 ('ecad','41-a'):('Lei 15.352/2026','Início da vigência em 17/03/2026; não se confunde com o cronograma de fiscalização da ANPD.'),
 ('lgpd','5'):('Lei 15.352/2026','Alteração dos incisos VIII e XIX via conversão da MP 1.317/2025. Não confundir definição e mera nota.'),
 ('lgpd','52'):('Lei 15.134/2025','§ 2º-A aparece como vetado. Nos incisos X a XII, o histórico de promulgação das partes vetadas em 2019 não é veto do texto atualmente exibido.'),
 ('lgpd','14-a'):('Lei 15.134/2025','Dispositivo marcado como veto, distinto do art. 14.'),
}

class OriginalRows(HTMLParser):
    """For the two Câmara originals which lay out amendments using BR and DIR."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=['']
    def handle_data(self,data):
        self.rows[-1]+=data
    def handle_starttag(self,tag,attrs):
        if tag in {'p','br','dir'}:
            self.rows.append('')
    def handle_endtag(self,tag):
        if tag in {'p','dir'}:
            self.rows.append('')

def rows_from(raw, law, from_archive=False):
    if law in ('hd','ec115') and not from_archive:
        t=OriginalRows()
        s=html_text(raw)
        block=re.search(r'<div\s+class="texto"\s*>(.*?)<p[^>]*>[^<]*(?:Bras[íi]lia)',s,re.I|re.S)
        if not block:
            block=re.search(r'(<div\s+class="texto"\s*>.*?</div>)',s,re.I|re.S)
        assert block, law
        t.feed(block[1])
        return [(space(s),'') for s in t.rows if space(s)]
    t=Paragraphs()
    if not from_archive and law=='eca':
        raw=re.sub(br'<(/?)h1(?=\b)',br'<\1p',raw,flags=re.I)
    t.feed(html_text(raw)); t.finish()
    return t.rows

def extract(law,raw,from_archive=False):
    if law not in {'eca','ec115','hd'} and not from_archive:
        return extract_official(raw)[:2]
    d={};duplicates=Counter();key=None
    for plain,hist in rows_from(raw,law,from_archive):
        if SKIP.search(plain):continue
        # The original EC 115 quotes the amended CF art. 5/21/22; exclude only clearly quoted lines.
        p=A.match(plain)
        if not p and plain.startswith(('O PRESIDENTE','DECRETA:')) and law=='hd':
            pre=re.search(r'\bArt\.\s*1[º°]?\.?\s',plain)
            if pre: plain=plain[pre.start():];p=A.match(plain)
        if p:
            key=article_id(p)
            if law=='ec115' and key not in {'1','2','3','4'}:
                key=None;continue
            if '1' not in d and key!='1':
                key=None;continue
            if key in d:duplicates[key]+=1
            d.setdefault(key,{'live':[],'historical':[]})['live'].append(plain)
        elif key and re.match(LEGAL_SPECIAL_PARA,plain,re.I):
            d[key]['live'].append(plain)
        elif key and plain.lower().startswith('brasília'):
            key=None
        if hist and key:
            d[key]['historical'].append(hist)
    return d,duplicates

LEGAL_SPECIAL_PARA = r'^(?:§|Parágrafo|[IVXLCDM]+\s*[-–.]|[a-z]\)|\d+\.|Pena\s*[-–]|Medida Administrativa\s*[-–])'

VIGENCIA = re.compile(r'(?<=\W)Vigência\s*$')
VETOMARK = re.compile(r'\(vetad[oa]\b[^)]*\)\.?',re.I)
def without_notes(lines):
    return norm([VIGENCIA.sub('',VETOMARK.sub('(VETADO)', NOTE.sub('', s))) for s in lines])
def mechanical(lines):
    return re.sub(r'[^\w]','',without_notes(lines).replace('°','o'))
def archive_rows(original, law, num, filename):
    # The source must agree with the supplied manifest, and an article header must match only once.
    manifest={m['arquivo']:m['sha256'] for m in read(ROOT/'research/manifesto.json')}
    with ZipFile(original) as z: blob=z.read(filename)
    assert digest(blob)==manifest[filename],filename
    rows=rows_from(blob,law,True)
    hits=[i for i,(p,_) in enumerate(rows) if (m:=A.match(p)) and article_id(m)==num]
    assert len(hits)==1,(law,num,hits)
    index=hits[0]
    parsed=[rows[index][0]]
    for p,h in rows[index+1:]:
        if not p and h:
            continue
        if not re.match(LEGAL_SPECIAL_PARA,p,re.I):
            break
        parsed.append(p)
    return parsed

def apply_reviewed(laws,official,original):
    for (law,num),filename in RECOVER.items():
        assert num in official[law],(law,num)
        previous=laws[law].get(num)
        local=archive_rows(original,law,num,filename)
        alt=official[law][num]['live']
        assert mechanical(local)==mechanical(alt),(law,num,local,alt)
        if (law,num)==('autor','113'):
            assert len(previous)==1
            assert not previous[0]['historical'] or previous[0]['text'].endswith('(Regulamento) (Regulamento)')
            assert len(local)==1
        elif (law,num)==('eca','258-c'):
            assert len(previous) in {1,3} and len(local)==3
            assert previous[0]['text']==local[0]
        else:
            assert previous is None or [p['text'] for p in previous]==local,(law,num)
        laws[law][num]=[dict(text=text,historical=False) for text in local]
    for (law,num),children in PARENT_KEYS.items():
        old=laws[law][num]
        hits=[i for i,x in enumerate(old) if (m:=A.match(x['text'])) and article_id(m) in children]
        if hits:
            assert len(hits)==len(children)
            moved=[x['text'].strip() for x in old[hits[0]:]]
            expected=[x['text'].strip() for a in children for x in laws[law][a]]
            assert moved==expected
            laws[law][num]=old[:hits[0]]
        assert mechanical([x['text'] for x in laws[law][num] if not x['historical']])==mechanical(official[law][num]['live'])

    for num in sorted(ECA_FULL):
        live=archive_rows(original,'eca',num,ARCHIVE_ECA)
        assert mechanical(live)==mechanical(official['eca'][num]['live']),num
        rows=laws['eca'][num]
        current=[mechanical([x]) for x in live]
        normed=[mechanical([v['text']]) for v in rows]
        assert len(set(current))==len(current)
        assert all(n in current for n,v in zip(normed,rows) if not v['historical']),num
        # Rebuild only the verified active sequence. A previous row becomes active if and only
        # if its entire text matches a separately recovered active paragraph from the archive.
        kept_history=[v for n,v in zip(normed,rows) if v['historical'] and n not in current]
        canonical=[dict(text=x,historical=False) for x in live]
        laws['eca'][num]=kept_history+canonical
    output(ROOT/'data/laws.json',laws)

def audit(official_dir, baseline, original, apply):
    laws=read(ROOT/'data/laws.json')
    base_laws=read(baseline/'data/laws.json')
    basereview=read(baseline/'data/legal-device-review.json')['devices']
    original_manifest=origin_checks(original)
    assert original_manifest['matches']==original_manifest['total']==27
    capture={}
    official={}
    duplicates={}
    for law,(name,url,catalog) in SPEC24.items():
        f=official_dir/name
        blob=f.read_bytes()
        doc,dups=extract(law,blob)
        assert doc,(law,f)
        official[law]=doc
        duplicates[law]=dups
        capture[law]=dict(file=name,officialURL=url,sha256=digest(blob),edition=('publicação original' if law in {'ec115','hd'} else 'texto atualizado na Câmara'),
                          extracted=len(doc),duplicates=dict(dups),notes=('Captura de 12/12/2026 original da série 2.3.' if law in SPEC else 'Capturado em 12/12/2026 para a v2.4.'))
    if apply:
        apply_reviewed(laws,official,original)
    prior=read(FROZEN)
    initial={(v['law'],v['article']):v for v in prior['items']
             if v['status'] in {'diferenca_textual_pendente','ausente_na_extracao_do_espelho'}}
    assert len(initial)==74
    k=read(ROOT/'data/knowledge.json')
    linked=defaultdict(set)
    for p in k['pages']:
        for s in p['sections']:
            for r in s['refs']:
                if r.get('article'):
                    linked[(r['source'],r['article'])].add(p['id']+'/'+s['id'])
    for key in initial:
        previous=initial[key].get('impact',{})
        for tool in previous.get('simulatorRules',[]):linked[key].add(tool)
    items=[]
    review={'edition':'2.4','checked':CHECKED,'temporalMeaning':'Estado do dispositivo só é afirmado quando há evidência no recorte. Coincidência não equivale a vigência.','devices':{}}
    for law,local in laws.items():
        review['devices'][law]={}
        catalog=SPEC24[law][2]
        for art in sorted(local.keys()|official[law].keys(),key=lambda key:(int(key.split('-')[0]),key)):
            key=(law,art)
            value=local.get(art)
            prior_value=base_laws[law].get(art)
            datum=official[law].get(art)
            old_rows=[r['text'] for r in value or [] if not r['historical']]
            live=datum['live'] if datum else None
            temporal='desconhecido'
            strict=norm(old_rows)==norm(live) if live is not None else False
            if strict: result='texto_extraido_coincide'
            elif value is None:result='ausente_na_copia_local'
            elif datum is None:result='ausente_na_extracao_do_espelho'
            else:result='diferenca_textual_pendente'
            status=result
            reason=None
            if art in duplicates[law]:
                status='delimitacao_ambigua'
                reason='Mais de um início com este número na captura; possível citação, redação alternativa ou ruído.'
            elif key in LEGAL_SPECIAL:
                status,reason,temporal=LEGAL_SPECIAL[key]
            elif key in ALLOWED and value!=prior_value:
                status='erro_parser_corrigido'
                reason='Parágrafo(s) recuperado(s) da captura original com hash conferido; correspondência cotejada com o espelho da Câmara. Nenhum trecho riscado foi promovido.'
            elif live is not None and old_rows:
                if strict:
                    if len(live)==1 and re.search(r'^Art\.?\s+[\w. -]{1,18}\s*\(\s*vetad[oa]\b',live[0],re.I):
                        temporal='vetado'
                elif without_notes(old_rows)==without_notes(live):
                    status='notas_editoriais'
                    reason='Texto comparado coincide quando se desconsideram notas expressas de alteração, remissão ou vigência. As notas continuam disponíveis nas fontes.'
                elif mechanical(old_rows)==mechanical(live):
                    status='pontuacao_e_notas'
                    reason='Apenas pontuação e notas editoriais diferem sob o filtro demonstrado. Preservar a grafia documental.'
            if status==result and not strict and not reason:
                reason='Texto residual ou delimitação não resolvidos. Consultar a fonte; não alterar o produto por este resultado.'
            comp=prior_value!=value
            if comp:
                assert key in ALLOWED
            if key in SUPPLEMENT: act,effect=SUPPLEMENT[key]
            else:act=effect=None
            extra=(MP107 if key in {('autor','109-b'),('mci','28-a')} else
                OFFICIAL_ECA15556 if key==('eca','10-a') else
                'https://www2.senado.leg.br/jspui/bitstream/id/962304/1/Lei_geral_protecao_dados_pessoais_2ed_2026.pdf#page=40' if key==('lgpd','55-f') else None)
            subdivisions=hierarchy(art,value) if value else []
            for row in subdivisions:
                if key==('pi','40') and row['path']=='40/p-unico':
                    row['temporalState']='revogado'
                if key==('lgpd','52') and row['path']=='52/p2-a':
                    row['temporalState']='vetado'
            if temporal=='desconhecido' and law in SPEC:
                prev=basereview[law].get(art,{})
                if strict and prev.get('temporalState') in {'vetado','revogado'}:
                    temporal=prev.get('temporalState')
            review['devices'][law][art]=dict(verification=result,temporalState=temporal,
              verifiedComparison=status,consolidatedSource=catalog,legalReview='pendente',checked=CHECKED,
              localTextPointer=f'data/laws.json#/{law}/{art}' if value else None,subdivisions=subdivisions)
            items.append(dict(law=law,article=art,priorStatus=initial[key]['status'] if key in initial else ('fora_do_lote_23' if law not in SPEC else 'coincidia_23'),
                localBefore=prior_value is not None,localAfter=value is not None,evaluatedComparison=result,disposition=status,temporalState=temporal,reason=reason,
                locallyChanged=comp,relatedAct=act,note=effect,officialURL=capture[law]['officialURL'],additionalPrimarySource=extra,
                localFingerprint=digest(norm(old_rows)) if value else None,officialFingerprint=digest(norm(live)) if live is not None else None,
                partsLocal=len(old_rows),partsOfficial=len(live) if live is not None else None,
                linkedRoutes=sorted(linked[key])))
    report=dict(checked=CHECKED,previousBuild='2.3-dd61649136e05016',
                oldTotal=sum(map(len,base_laws.values())),newTotal=sum(map(len,laws.values())),sources=capture,
                previousPriorityCount=len(initial),recheckedPreviousPriority=sum((x['law'],x['article']) in initial for x in items),
                original=original_manifest,legacyAnchorInspection=legacy_anchors(baseline,original),
                policy='Todos os pares foram comparados por extração. Só os recortes classificados explicitamente tiveram causas isoladas. Coincidência, nota ou hash não certificam vigência.',
                scopedLegalReview='pendente',items=items,
                statusCounts=dict(Counter(x['disposition'] for x in items)),
                byPreviousDiff=dict(Counter(x['disposition'] for x in items if (x['law'],x['article']) in initial)),
                byLaw={law:dict(Counter(x['disposition'] for x in items if x['law']==law)) for law in laws})
    output(DOC/'editorial-diff-dispositivos.json',report)
    output(ROOT/'data/legal-device-review.json',review)
    print(report['newTotal'], report['byPreviousDiff'],report['statusCounts'])

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--official',type=Path,required=True)
    p.add_argument('--baseline',type=Path,required=True)
    p.add_argument('--original-zip',type=Path,required=True)
    p.add_argument('--apply-reviewed',action='store_true')
    args=p.parse_args()
    audit(args.official,args.baseline,args.original_zip,args.apply_reviewed)
