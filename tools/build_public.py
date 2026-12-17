"""Build one release and stage only the allowlist under dist/."""
from pathlib import Path
import shutil,sys,subprocess
ROOT=Path(__file__).resolve().parents[1]
subprocess.run([sys.executable,str(ROOT/'tools/build_pages.py')],check=True)
subprocess.run([sys.executable,str(ROOT/'tools/build_worker.py')],check=True)
if (ROOT/'tools/build_chat_corpus.py').is_file():subprocess.run([sys.executable,str(ROOT/'tools/build_chat_corpus.py')],check=True)
sys.path.insert(0,str(ROOT))
from server import PUBLIC, SAFETY_HEADERS, WORKER
D=ROOT/'dist';D.mkdir(exist_ok=True)
extras={p.relative_to(D).as_posix() for p in D.rglob('*') if p.is_file()}-(PUBLIC|{'_headers'})
legacy={'assets/brand-mark-contrast.svg','manifest.webmanifest','assets/offline.js','assets/app.js'}
if extras-legacy:
 raise SystemExit('Arquivos fora da lista de publicação em dist/: '+', '.join(sorted(extras-legacy)))
for name in extras & legacy:(D/name).unlink()
for name in sorted(PUBLIC):
 dest=D/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/name,dest)
(D/'_headers').write_text('/*\n'+''.join(f'  {k}: {v}\n' for k,v in SAFETY_HEADERS.items())+
    ''.join(f'/{name}\n  Cache-Control: no-cache\n' for name in sorted(WORKER|{'manifest.json'})),encoding='utf-8',newline='\n')
print(f'Publicação: {len(PUBLIC)} recursos mais _headers')
