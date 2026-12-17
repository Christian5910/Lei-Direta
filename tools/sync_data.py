"""Generate JS mirrors of canonical JSON without network."""
from pathlib import Path
import json
import re
from urllib.parse import urlsplit
D=Path(__file__).resolve().parents[1]/'data'
review=json.loads((D/'legal-device-review.json').read_text(encoding='utf-8'))
restricted_states={'vetado','revogado','historico','vacatio_legis'}
restricted=sorted(f'{law}/{key}' for law,items in review['devices'].items() for key,item in items.items()
                  if item.get('restrictAffirmative') or item['temporalState'] in restricted_states)
laws=json.loads((D/'laws.json').read_text(encoding='utf-8'))
for name,global_name in [('knowledge','KNOWLEDGE'),('laws','LAWS')]:
 data=laws if name=='laws' else json.loads((D/'knowledge.json').read_text(encoding='utf-8'))
 if name=='knowledge':
  data['localArticles']={key:list(articles) for key,articles in laws.items()}
  data['restrictedAffirmative']=restricted
  data['sourceReview']=json.loads((D/'source-review.json').read_text(encoding='utf-8'))
  extra=json.loads((D/'tariff-sources.json').read_text(encoding='utf-8'))
  assert not set(extra)&set(data['sources'])
  data['sources'].update(extra)
  tariffs=json.loads((D/'tariffs.json').read_text(encoding='utf-8'))
  assert tariffs['source'] in data['sources'] and tariffs['currency']=='BRL'
  assert tariffs['effective']<=tariffs['checked'] and len(tariffs['items'])==len({item['code'] for item in tariffs['items']})
  assert all(type(item['cents']) is int and 0<=item['cents']<=100000000000 for item in tariffs['items'])
  assert all(item.get('source',tariffs['source']) in data['sources'] and item.get('effective',tariffs['effective'])<=tariffs['checked'] and (item.get('discountCents') is None or type(item['discountCents']) is int and 0<=item['discountCents']<=item['cents']) for item in tariffs['items'])
  data['tariffs']=tariffs
  # Notes, favorites, dossiês and tool links only need stable IDs, titles, and sources.
  compact={x:data[x] for x in ('sources','edition','localArticles','sourceReview','tariffs','restrictedAffirmative')}
  compact['pages']=[{'id':p['id'],'title':p['title'],'sections':[{'id':o['id'],'title':o['title'],'refs':o.get('refs',[])[:4]} for o in p['sections']]} for p in data['pages']]
  (D/'knowledge-compact.js').write_text('window.KNOWLEDGE='+json.dumps(compact,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8')
 (D/f'{name}.js').write_text('window.'+global_name+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8')
print('Espelhos JS atualizados.')

# The full audit is private build input; publish compact status and scoped official provenance for the reader.
status_code={'texto_extraido_coincide':'compared','diferenca_textual_pendente':'difference','ausente_na_extracao_do_espelho':'not_extracted','ausente_na_copia_local':'not_local'}
manifest={'checked':review.get('checked'),'laws':{}}
for law, articles in review['devices'].items():
 for a,item in articles.items():
  state=status_code.get(item['verification'])
  temporal=item['temporalState'] if item['temporalState'] in restricted_states else ''
  note=item.get('readerNotice')
  official=item.get('authoritySource')
  if official:
   u=urlsplit(official['url'])
   assert u.scheme=='https' and u.hostname and re.search(r'\.(gov|leg|jus)\.br$',u.hostname) and not u.username and not u.password
  if state or temporal or note:
   row=[state or 'pending',temporal,item.get('consolidatedSource')]
   if note or official: row.extend([note,official])
   manifest['laws'].setdefault(law,{})[a]=row
(D/'law-review.js').write_text('window.LAW_REVIEW='+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';',encoding='utf-8')
