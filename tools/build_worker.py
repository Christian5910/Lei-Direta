"""Keep sw-version.txt and the worker byte identity in sync on each build."""
import base64, hashlib, json, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import ROOT, PUBLIC, WORKER
assets={f:'sha256-'+base64.b64encode(hashlib.sha256((ROOT/f).read_bytes()).digest()).decode('ascii') for f in sorted(PUBLIC-WORKER)}
pins=json.dumps(assets,separators=(',',':'),ensure_ascii=True)
template=(ROOT/'tools/worker-template.js').read_text(encoding='utf-8')
version=json.loads((ROOT/'data/knowledge.json').read_text(encoding='utf-8'))['edition']['edition']
release=version+'-'+hashlib.sha256((pins+template).encode('utf-8')).hexdigest()[:16]
script=f"const RELEASE={json.dumps(release)};\nconst ASSETS={pins};\n"+template
(ROOT/'sw-version.txt').write_text(release+'\n'+'\n'.join(assets)+'\n',encoding='utf-8',newline='\n')
for name in ('service-worker.js','sw.js'):
    (ROOT/name).write_bytes(script.encode('utf-8'))
print(f'Offline: {release}; {len(assets)} recursos')
