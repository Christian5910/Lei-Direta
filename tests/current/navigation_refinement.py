"""Static contracts for current global search and destination structure. Optional previous full ZIP."""
from pathlib import Path
from html.parser import HTMLParser
import json,sys,zipfile
ROOT=Path(__file__).resolve().parents[2];D=ROOT/'dist'
class Page(HTMLParser):
 def __init__(self,b):super().__init__();self.ids=set();self.nav=False;self.dest=[];self.feed(b.decode('utf8'))
 def handle_starttag(self,t,attrs):
  a=dict(attrs)
  if 'id'in a:self.ids.add(a['id'])
  if t=='nav' and 'direct-nav' in a.get('class','').split():self.nav=True
  if self.nav and t=='a':self.dest.append(a['href'].split('/')[-2])
 def handle_endtag(self,t):
  if t=='nav':self.nav=False
pages=json.loads((ROOT/'tools/pages.json').read_text());baseline=zipfile.ZipFile(sys.argv[1]) if len(sys.argv)>1 else None;chat=0
for rel in pages:
 p=Page((D/rel).read_bytes());assert p.dest==['temas','legislacao','ferramentas','assistente','espaco'],(rel,p.dest)
 assert {'search-options-toggle','search-options','header-guided-object','header-guided-action','header-long-query'}<=p.ids
 if 'chat-question' in p.ids:chat+=1
 if baseline:assert Page(baseline.read('portal-juridico/dist/'+rel)).ids<=p.ids,rel
assert chat==122
print(f'OK: {len(pages)} páginas com pesquisa global, cinco destinos e {chat} instâncias do chat; IDs anteriores conferidos se ZIP fornecido.')
