"""Canonical CSS build: pinned npm package or the official v3.4.19 standalone CLI."""
import argparse,hashlib,json,os,re,subprocess,sys,shutil,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--standalone',type=Path,help='Local official Tailwind CLI 3.4.19 executable');ap.add_argument('--public',action='store_true',help='Regenera HTML, dist e hashes; restaura os ativos anteriores se falhar');args=ap.parse_args()
version='3.4.19'
if args.standalone:
    exe=args.standalone.resolve()
    if not exe.is_file():ap.error('Executável oficial não encontrado.')
    # Official release asset digests (GitHub expanded_assets/v3.4.19, 2026-12-15).
    release=json.loads((ROOT/'tools/tailwind-release.json').read_text(encoding='utf-8'))
    if release['version']!=version:ap.error('Manifesto de versao divergente.')
    official=set(release['assets'].values())
    digest=hashlib.sha256(exe.read_bytes()).hexdigest()
    if digest not in official:ap.error('SHA-256 não corresponde aos ativos oficiais da versão 3.4.19.')
    info=subprocess.run([str(exe),'--help'],capture_output=True,text=True,encoding="utf-8",errors="replace",check=True)
    if not re.search(r'\bv?3\.4\.19\b',info.stdout+info.stderr):ap.error('Versão do CLI não confirmada: requer 3.4.19.')
    command=[str(exe)]
    print('SHA-256 CLI:',digest)
else:
    pkg=ROOT/'node_modules/tailwindcss/package.json'
    if not pkg.exists() or json.loads(pkg.read_text())['version']!=version:ap.error('Execute npm ci ou use --standalone com CLI oficial 3.4.19.')
    command=['node',str(pkg.parent/'lib/cli.js')]
# Generate templates first so scanning includes every generated class. Atomic replacement only on success.
subprocess.run([sys.executable,'tools/build_pages.py'],cwd=ROOT,check=True)
output=ROOT/'assets/tailwind.css';temp=output.with_suffix('.tmp.css')
try:
    temp.unlink(missing_ok=True)
    subprocess.run(command+['-c','tailwind.config.cjs','-i','design/tailwind.input.css','-o',str(temp),'--minify'],cwd=ROOT,check=True)
    css=temp.read_text(encoding='utf-8')
    if temp.stat().st_size<1000 or re.search(r'@(?:apply|tailwind)\b',css):raise RuntimeError('CSS incompleto')
    for required in ['.ld-section','.ld-mode','.ld-fine-result','.reading-grid','.sr-only','.grid','.lg\\:grid-cols-2']:
        if required not in css:raise RuntimeError('Contrato CSS ausente: '+required)
    if 'v4.1.10' in css or 'PREVIEW' in css:raise RuntimeError('Saída não canônica')
    temp.write_text('/* CANONICAL: Tailwind CSS 3.4.19; local. */\n'+css,encoding='utf-8',newline='\n')
    if args.public:
        # Roll back prior public artifacts if publication assembly fails; no remote publication.
        with tempfile.TemporaryDirectory(prefix='ld-css-backup-') as directory:
            backup=Path(directory)
            names=['assets/tailwind.css','sw-version.txt','sw.js','service-worker.js']
            for name in names:
                src=ROOT/name
                if src.exists():
                    dst=backup/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
            if (ROOT/'dist').exists():shutil.copytree(ROOT/'dist',backup/'dist')
            try:
                temp.replace(output)
                subprocess.run([sys.executable,'tools/build_public.py'],cwd=ROOT,check=True)
                if (ROOT/'dist/assets/tailwind.css').read_bytes()!=output.read_bytes():raise RuntimeError('dist/CSS diverge')
            except BaseException:
                for name in names:
                    src=backup/name;dst=ROOT/name
                    if src.exists():shutil.copy2(src,dst)
                    elif dst.exists():dst.unlink()
                if (ROOT/'dist').exists():shutil.rmtree(ROOT/'dist')
                if (backup/'dist').exists():shutil.copytree(backup/'dist',ROOT/'dist')
                raise
    else:temp.replace(output)
finally:temp.unlink(missing_ok=True)
print('Tailwind',version,output.stat().st_size,'bytes',hashlib.sha256(output.read_bytes()).hexdigest())
