"""Stage canonical Tailwind build, test, then promote; no network or package installs."""
import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]

def run(root, *args):
    subprocess.run([sys.executable, *map(str,args)], cwd=root, check=True)

def stage_inputs(root, stage):
    # All generated HTML comes from build_pages; only non-HTML runtime inputs
    # and canonical data are copied. Never copy docs, tests history or dist.
    for d in ('assets','data','design'):
        shutil.copytree(root/d,stage/d,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    for n in ('server.py','package.json','package-lock.json','tailwind.config.cjs','manifest.json','offline.html','sw.js','service-worker.js','sw-version.txt','tools/pages.json','tools/build_css.py','tools/build_pages.py','tools/build_public.py','tools/build_worker.py','tools/worker-template.js','tools/legal_refs.py','tools/tailwind-release.json','tests/public_test.py'):
        p=stage/n; p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(root/n,p)
    if (root/'tools/build_chat_corpus.py').is_file():shutil.copy2(root/'tools/build_chat_corpus.py',stage/'tools/build_chat_corpus.py')

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def promote(root, stage, work):
    pages=json.loads((stage/'tools/pages.json').read_text(encoding='utf-8'))
    old_pages=json.loads((root/'tools/pages.json').read_text(encoding='utf-8'))
    if set(old_pages)-set(pages): raise RuntimeError('Rotas anteriores ausentes; migracao de rotas requer revisao explicita.')
    names=sorted(set(pages)|{'tools/pages.json','assets/tailwind.css','assets/law-finder.js','sw-version.txt','sw.js','service-worker.js'})
    backup=work/'previous';backup.mkdir()
    existed=[]
    for n in names:
        p=root/n
        if p.is_file():
            b=backup/n;b.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,b);existed.append(n)
    (backup/'manifest.json').write_text(json.dumps({'files':names,'existed':existed,'had_dist':(root/'dist').exists()},indent=2),encoding='utf-8')
    # Preserve old dist by rename on same filesystem. No public asset is touched
    # until stage validation passed. A normal exception rolls back both copies.
    moved=False;installed=False;changed=[];corpus_moved=False;corpus_installed=False
    corpus=root/'backend/corpus';new_corpus=stage/'backend/corpus'
    try:
        for n in names:
            dst=root/n;dst.parent.mkdir(parents=True,exist_ok=True)
            if dst.is_file() and sha(dst)==sha(stage/n):continue
            pending=work/'pending';shutil.copy2(stage/n,pending);os.replace(pending,dst);changed.append(n)
        if (root/'dist').exists():os.replace(root/'dist',backup/'dist');moved=True
        os.replace(stage/'dist',root/'dist');installed=True
        # Verify installed bytes against generated source, not just stage.
        run(root,'tests/public_test.py')
        if new_corpus.is_dir():
            corpus.parent.mkdir(exist_ok=True)
            if corpus.exists():os.replace(corpus,backup/'corpus');corpus_moved=True
            os.replace(new_corpus,corpus);corpus_installed=True
    except BaseException:
        try:
            if corpus_installed:shutil.rmtree(corpus)
            if corpus_moved:os.replace(backup/'corpus',corpus)
            if installed:shutil.rmtree(root/'dist')
            if moved:os.replace(backup/'dist',root/'dist')
            for n in reversed(changed):
                dst=root/n
                if n in existed:shutil.copy2(backup/n,dst)
                else:dst.unlink(missing_ok=True)
        except BaseException as recovery:
            raise RuntimeError(f'Restauracao incompleta; preserve {work} para recuperar: {recovery}') from recovery
        raise

def build(root, compiler):
    cache=root/'.tools';cache.mkdir(exist_ok=True)
    lock=cache/'build.lock'
    try:lock.mkdir()
    except FileExistsError:raise RuntimeError(f'Outro build ativo ou interrompido: {lock}. Nao remova antes de conferir o processo e os backups.')
    work=Path(tempfile.mkdtemp(prefix='transaction-',dir=cache));keep=False
    try:
        stage=work/'stage';stage.mkdir();stage_inputs(root,stage)
        run(stage,'tools/build_css.py','--standalone',Path(compiler).resolve(),'--public')
        run(stage,'tests/public_test.py')
        promote(root,stage,work)
        print('Build canonico validado:',(root/'dist/sw-version.txt').read_text().splitlines()[0])
    except BaseException as e:
        keep='Restauracao incompleta' in str(e)
        raise
    finally:
        if not keep:shutil.rmtree(work)
        if not keep:lock.rmdir()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--standalone',required=True,type=Path);a=p.parse_args()
    try:build(ROOT,a.standalone)
    except Exception as e:print('ERRO:',e,file=sys.stderr);sys.exit(1)
