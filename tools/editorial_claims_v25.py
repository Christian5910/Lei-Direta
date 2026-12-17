"""Build the private F11 assertion matrix from existing canonical sections and positional notes."""
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
from editorial_law_audit import read, output, ROOT

DATE='2026-12-12'
DOC=ROOT/'docs/quality/v25'
LAW_FALLBACK={'lgpd':'lgpd_camara','autor':'autor_camara','soft':'soft_camara','pi':'pi_camara','ecad':'of_ecad_24','eca':'of_eca_24','mci':'of_mci_24','lai':'of_lai_24','hd':'of_hd_24','ec115':'of_ec115_24','cdc':'of_cdc_24','loja':'of_loja_24','cc':'cc','cp':'cp'}
PRIORITY={'lgpd/direitos','lgpd/peticao','lgpd/sancoes','lgpd/seguranca','lgpd/encarregado','lgpd/transferencia','lgpd/decisoes-automatizadas','lgpd/criancas','lgpd/base-legal',
          'direitos-autorais/vigencia','direitos-autorais/citacao','direitos-autorais/uso','direitos-autorais/violacao','direitos-autorais/licencas','direitos-autorais/musica',
          'software/titularidade','software/violacao','software/interoperabilidade','software/registro','patentes/exame-anuidades','patentes/indeferimento-nulidade','patentes/vigencia',
          'marcas/vigencia','marcas/nulidade','marcas/registro','internet/marco','internet/infancia','internet/decretos-marco','internet/registros','internet/prazo-lai',
          'procedimentos/consumo-online','procedimentos/defesa','procedimentos/custos','procedimentos/acompanhar','responsabilidade/autor','responsabilidade/lgpd','responsabilidade/pena-multa'}
RECHECK={
 'lgpd/seguranca':['LGPD 48 e Res. CD/ANPD 15/2024, regulamento; prazo setorial e marco do conhecimento devem acompanhar o recorte.'],
 'lgpd/sancoes':['O rol oficial da ANPD conserva a Res. 4/2023 como vigente no recorte; proposta não é resolução. Teto separado de dosimetria.'],
 'responsabilidade/lgpd':['Res. 4/2023 vigente no rol consultado; LGPD 52 II e § 4º; não inventar base.'],
 'direitos-autorais/registro':['LDA 18-19; registro facultativo e documentação, não atribui a titularidade de obra de terceiro.'],
 'internet/marco':['Tese no andamento do Tema 987 e embargos de junho de 2026: conferir crimes/ilícitos contra a honra, tese e modulação em separado.'],
 'internet/infancia':['Despacho CD/ANPD 218/2026, I a/b, DOU 11/12/2026; não suspende outros deveres.'],
 'patentes/exame-anuidades':['LPI 33, caput e parágrafo único, 84, caput e §§ 1º e 2º, e 86 frente ao texto atualizado da Câmara; detalhe e locators corrigidos.'],
 'procedimentos/acompanhar':['LPI 223 governa publicação/intimação e começo; art. 224 prazo subsidiário. Locators no bloco corrigidos.'],
 'software/violacao':['A hipótese de medida civil tem suporte no caput do art. 14; não usar a variante literal do § 5º.'],
 'procedimentos/defesa':['A parte sobre medida civil usa o caput da Lei do Software, não seu § 5º.'],
 'lgpd/base-legal':['O recorte do art. 7º usado aqui é V e IX; §§ 1º e 2º revogados não dão fundamento ao bloco.'],
}

def build():
 k=read(ROOT/'data/knowledge.json')
 review=read(ROOT/'data/legal-device-review.json')['devices']
 pos={}
 for line in (DOC/'editorial-recortes.tsv').read_text(encoding='utf-8').splitlines():
  if not line or line.startswith('#'):continue
  key,condition=line.split('|',1)
  assert key not in pos and condition
  pos[key]=condition
 notes={};blocks=[];summaries=[]
 for page in k['pages']:
  for obj in page['sections']:
   oid=page['id']+'/'+obj['id']
   ids=[]
   for b in obj['blocks']:
    cid=oid+'/'+b['id'];ids.append(cid);refs=[]
    for ref in b['refs']:
     aid=ref['article'];sid=ref['source'];s=k['sources'][sid]
     official=k['sources'].get(LAW_FALLBACK.get(sid),s)
     url=official['url'];hostname=urlsplit(url).hostname
     assert url.startswith('https://') and hostname.endswith(('.leg.br','.jus.br','.gov.br')),(cid,url)
     obj_state=review.get(sid,{}).get(aid,{}) if aid else {}
     refs.append(dict(sourceId=sid,article=aid or None,subdivision=ref['locator'],
                      sourceOfficial=official['title'],officialURL=url,publication=official.get('published'),
                      locatorPolicy='Localizar pelo artigo e recorte indicado; o texto não presume âncora de artigo nem vigência.',
                      deviceComparativeStatus=obj_state.get('verifiedComparison'),restrictedDevice=bool(obj_state.get('restrictAffirmative'))))
    flagged=[x for x in refs if x['restrictedDevice']]
    reuse='explicação educacional no seu recorte; não determina prazo final, titularidade, pena ou caso real'
    if flagged:reuse='manter condição e recorte; não usar redação integral de dispositivo restringido como afirmação'
    blocks.append(dict(id=cid,route='temas/'+oid+'/index.html#'+b['id'],claim=b['text'],references=refs,
                       condition=pos[cid],editorialStatus='condição reexaminada; escopo da conferência não é revisão jurídica integral',
                       reviewedOn=DATE,priority='alta' if oid in PRIORITY else 'ordinária',
                       rechecked=RECHECK.get(oid,[]),
                       productUse={'indexRecord':'trechos/'+cid,'policy':reuse,'calculatorRule':None},
                       professionalReview=None))
   summaries.append(dict(id=oid,summary=obj['summary'],priority='alta' if oid in PRIORITY else 'ordinária',
                         useInSearch='orientação breve; manter condições da seção e evidência por objetivo',
                         blockIds=ids,status='leitura de segurança editorial; sem confirmar aplicação ao caso',
                         evidenceUpdates=RECHECK.get(oid,[]),professionalReview=None))
 assert len(blocks)==len(pos)==75 and len(summaries)==73
 assert set(pos)=={x['id'] for x in blocks}
 output(DOC/'editorial-afirmacoes.json',dict(checked=DATE,scope='Cotejo de condições e referências dos 75 blocos já existentes com as matrizes e fontes oficiais; conferências prioritárias específicas são registradas por objeto. Não é atualização integral de cada ato ou parecer.',
         blocks=blocks,summaries=summaries,counts=dict(Counter(x['priority'] for x in summaries)),professionalReview=None))
 print(f'{len(blocks)} blocos; {len(summaries)} resumos, {len(PRIORITY)} de prioridade alta; atualização pontual em LPI, nenhum bloco novo.')
if __name__=='__main__':
 build()
