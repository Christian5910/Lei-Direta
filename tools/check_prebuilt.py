"""Read-only deploy preflight. Does not compile, fetch, serve or modify files."""
from pathlib import Path
import argparse, base64, hashlib, json, os, re, sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from server import PUBLIC, WORKER, FONT_FILES, SAFETY_HEADERS
from tools.windows.install_rawline import verify_cache

def require(condition, message):
    if not condition: raise ValueError(message)

def check(allow_font_fallback=False):
    d=ROOT/'dist'
    require(d.is_dir(),'dist/ ausente: compile no Windows e inclua dist/ no Git.')
    actual={p.relative_to(d).as_posix() for p in d.rglob('*') if p.is_file()}
    require(actual==PUBLIC|{'_headers'},f'dist divergente. Ausentes: {sorted((PUBLIC|{"_headers"})-actual)}; extras: {sorted(actual-(PUBLIC|{"_headers"}))}')
    for n in PUBLIC:
        require(not (d/n).is_symlink() and (ROOT/n).read_bytes()==(d/n).read_bytes(),f'Arquivo divergente: {n}')
    require((d/'assets/tailwind.css').read_text(encoding='utf8').startswith('/* CANONICAL: Tailwind CSS 3.4.19; local. */'),'Tailwind canonico ausente.')
    if FONT_FILES <= PUBLIC:
        fonts=ROOT/'assets/fonts'
        verify_cache(fonts,json.loads((fonts/'rawline-lock.json').read_text(encoding='utf8')))
        css=(d/'assets/rawline.css').read_text(encoding='utf8')
        require(all(f'fonts/rawline-{w}.woff2' in css for w in (400,500,600,700,800)),'CSS Rawline incompleto.')
    else:
        require(allow_font_fallback and os.getenv('NETLIFY')!='true','Rawline ausente. Execute CONFIGURAR-TAILWIND.ps1 antes de publicar.')
        print('AVISO: teste local sem Rawline; nao e um aceite de publicacao.')
    worker=(d/'service-worker.js').read_text(encoding='utf8')
    require((d/'sw.js').read_bytes()==(d/'service-worker.js').read_bytes(),'Workers divergentes.')
    m=re.search(r'const ASSETS=(\{.*?\});',worker)
    require(m is not None,'Manifesto de hashes ausente.')
    pins=json.loads(m.group(1)); release,*paths=(d/'sw-version.txt').read_text(encoding='utf8').splitlines()
    require(set(pins)==PUBLIC-WORKER and paths==list(pins) and f'const RELEASE="{release}";' in worker,'Manifesto PWA divergente.')
    for n,h in pins.items():
        require(h=='sha256-'+base64.b64encode(hashlib.sha256((d/n).read_bytes()).digest()).decode(),f'Hash PWA incorreto: {n}')
    manifest=json.loads((d/'manifest.json').read_text(encoding='utf8'))
    require(manifest['display']=='standalone' and manifest['start_url']=='./index.html' and manifest['scope']=='./','Manifesto de instalacao invalido.')
    require(all(x['src'].removeprefix('./') in PUBLIC for x in manifest['icons']),'Icones PWA ausentes.')
    headers=(d/'_headers').read_text(encoding='utf8')
    expected='/*\n'+''.join(f'  {k}: {v}\n' for k,v in SAFETY_HEADERS.items())+''.join(f'/{n}\n  Cache-Control: no-cache\n' for n in sorted(WORKER|{'manifest.json'}))
    require(headers==expected,'Cabecalhos de seguranca divergentes.')
    corpus=ROOT/'backend/corpus'; rows=json.loads((corpus/'index.json').read_text(encoding='utf8'))
    require(bool(rows) and len({r['id'] for r in rows})==len(rows),'Indice privado invalido.')
    for r in rows:
        n=r['file']; require(Path(n).name==n and not Path(n).is_absolute(),'Nome de corpus invalido.')
        require(hashlib.sha256((corpus/n).read_bytes()).hexdigest()==r['sha256'],f'Corpus divergente: {n}')
    require((ROOT/'backend/policy.json').is_file() and (ROOT/'netlify/functions/chat.mjs').is_file(),'Backend ausente.')
    print(f'OK: {release}; {len(PUBLIC)} recursos, {len(rows)} registros do corpus, hashes e cabecalhos conferidos.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--allow-font-fallback',action='store_true',help='Somente teste local da distribuicao anterior; nao publicar.')
    try:check(p.parse_args().allow_font_fallback)
    except (OSError,ValueError,KeyError,TypeError) as e: print('ERRO:',e,file=sys.stderr);sys.exit(1)
