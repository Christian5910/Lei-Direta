"""Install upstream Rawline locally from one public ZIP, without GitHub REST API.
The initial archive is acquired over HTTPS (or explicitly supplied by the owner).
Record its digest, optional git-archive commit, and per-file SHA-256. No CDN at runtime.
"""
from pathlib import Path, PurePosixPath
from io import BytesIO
from zipfile import ZipFile
import hashlib, json, re, tempfile, urllib.request, sys, os

ROOT = Path(__file__).resolve().parents[2]
REPO = 'h-ibaldo/Raleway_Fixed_Numerals'
REF = 'refs/heads/master'
URL = 'https://codeload.github.com/' + REPO + '/zip/' + REF
MANUAL = Path('.tools/rawline/rawline-source.zip')
WEIGHTS = (400,500,600,700,800)
FILES = {f'rawline-{w}.woff2': f'font/rawline-{w}.woff2' for w in WEIGHTS}
FILES.update({'OFL-Rawline.txt':'SIL Open Font License.txt','Copyright-Rawline.txt':'Copyright.txt'})
MAX_ARCHIVE = 32 * 1024 * 1024
MAX_FILE = 2_000_000

def digest(b): return hashlib.sha256(b).hexdigest()
def sha(p): return digest(p.read_bytes())
def hex_digest(value, size): return isinstance(value,str) and re.fullmatch(f'[0-9a-f]{{{size}}}',value) is not None

def get(url, limit=MAX_ARCHIVE):
    req = urllib.request.Request(url,headers={'User-Agent':'Lei-Direta-Rawline-Installer/1.1','Accept':'application/zip'})
    with urllib.request.urlopen(req,timeout=90) as response:
        b = response.read(limit+1)
    if not b or len(b)>limit: raise ValueError('ZIP ausente ou tamanho inesperado')
    return b

def check(name,b):
    if not b or len(b)>MAX_FILE: raise ValueError('Tamanho invalido: '+name)
    if name.endswith('.woff2'):
        # WOFF2 header (48 bytes), file signature and advertised file length.
        if len(b)<1000 or b[:4]!=b'wOF2' or int.from_bytes(b[8:12],'big')!=len(b) or int.from_bytes(b[12:14],'big')==0:
            raise ValueError('WOFF2 invalido: '+name)
    if name=='OFL-Rawline.txt' and 'OPEN FONT LICENSE' not in b.decode('utf-8-sig',errors='replace').upper():
        raise ValueError('Licenca OFL nao confirmada')
    if name=='Copyright-Rawline.txt' and 'copyright' not in b.decode('utf-8-sig',errors='replace').lower():
        raise ValueError('Aviso autoral nao confirmado')

def read_archive(data):
    """Read only seven expected regular file entries; never extract the archive tree."""
    if not data or len(data)>MAX_ARCHIVE: raise ValueError('ZIP ausente ou tamanho inesperado')
    with ZipFile(BytesIO(data)) as z:
        entries=z.infolist()
        roots={PurePosixPath(i.filename).parts[0] for i in entries if PurePosixPath(i.filename).parts}
        if len(roots)!=1 or not next(iter(roots)).startswith('Raleway_Fixed_Numerals-'):
            raise ValueError('ZIP nao corresponde a estrutura esperada do repositorio Rawline')
        prefix=next(iter(roots))+'/'
        selected={}
        for name,rel in FILES.items():
            matches=[i for i in entries if i.filename==prefix+rel]
            if len(matches)!=1 or matches[0].is_dir() or matches[0].file_size>MAX_FILE:
                raise ValueError('Arquivo obrigatorio ausente, duplicado ou excessivo: '+rel)
            b=z.read(matches[0]);check(name,b);selected[name]=b
        comment=z.comment.decode('ascii',errors='replace').strip().lower()
        commit=comment if hex_digest(comment,40) else None
    return selected,commit

def verify_cache(fonts,meta):
    if not isinstance(meta,dict) or meta.get('repository')!=REPO or set(meta.get('sha256',{}))!=set(FILES):
        raise ValueError('Lock Rawline invalido')
    if meta.get('schema')==2:
        if meta.get('source_ref')!=REF or not hex_digest(meta.get('archive_sha256'),64) or (meta.get('commit') is not None and not hex_digest(meta['commit'],40)):
            raise ValueError('Proveniencia Rawline invalida')
    elif not hex_digest(meta.get('commit'),40):
        raise ValueError('Lock Rawline anterior invalido')
    for name,h in meta['sha256'].items():
        p=fonts/name
        if not hex_digest(h,64) or not p.is_file() or sha(p)!=h:
            raise ValueError('Cache Rawline alterado: '+name+'; preserve e revise assets/fonts antes de tentar novamente')
        check(name,p.read_bytes())

def install(root=ROOT):
    root=Path(root);assets=root/'assets';fonts=assets/'fonts';lock=fonts/'rawline-lock.json'
    if lock.is_file():
        meta=json.loads(lock.read_text(encoding='utf8'));verify_cache(fonts,meta)
        print('Rawline local verificada; sem novo download.')
    else:
        if fonts.exists() and any(fonts.iterdir()):
            raise ValueError('Pasta assets/fonts ja contem arquivos sem lock. Preserve-os e revise antes de instalar.')
        manual=root/MANUAL
        manual.parent.mkdir(parents=True,exist_ok=True)
        if manual.is_file():
            if manual.stat().st_size>MAX_ARCHIVE: raise ValueError('ZIP local Rawline muito grande')
            data=manual.read_bytes();source='arquivo local fornecido pelo proprietario'
            print('Usando ZIP local Rawline:',manual)
        else:
            print('Baixando Rawline pelo ZIP publico (sem API GitHub)...')
            try: data=get(URL)
            except (OSError,ValueError) as exc:
                raise RuntimeError(f'Download Rawline falhou: {exc}. Baixe {URL} no navegador e salve como {manual}; execute novamente.') from exc
            source=URL
        files,commit=read_archive(data)
        meta={'schema':2,'repository':REPO,'source_ref':REF,'source':source,'commit':commit,
              'archive_sha256':digest(data),'sha256':{n:digest(b) for n,b in files.items()},
              'license':'OFL 1.1; upstream license and copyright preserved'}
        # Stage on the same volume and promote the complete directory, never partial fonts.
        with tempfile.TemporaryDirectory(prefix='rawline-',dir=assets) as d:
            stage=Path(d)/'fonts';stage.mkdir()
            for name,b in files.items(): (stage/name).write_bytes(b)
            (stage/'rawline-lock.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf8')
            verify_cache(stage,meta)
            if fonts.exists(): fonts.rmdir()
            os.replace(stage,fonts)
        print('Rawline local obtida; SHA-256 ZIP:',meta['archive_sha256'])
        print('Commit informado pelo ZIP:',commit or 'nao informado; snapshot identificado por SHA-256')
    provenance=meta.get('commit') or meta['archive_sha256']
    css='/* Rawline - upstream OFL, local; snapshot '+provenance+' */\n'
    css+='\n'.join('@font-face{font-family:Rawline;font-style:normal;font-weight:%d;font-display:swap;src:url("fonts/rawline-%d.woff2") format("woff2")}'%(w,w) for w in WEIGHTS)+'\n'
    pending=assets/'rawline.tmp.css'
    try: pending.write_text(css,encoding='utf8',newline='\n');os.replace(pending,assets/'rawline.css')
    finally: pending.unlink(missing_ok=True)

if __name__=='__main__':
    try: install()
    except Exception as e: print('ERRO Rawline:',e,file=sys.stderr);sys.exit(1)
