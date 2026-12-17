"""Byte inventory of literal startup dependencies, not a timing test."""
import json, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

class Assets(HTMLParser):
    def __init__(self):super().__init__();self.local=set()
    def handle_starttag(self,t,a):
        a=dict(a);u=a.get('src') if t in ('script','img') else a.get('href') if t=='link' and a.get('rel')=='stylesheet' else None
        if u and not urlsplit(u).scheme:self.local.add(u)
def size(dist,route):
    p=dist/route;a=Assets();a.feed(p.read_text(encoding='utf-8'))
    return sum((p.parent/u).stat().st_size for u in a.local)+p.stat().st_size
old=Path(sys.argv[1]).resolve()/'dist';new=Path(__file__).resolve().parents[2]/'dist'
ROUTES=['index.html','ferramentas/multas/index.html','ferramentas/casos/index.html','espaco/index.html']
rs={k:{'base_2_2':size(old,k),'candidate_2_3':size(new,k)} for k in ROUTES}
for k,v in rs.items():assert v['candidate_2_3']<=(80000 if k=='index.html' else 300000),(k,v)
print(json.dumps(rs,indent=2))
