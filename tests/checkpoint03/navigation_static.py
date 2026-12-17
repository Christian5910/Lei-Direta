"""N1 static invariants and CP02 parity. Run from any directory with CP02 ZIP."""
import collections, hashlib, json, sys, zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, parse_qs
ROOT=Path(__file__).resolve().parents[2]; D=ROOT/'dist'
class Page(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True);self.elements=[];self.feed(text)
    def handle_starttag(self,tag,attrs):self.elements.append((tag,dict(attrs)))
    @property
    def ids(self):return [a['id'] for _,a in self.elements if 'id' in a]
    def by_id(self,id):return next((a for _,a in self.elements if a.get('id')==id),None)
    def cls(self,cls):return [(t,a) for t,a in self.elements if cls in a.get('class','').split()]
    @property
    def hrefs(self):return [a['href'] for t,a in self.elements if t=='a' and 'href' in a]
    def count(self,t):return sum(n==t for n,_ in self.elements)

def local(n,h):
    u=urlsplit(urljoin('https://example.invalid/'+n,h))
    if u.netloc!='example.invalid':return None
    return (unquote(u.path.lstrip('/')),unquote(u.fragment),u.query)

routes=json.loads((ROOT/'tools/pages.json').read_text()); docs={n:Page((D/n).read_text('utf-8')) for n in routes}
public={p.relative_to(D).as_posix() for p in D.rglob('*') if p.is_file()}
known_sections={p['id']+'/'+s['id'] for p in json.loads((ROOT/'data/knowledge.json').read_text())['pages'] for s in p['sections']}
counts=collections.Counter(); missing=[]; route_inventory=[]
for n,d in docs.items():
    assert len(d.ids)==len(set(d.ids)),(n,'duplicate ID')
    assert d.count('h1')==1 and d.count('main')==1,(n,'landmark')
    for id in ['topo','main','query','search-form','mobile-menu','navigation-panel','main-nav','back-top','theme','contrast','install-btn','search-fallback']:
        assert d.by_id(id) is not None,(n,id)
    assert d.by_id('mobile-menu')['aria-controls']=='navigation-panel'
    assert 'hidden' in d.by_id('mobile-menu') and 'hidden' not in d.by_id('navigation-panel'),(n,'static fallback')
    assert len(d.cls('section-index'))==(1 if len(n.split('/'))==4 and n.startswith('temas/') and not n.startswith('temas/area/') else 0),(n,'index')
    assert not d.cls('local-nav-mobile') and not d.cls('local-nav'),n
    assert all(any(local(n,h)==(target,'','') for h in d.hrefs) for target in ['index.html','temas/index.html','legislacao/index.html','glossario/index.html','ferramentas/index.html','espaco/index.html','busca/index.html','sobre/index.html']),n
    assert any(local(n,h)==('busca/index.html','guided-study','') for h in d.hrefs),n
    assert any(a.get('src','').endswith('assets/navigation.js') for t,a in d.elements if t=='script'),n
    kind=next(a.get('data-kind','') for t,a in d.elements if t=='body')
    route_inventory.append({'route':n,'kind':kind or 'catalog/other','ids':len(d.ids),'section_index':len(d.cls('section-index')),'breadcrumbs':len(d.cls('breadcrumbs'))})
    for h in d.hrefs:
        target=local(n,h)
        if not target:counts['external_links']+=1;continue
        path,frag,query=target;counts['local_links']+=1
        assert path in public,(n,h,path)
        if not frag:continue
        if path in docs and frag in docs[path].ids:counts['static_fragments']+=1;continue
        # Existing application routes carry only public examples or canonical topic keys.
        args=parse_qs(frag)
        if path=='busca/index.html' and set(args)=={'q'} and len(args['q'])==1:counts['public_query_examples']+=1
        elif path=='ferramentas/casos/index.html' and set(args)=={'assunto'} and args['assunto'][0] in known_sections:counts['canonical_case_links']+=1
        else:missing.append((n,h))
assert not missing,missing
assert sum(x['section_index'] for x in route_inventory)==73
assert len(docs)==164
home=docs['index.html'];assert len(home.cls('task-entry'))==1
assert docs['temas/index.html'].by_id('all-chapters')
assert docs['busca/index.html'].by_id('guided-study')
assert len(json.loads((ROOT/'data/guided-units.json').read_text())['units'])==13
result={'routes':len(docs),'ids':sum(len(d.ids) for d in docs.values()),'section_indexes':73,'counts':dict(counts),'unresolved_fragments':missing,'route_inventory':route_inventory}
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1]) as z:
        base='portal-juridico/'
        for n,d in docs.items():
            before=Page(z.read(base+'dist/'+n).decode('utf-8'))
            assert set(before.ids)<=set(d.ids),(n,'lost IDs',set(before.ids)-set(d.ids))
            old_targets={local(n,h) for h in before.hrefs if local(n,h)}
            assert old_targets<={local(n,h) for h in d.hrefs if local(n,h)},(n,'lost href',old_targets-{local(n,h) for h in d.hrefs if local(n,h)})
        unchanged=['assets/search.js','data/search.js','data/knowledge.json','data/knowledge.js','data/knowledge-compact.js','data/guided-units.json','data/guided-units.js','data/laws.json','data/laws.js','assets/tailwind.css','assets/icons.svg','tools/pages.json','assets/routes.js','assets/workspace.js','assets/portfolio.js','assets/case-flow.js','assets/interactive.js','assets/simulation-rules.js','tools/worker-template.js','package-lock.json']
        for n in unchanged:assert z.read(base+n)==(ROOT/n).read_bytes(),(n,'unexpected change')
        result['unchanged_files']={n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in unchanged}
        result['preserved_old_ids_and_link_destinations']=True
print(json.dumps(result,ensure_ascii=False,indent=2))
