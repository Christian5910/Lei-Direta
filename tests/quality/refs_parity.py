from pathlib import Path
from collections import Counter
import sys,subprocess,json
R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'tools'))
from legal_refs import resolve
k=json.loads((R/'data/knowledge.json').read_text())
k['sourceReview']=json.loads((R/'data/source-review.json').read_text())
k['sources'].update(json.loads((R/'data/tariff-sources.json').read_text()))
L=json.loads((R/'data/laws.json').read_text())
k['localArticles']={a:list(b) for a,b in L.items()}
refs=[r for p in k['pages'] for s in p['sections'] for r in s['refs']]+[r for g in k['glossary'] for r in g['refs']]
refs.extend(r for p in k['pages'] for s in p['sections'] for b in s.get('blocks',[]) for r in b['refs'])
refs.extend(dict(source=id,article=a) for id,c in L.items() for a in c)
refs.extend([dict(source='lgpd',article='52'),dict(source='lgpd',article='999'),dict(source='__proto__',article='3'),dict(source='lgpd',article='3/#')])
k['sources']['test_forbidden']={'url':'https://planalto.gov.br.example.invalid/','title':'fixture'}
refs.append(dict(source='test_forbidden',article='1'))
payload=json.dumps([k,refs],ensure_ascii=False)
node=r"""require('./assets/legal-refs.js');
 const fs=require('node:fs');const [k,refs]=JSON.parse(fs.readFileSync(0,'utf8'));
 console.log(JSON.stringify(refs.map(r=>LegalRefs.resolve(k,r))));"""
expected=[resolve(k,r) for r in refs]
actual=json.loads(subprocess.run(['node','-e',node],cwd=R,input=payload,check=True,text=True,capture_output=True).stdout)
for a,e,ref in zip(actual,expected,refs,strict=True):
 assert e==a,(ref,e,a)
n=resolve(k,dict(source='lgpd',article='999'))
assert n['reader'] is None and n['anchorState']=='sem-ancora'
print('Paridade HTML/JS:',len(actual),'referências',dict(Counter(r['anchorState'] for r in actual if r)))
