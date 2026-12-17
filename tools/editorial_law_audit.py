"""Audit local law snapshots against downloaded official HTML, without changing them.

Supply official copies as described in docs/quality/v23/editorial.md. Files are
never fetched or copied into dist by this program. Structural statuses are not
legal opinions, and matched text does not independently establish applicability.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit, urldefrag
import re
import unicodedata
from zipfile import ZipFile
from legal_refs import resolve

ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'docs/quality/v23'
CHECKED='2026-12-12'
SPEC={
 'lgpd':('lgpd.html','https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html','lgpd_camara'),
 'autor':('autor.html','https://www2.camara.leg.br/legin/fed/lei/1998/lei-9610-19-fevereiro-1998-365399-normaatualizada-pl.html','autor_camara'),
 'soft':('soft.html','https://www2.camara.leg.br/legin/fed/lei/1998/lei-9609-19-fevereiro-1998-364738-normaatualizada-pl.html','soft_camara'),
 'pi':('pi-camara.html','https://www2.camara.leg.br/legin/fed/lei/1996/lei-9279-14-maio-1996-374644-normaatualizada-pl.html','pi_camara'),
}
A=re.compile(r'^Art\.?\s*(\d+)(?:[º°o])?(?:\s*[-–]\s*([A-Z]{1,2}))?(?:[.\s]+|$)',re.I)
PAR=re.compile(r'^§\s*(\d+(?:[º°o])?(?:\s*[-–]\s*[a-z])?)\.?|^(parágrafo\s+único)\b',re.I)
INC=re.compile(r'^([IVXLCDM]{1,8})\s*[-–.]\s+',re.I)
AL=re.compile(r'^([a-z])\)',re.I)
ITEM=re.compile(r'^(\d+)\s*[-–.)]\s+')
VETO=re.compile(r'^[\s.:]*(?:\(\s*)?(?:vetad[oa]|revogad[oa])\b',re.I)
INTERNAL_ARTIFACT=re.compile(r'^Art\s*\.\s*\d+\s+\d+\s*[.º°]',re.I)
SKIP=re.compile(r'^(?:T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O|ANEXO|Bras[íi]lia|Este texto n[ãa]o substitui|PRESIDENTE DA REP[ÚU]BLICA)\b')
SPACE=re.compile(r'\s+')
VOID={'br','meta','img','link','input','source','area','base','col','embed','hr','param','track','wbr'}
def space(s):return SPACE.sub(' ',s).strip()
def article_id(m):return m.group(1)+(('-'+m.group(2).lower()) if m.group(2) else '')
def digest(s):return hashlib.sha256(s.encode() if isinstance(s,str) else s).hexdigest()
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def output(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def html_text(blob):
    try:
        return blob.decode('utf-8-sig')
    except UnicodeDecodeError:
        return blob.decode('cp1252',errors='replace')

class Paragraphs(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.p=None
        self.history=None
        self.stack=[]
        self.rows=[]
        self.anchor_ids=set()
    def finish(self):
        if self.p is not None:
            s=space(''.join(self.p))
            h=space(''.join(self.history))
            if s or h:self.rows.append((s,h))
            self.p=self.history=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        val=a.get('id') or (a.get('name') if tag=='a' else None)
        if val:self.anchor_ids.add(val)
        if tag=='p': self.finish(); self.p=[]; self.history=[]
        if self.p is not None and tag=='br': self.p.append(' '); self.history.append(' ')
        if tag not in VOID:
            clear=tag.lower() in {'s','strike','del'} or 'line-through' in a.get('style','').lower()
            self.stack.append((tag,clear))
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if tag=='p':self.finish()
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:
                del self.stack[i:]
                break
    def handle_data(self,s):
        if self.p is None:return
        if any(is_removed for _,is_removed in self.stack): self.history.append(s)
        else:self.p.append(s)

def extract_official(raw):
    parser=Paragraphs()
    parser.feed(html_text(raw))
    parser.finish()
    blocks={}
    duplicates=Counter()
    key=None
    ready=False
    for plain,hist in parser.rows:
        if SKIP.search(plain):continue
        ma=A.match(plain)
        if ma and not INTERNAL_ARTIFACT.match(plain):
            key=article_id(ma)
            if key=='1':ready=True
            if not ready:continue
            if key in blocks:
                duplicates[key]+=1
            blocks.setdefault(key,{'live':[],'historical':[]})['live'].append(plain)
        elif key and key in blocks and plain and re.match(r'^(?:§|Parágrafo|[IVXLCDM]+\s*[-–.]|[a-z]\)|\d+\.)',plain,re.I):
            blocks[key]['live'].append(plain)
        if hist and key in blocks:
            blocks[key]['historical'].append(hist)
    return blocks,duplicates,parser.anchor_ids

# No material words removed. Only formatting, typography, case and whitespace can differ.
def norm(parts):
    s=unicodedata.normalize('NFKC',' '.join(parts)).casefold()
    s=s.translate(str.maketrans('–—‐‑“”‘’','----""\'\''))
    return re.sub(r'\s+','',s)

def state(segment):
    if segment.get('historical'):return 'historico'
    s=segment['text'].strip()
    for mark in (A,PAR,INC,AL,ITEM):
        m=mark.match(s)
        if m:s=s[m.end():].strip();break
    if VETO.match(s):
        return 'vetado_indicado_na_copia' if re.search(r'\bvetad[oa]\b',s,re.I) else 'revogado_indicado_na_copia'
    return 'desconhecido'
def hierarchy(art,segments):
    current='caput'; inc=None; al=None
    results=[]
    for i,row in enumerate(segments):
        s=row['text']
        pa=PAR.match(s); k=INC.match(s); low=AL.match(s); item=ITEM.match(s)
        if A.match(s):
            current='caput';inc=None;al=None
        elif pa:
            current='p'+re.sub(r'[º°o\s]','',pa.group(1).lower()) if pa.group(1) else 'p-unico'
            inc=None;al=None
        elif k:
            inc='inc-'+k.group(1).lower();al=None
        elif low:
            al='al-'+low.group(1).lower()
        key=[art,current,inc,al,'item'+item.group(1) if item else None]
        results.append(dict(order=i,path='/'.join(x for x in key if x),textArrayPointer=i,
            state=state(row),wordCount=len(s.split()),sha256=digest(s)))
    return results
def origin_checks(zip_path):
    if not zip_path:return dict(status='não conferido neste comando',matches=0,total=0,files=[])
    manifest=read(ROOT/'research/manifesto.json')
    with ZipFile(zip_path) as arc:
        names=set(arc.namelist())
        rows=[dict(file=m['arquivo'],sha256Expected=m['sha256'],
              sha256Found=digest(arc.read(m['arquivo'])) if m['arquivo'] in names else None) for m in manifest]
    return dict(status='SHA-256 da captura fornecida, sem atribuir vigência',
                matches=sum(x['sha256Expected']==x['sha256Found'] for x in rows),total=len(rows),files=rows)


def legacy_anchors(baseline, original):
    k=read(baseline/'data/knowledge.json')
    old=read(baseline/'docs/quality/v22/evidence/cobertura-editorial.json')
    referenced=Counter()
    report=[]
    archived_by_url={}
    if original:
        with ZipFile(original) as arc:
            names=set(arc.namelist())
            for row in read(baseline/'research/manifesto.json'):
                u=row['url_original']
                if not u or row['arquivo'] not in names:continue
                raw=arc.read(row['arquivo'])
                if digest(raw)!=row['sha256']:continue
                parser=Paragraphs();parser.feed(html_text(raw))
                archived_by_url[urldefrag(u)[0]]=(row['arquivo'],parser.anchor_ids)
    for item in old['items']:
        for r in item['references']:
            law,art=r['source'],r.get('device')
            dr=resolve(k,dict(source=law,article=art or ''))
            prior=r['navigation']['anchorState']
            if prior not in {'historico','sem-ancora'}:continue
            assert dr['anchorState']==prior,(item['object'],law,art,dr['anchorState'],prior)
            arch=archived_by_url.get(dr['canonicalURL'])
            listing={'object':item['object'],'source':law,'article':art,
                         'legacyState':prior,'canonicalURL':dr['canonicalURL'],
                         'registeredHistoryLink':dr['articleURL'],
                         'canonicalArtIdInOriginal':('art'+art) in arch[1] if arch else None}
            if prior=='historico':
                hu,fragment=urldefrag(dr['articleURL'])
                harch=archived_by_url.get(hu)
                listing['historicalFragmentInOriginal']=fragment in harch[1] if harch else None
                listing['action']='Preservar o link no texto com histórico, com rótulo; o texto atualizado deve ser aberto separadamente.'
            else:
                assert not urlsplit(dr['url']).fragment or urlsplit(dr['url']).fragment==urlsplit(dr['canonicalURL']).fragment
                listing['action']='Buscar pelo número no documento vinculado; nenhum fragmento de artigo suposto.'
            referenced[prior]+=1
            report.append(listing)
    return dict(counts=dict(referenced),inspect='Ocorrências da 2.2; repetição por objeto é intencional.',items=report)

def impact(k,laws):
    targets=defaultdict(lambda:dict(objects=set(),checkpoints=set(),index23=set(),simulatorRules=set()))
    for p in k['pages']:
        for s in p['sections']:
            for r in s['refs']:
                if r.get('article'):
                    targets[(r['source'],r['article'])]['objects'].add(p['id']+'/'+s['id'])
    for law,v in k['checkpoints'].items():
        for number in v:targets[(law,number)]['checkpoints'].add(v[number][1])
    for line in (ROOT/'docs/quality/v22/search-devices.tsv').read_text(encoding='utf-8').splitlines():
        if line and not line.startswith('#'):
            law,num,*_=line.split('|')
            targets[(law,num)]['index23'].add('recorte_v22')
    additions=DOC/'search-devices.tsv'
    if additions.exists():
        for line in additions.read_text(encoding='utf-8').splitlines():
            if line and not line.startswith('#'):
                law,num,*_=line.split('|')
                targets[(law,num)]['index23'].add('recorte_v23')
    for (law,num),tool_id in {(('lgpd','52')):'ferramentas/multas',( ('autor','103')):'ferramentas/multas',
             (('pi','133')):'ferramentas/prazos',( ('pi','84')):'ferramentas/prazos',
             (('autor','41')):'ferramentas/prazos',( ('soft','2')):'ferramentas/prazos'}.items():
        targets[(law,num)]['simulatorRules'].add(tool_id)
    return targets

def audit(official, original, revision_file, schema_file=None, baseline=None):
    laws=read(ROOT/'data/laws.json');k=read(ROOT/'data/knowledge.json')
    targets=impact(k,laws)
    captured={}; coverage={}; comparisons=[]; schema={}
    total_states=Counter()
    for law,local in laws.items():
        filename,url,catalog=SPEC.get(law,(None,None,None))
        obs=official/filename if filename else None
        official_data={};dups=Counter();anchors=set();fingerprint=None
        if obs and obs.exists():
            raw=obs.read_bytes();fingerprint=digest(raw)
            official_data,dups,anchors=extract_official(raw)
            captured[law]={'url':url,'sha256':fingerprint,'capture':CHECKED,
                           'articleIdsExtracted':len(official_data),'duplicateMarkers':dict(dups),
                           'actualIdCount':len(anchors),'articleIdsFoundAsAnchors':len([x for x in anchors if re.fullmatch(r'(art|Art)[0-9].*',x)])}
        summary=Counter()
        schema[law]={}
        for num in sorted(local.keys()|official_data.keys(),key=lambda key:(int(key.split('-')[0]),key)):
            rows=local.get(num)
            datum=official_data.get(num)
            loc_norm=norm([f['text'] for f in rows if not f['historical']]) if rows else None
            off_norm=norm(datum['live']) if datum else None
            if not official_data:status='sem_verificacao'
            elif num in dups:status='delimitacao_ambigua'
            elif rows is None:status='ausente_na_copia_local'
            elif datum is None:status='ausente_na_extracao_do_espelho'
            elif loc_norm==off_norm:status='texto_extraido_coincide'
            else:status='diferenca_textual_pendente'
            summary[status]+=1
            total_states[status]+=1
            schema[law][num]=dict(verification=status,temporalState='desconhecido',
               consolidatedSource=catalog if official_data else None,
               legalReview='pendente',checked=CHECKED if official_data else None,
               localTextPointer=f'data/laws.json#/{law}/{num}',
               subdivisions=hierarchy(num,rows) if rows else [])
            official_veto=datum and len(datum['live'])==1 and VETO.match(A.sub('',datum['live'][0],count=1))
            if status=='texto_extraido_coincide' and official_veto:
                schema[law][num]['temporalState']='vetado' if 'vetado' in datum['live'][0].lower() else 'revogado'
            if official_data:
                linked=targets[(law,num)]
                comparisons.append(dict(law=law,article=num,status=status,correction='marcador de veto incluído a partir da Câmara e conferido no Veto 12/2025' if law=='lgpd' and num in {'14-a','52'} else None,
                    sha256LocalNormalized=dig(loc_norm),sha256OfficialNormalized=dig(off_norm),
                    localParts=len(rows) if rows else 0,officialExtractedParts=len(datum['live']) if datum else 0,
                    officialStruckParts=len(datum['historical']) if datum else 0,
                    officialURL=url,
                    impact={k:sorted(v) for k,v in linked.items()}))
        coverage[law]=dict(summary)
    assert (local_5:=laws['lgpd']['5']) and all('5 7.' not in f['text'] for f in local_5)
    assert laws['lgpd']['57'][0]['text'].lower().endswith('(vetado).')
    report=dict(checked=CHECKED,baselineLocalArticles=946,localArticles=sum(map(len,laws.values())),
      verifiedCorpus='comparação automática de texto extraído, não certificação de vigência',
      constraints='Normaliza espaço, tipografia e caixa; remoção apenas de nós riscados na captura. Nota de alteração, marca de OCR, artigo citado e delimitação de HTML podem produzir diferenças. Não altera transcrições.',
      safePolicy='O acervo local continua provisório. Nenhuma diferença nominal ou textual é corrigida por inferência.',
      original=origin_checks(original),officialCaptures=captured,statusCounts=dict(total_states),lawCoverage=coverage,
      legacyAnchorInspection=legacy_anchors(baseline,original) if baseline else None,
      items=comparisons)
    output(revision_file,report)
    if schema_file:output(schema_file,dict(edition='2.3',checked=CHECKED,
        temporalMeaning='desconhecido não significa vigente ou revogado; revisão independente pendente',
        devices=schema))
    print(json.dumps({'localArticles':report['localArticles'],'sources':len(captured),
         'originalMatch':report['original']['matches'],'status':report['statusCounts']},ensure_ascii=False))


def apply_known_veto_markers(source):
    # Separate, explicit editorial decision for exactly two omissions, rather
    # than automated reconciliation. No words from an unenacted bill copied.
    parsed,_,_=extract_official((source/'lgpd.html').read_bytes())
    p1='Art. 14-A. (VETADO na Lei nº 15.134, de 6/5/2025)'
    p2='§ 2º-A. (VETADO na Lei nº 15.134, de 6/5/2025)'
    assert parsed['14-a']['live']==[p1]
    assert parsed['52']['live'].count(p2)==1
    path=ROOT/'data/laws.json'
    laws=read(path)
    art=laws['lgpd']
    first=dict(text=p1,historical=False)
    second=dict(text=p2,historical=False)
    if '14-a' in art:assert art['14-a']==[first]
    else:
        updated={}
        for id,paragraphs in art.items():
            updated[id]=paragraphs
            if id=='14':updated['14-a']=[first]
        laws['lgpd']=art=updated
    if second not in art['52']:
        i=next(i for i,row in enumerate(art['52']) if row['text'].startswith('§ 3º') and not row['historical'])
        art['52'].insert(i,second)
    assert art['52'].count(second)==1
    path.write_text(json.dumps(laws,ensure_ascii=False)+'\n',encoding='utf-8')

def dig(v): return digest(v) if v is not None else None

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--official',type=Path,required=True)
    p.add_argument('--original-zip',type=Path)
    p.add_argument('--baseline',type=Path,help='Raiz da versão 2.2 extraída, usada para verificar suas 103 ocorrências legadas de âncora')
    p.add_argument('--revision-file',type=Path,default=DOC/'editorial-diff-dispositivos.json')
    p.add_argument('--schema-file',type=Path,default=ROOT/'data/legal-device-review.json')
    p.add_argument('--apply-reviewed-veto-markers',action='store_true',help='Alteração editorial explícita e limitada ao Veto 12/2025; requer espelho oficial')
    a=p.parse_args()
    if a.apply_reviewed_veto_markers:apply_known_veto_markers(a.official)
    audit(a.official,a.original_zip,a.revision_file,a.schema_file,a.baseline)
