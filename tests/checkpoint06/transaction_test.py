"""Tests real staging, HTTP integrity, normal promotion and rollback; no fake compiler acceptance."""
import hashlib, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import build_transaction as bt

def snapshot(root):
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file() and '__pycache__' not in p.parts and '.tools' not in p.parts}

def init(root):
    root.mkdir();bt.stage_inputs(ROOT,root)
    for n in json.loads((ROOT/'tools/pages.json').read_text()):
        p=root/n;p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/n,p)
    shutil.copytree(ROOT/'dist',root/'dist')

with tempfile.TemporaryDirectory(prefix='ld-test-cp06-') as d:
    base=Path(d);root=base/'project with spaces';init(root);original=snapshot(root)
    fake=base/'invalid.exe';fake.write_bytes(b'not an official executable')
    # Use actual production call, not a mocked hash or compiler. Must refuse before execution.
    try:bt.build(root,fake)
    except subprocess.CalledProcessError:pass
    else:raise AssertionError('Invalid compiler accepted')
    assert snapshot(root)==original and not (root/'.tools/build.lock').exists()
    print('PASS invalid compiler: no changes to existing distribution')
    # A distinct staged CSS marker exercises actual HTML/worker/public assembly;
    # it is a test fixture, NOT a canonical Tailwind compilation.
    for mode in ('failed-check','success'):
        work=base/mode;work.mkdir();stage=work/'stage';stage.mkdir();bt.stage_inputs(root,stage)
        with (stage/'assets/tailwind.css').open('a',encoding='utf-8') as f:f.write('\n/* test fixture only */\n')
        bt.run(stage,'tools/build_public.py');bt.run(stage,'tests/public_test.py')
        if mode=='failed-check':
            with patch.object(bt,'run',side_effect=RuntimeError('injected post-promotion integrity failure')):
                try:bt.promote(root,stage,work)
                except RuntimeError as e:assert 'injected' in str(e)
                else:raise AssertionError('Expected promotion failure')
            assert snapshot(root)==original
            print('PASS post-promotion failure rolls back generated files and dist')
        else:
            bt.promote(root,stage,work)
            assert snapshot(root)!=original
            assert (root/'assets/tailwind.css').read_bytes()==(root/'dist/assets/tailwind.css').read_bytes()
            assert (root/'dist/sw-version.txt').read_bytes()!= (ROOT/'dist/sw-version.txt').read_bytes()
            print('PASS successful promotion updates CSS and PWA release')
    lock=root/'.tools/build.lock';lock.mkdir();before=snapshot(root)
    try:bt.build(root,fake)
    except RuntimeError as e:assert 'Outro build' in str(e)
    else:raise AssertionError('Concurrent build was not blocked')
    assert snapshot(root)==before
    print('PASS existing transaction lock refuses new build')
