"""Full serves dist even if the source mirror changes; private paths stay inaccessible."""
import json,shutil,subprocess,sys,tempfile
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.error import HTTPError
ROOT=Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory(prefix='ld-server-boundary-') as d:
    r=Path(d);shutil.copytree(ROOT/'dist',r/'dist');shutil.copy2(ROOT/'server.py',r/'server.py');(r/'tools').mkdir();shutil.copy2(ROOT/'tools/pages.json',r/'tools/pages.json');shutil.copy2(ROOT/'tools/build_public.py',r/'tools/build_public.py');(r/'index.html').write_text('PRIVATE_SOURCE_SENTINEL');(r/'docs').mkdir();(r/'docs/secret.txt').write_text('PRIVATE_DOC_SENTINEL');(r/'.tools').mkdir();(r/'.tools/compiler.exe').write_bytes(b'private')
    p=subprocess.Popen([sys.executable,str(r/'server.py'),'--port','0'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        url=p.stdout.readline().strip();assert url.startswith('http://127.0.0.1:')
        with urlopen(url,timeout=5) as res:assert res.read()==(ROOT/'dist/index.html').read_bytes()
        for name in ('docs/secret.txt','.tools/compiler.exe','tests/checkpoint06/transaction_test.py','tools/build_public.py','dist/index.html','data/knowledge.json','research/manifesto.json','backups/x.zip','validacao-local/results.json','validation-references/manifest.json'):
            for method in ('GET','HEAD'):
                try:urlopen(Request(url+name,method=method),timeout=5)
                except HTTPError as e:assert e.code==404,(name,e.code)
                else:raise AssertionError(name)
    finally:p.terminate();p.wait(timeout=5)
    shutil.rmtree(r/'dist')
    p=subprocess.run([sys.executable,str(r/'server.py'),'--port','0'],capture_output=True,timeout=5)
    assert p.returncode!=0 and b'Distribu' in p.stderr
print('PASS dist-only source separation, 20 private HTTP GET/HEAD probes rejected; missing dist refuses to serve source.')
