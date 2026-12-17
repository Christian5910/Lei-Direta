"""CP06 parity with CP05 full ZIP and private/public boundaries."""
import json,sys,zipfile,hashlib
from pathlib import Path
R=Path(__file__).resolve().parents[2]
with zipfile.ZipFile(sys.argv[1]) as z:
 base='portal-juridico/'; old={n[len(base):] for n in z.namelist() if n.startswith(base) and not n.endswith('/')}
 for prefix in ('dist/','assets/','data/','tests/','design/'):
  paths=sorted(n for n in old if n.startswith(prefix)); assert paths
  for n in paths:assert (R/n).read_bytes()==z.read(base+n),n
  print(prefix,len(paths),'historical files unchanged')
 for n in ['package.json','package-lock.json','tailwind.config.cjs','tools/pages.json','tools/worker-template.js','docs/quality/rubric.json','research/manifesto.json']:
  assert (R/n).read_bytes()==z.read(base+n),n
 assert len(json.loads((R/'tools/pages.json').read_text()))==164
 assert sorted(x.name for x in R.glob('*.cmd'))==['ABRIR.cmd','CONFIGURAR-E-ABRIR.cmd','VALIDAR-INTERFACE-WINDOWS.cmd']
 assert '/docs/' in (R/'.gitignore').read_text().splitlines()
 print('PASS public bytes unchanged, original rubric, functional sources, historical tests and three launchers')
