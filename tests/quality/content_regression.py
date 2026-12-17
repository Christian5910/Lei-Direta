"""Compare the user-approved 2.0 corpus and route manifest to this release."""
import hashlib,json,sys
from pathlib import Path
old=Path(sys.argv[1]).resolve()
new=Path(__file__).resolve().parents[2]
def doc(path):return json.loads(path.read_text(encoding='utf-8'))
BASE=doc(old/'data/knowledge.json')
CUR=doc(new/'data/knowledge.json')
M=lambda k:{(p['id'],s['id']):s for p in k['pages'] for s in p['sections']}
A,B=map(M,(BASE,CUR))
assert A.keys()<=B.keys() and all(B[key]==v for key,v in A.items())
assert all(CUR['sources'][key]==src for key,src in BASE['sources'].items())
assert CUR['glossary'][:len(BASE['glossary'])]==BASE['glossary']
assert all(CUR['checkpoints'][key][a]==point for key,ps in BASE['checkpoints'].items() for a,point in ps.items())
assert (old/'data/laws.json').read_bytes()==(new/'data/laws.json').read_bytes()
previous=set(doc(old/'tools/pages.json')); current=set(doc(new/'tools/pages.json'))
assert previous<current
assert all((new/'dist'/r).is_file() for r in previous)
assert all((new/'dist'/'assets'/name).read_bytes()==(old/'dist'/'assets'/name).read_bytes()
           for name in ('icon.svg','pwa-192.png','pwa-512.png','pwa-maskable-512.png'))
print(f'PASS: {len(previous)} URLs da 2.0 preservadas; {len(current)-len(previous)} novas; {len(A)} objetos anteriores idênticos; transcrições SHA256 {hashlib.sha256((new/"data/laws.json").read_bytes()).hexdigest()}.')
