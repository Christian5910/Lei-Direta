"""Production build: locked Tailwind, local Rawline, pinned PWA and public allowlist."""
from pathlib import Path
import argparse, os, subprocess, sys, json, hashlib
R=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--precompiled',action='store_true',help='Use the existing 3.4.19 artifact for a local reproduction without npm')
p.add_argument('--skip-font',action='store_true',help='Local reproduction only; do not download fonts')
a=p.parse_args()
if os.environ.get('NETLIFY')=='true' and (a.precompiled or a.skip_font):p.error('Production requires the canonical compiler and normal font preparation.')
def run(*args):subprocess.run([sys.executable,*args],cwd=R,check=True)
if not a.skip_font:
    # Upstream install records provenance; it is build-time only. A network failure must be visible.
    try:run('tools/windows/install_rawline.py')
    except subprocess.CalledProcessError:
        if os.environ.get('LEI_ALLOW_FONT_FALLBACK')!='1':raise SystemExit('Rawline indisponível. Refaça o build ou autorize LEI_ALLOW_FONT_FALLBACK=1 no escopo Builds.')
        print('ATENÇÃO: Rawline indisponível, usando fonte do sistema explicitamente autorizada.')
        if (R/'assets/fonts').exists() and any((R/'assets/fonts').iterdir()):raise SystemExit('Cache de fontes inconsistente. Revise antes de publicar.')
        (R/'assets/rawline.css').write_text('/* Fonte do sistema: fallback autorizado no build. */\n',encoding='utf-8')
if a.precompiled:
    if not (R/'assets/tailwind.css').read_text().startswith('/* CANONICAL: Tailwind CSS 3.4.19; local. */'):raise SystemExit('CSS não canônico')
    run('tools/build_public.py')
else:run('tools/build_css.py','--public')
run('tests/public_test.py')
print('Build de publicação:',(R/'dist/sw-version.txt').read_text().splitlines()[0])
