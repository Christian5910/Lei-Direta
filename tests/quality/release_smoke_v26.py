"""Test the assembled ZIP via its local Python entrypoint. Does not execute CMD."""
from argparse import ArgumentParser
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from hashlib import sha256
import gzip, json, os, subprocess, sys
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener
from zipfile import ZipFile

def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('zip',type=Path)
    parser.add_argument('--output',type=Path)
    r=parser.parse_args()
    with TemporaryDirectory(prefix='Lei Direta 26 - teste local ') as d, ZipFile(r.zip) as z:
        members=z.namelist()
        assert len(members)==len(set(members))==len({n.casefold() for n in members})
        assert all(n.startswith('portal-juridico/') and not (set(PurePosixPath(n).parts)&{'..','.git','node_modules','__pycache__','.env'}) for n in members)
        assert z.testzip() is None
        z.extractall(d)
        src=Path(d)/'portal-juridico'; dist=src/'dist'
        cmd=(src/'ABRIR-WINDOWS.cmd').read_bytes()
        normalized=cmd.replace(b'\r\n',b'\n')
        assert b'cd /d "%~dp0"' in normalized and b'py -3 server.py --open' in normalized and b'python server.py --open' in normalized
        assert b'\n' not in cmd.replace(b'\r\n',b''), 'launcher deve usar CRLF'
        assert not (dist/'docs').exists() and not (dist/'tests').exists()
        version,*pins=(dist/'sw-version.txt').read_text(encoding='utf-8').splitlines()
        assert version.startswith('2.6-')
        assert all((src/n).read_bytes()==(dist/n).read_bytes() for n in pins)
        h=sha256()
        for n in sorted(pins):
            h.update(n.encode()+b'\0'+sha256((dist/n).read_bytes()).digest())
        opener=build_opener(ProxyHandler({}))
        spool=subprocess.Popen([sys.executable,str(src/'server.py'),'--port','0'],cwd=d,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
        try:
            origin=spool.stdout.readline().strip()
            assert origin.startswith('http://127.0.0.1:') and origin.endswith('/')
            ok,block={},{}
            for p in ['','busca/','temas/lgpd/direitos/index.html','ferramentas/casos/index.html','assets/search.js','service-worker.js','sw-version.txt','data/search.js']:
                with opener.open(origin+p,timeout=5) as x:
                    assert x.status==200 and "connect-src 'self'" in x.headers['Content-Security-Policy']
                    ok[p or '/']=x.status
            compressed={}
            for p in ['data/search.js','assets/search.js']:
                original=(dist/p).read_bytes()
                with opener.open(Request(origin+p,headers={'Accept-Encoding':'gzip'}),timeout=5) as x:
                    assert x.headers['Content-Encoding']=='gzip' and x.headers['Vary']=='Accept-Encoding'
                    payload=x.read()
                    assert len(payload)<len(original) and gzip.decompress(payload)==original
                    compressed[p]={'gzip':len(payload),'identity':len(original)}
                with opener.open(Request(origin+p,headers={'Accept-Encoding':'gzip;q=0'}),timeout=5) as x:
                    assert not x.headers.get('Content-Encoding') and x.headers['Vary']=='Accept-Encoding' and x.read()==original
                with opener.open(Request(origin+p,headers={'Accept-Encoding':'gzip'},method='HEAD'),timeout=5) as x:
                    assert x.headers['Content-Encoding']=='gzip' and int(x.headers['Content-Length'])==len(payload) and not x.read()
            for p in ['server.py','dist/sw.js','AGENTS.md','docs/CHANGELOG.md','data/laws.json','tools/pages.json','experiments/neural/index.html','tests/search25/reserva.tsv']:
                for method in ['GET','HEAD']:
                    try:
                        with opener.open(Request(origin+p,method=method),timeout=5):
                            raise AssertionError('Arquivo de fonte foi servido: '+p)
                    except HTTPError as e:
                        assert e.code==404
                        block[method+' '+p]=e.code
            # Simulate identical ZIP mtimes. The sent validator can predate
            # or postdate the new ZIP; timestamps cannot identify a release.
            fresh={'If-Modified-Since':format_datetime(datetime.now(timezone.utc)+timedelta(days=1),usegmt=True)}
            worker={}
            for p in ['service-worker.js','sw.js','sw-version.txt']:
                with opener.open(Request(origin+p,headers=fresh),timeout=5) as x:
                    assert x.status==200 and x.read()==(dist/p).read_bytes(),p
                    worker[p]=x.status
        finally:
            spool.terminate()
            try:
                spool.wait(timeout=8)
            except subprocess.TimeoutExpired:
                spool.kill();spool.wait()
    result={'build':version,'sha256':sha256(r.zip.read_bytes()).hexdigest(),'bytes':r.zip.stat().st_size,
      'entries':len(members),'distFiles':len(pins)+4,'pinnedTreeSHA256':h.hexdigest(),
      'http':ok,'sourceBlocked':block,'workerTimestampRevalidation':worker,'compression':compressed,
      'os':sys.platform,'python':sys.version.split()[0],
      'launcher':'CRLF e caminho com espaços inspecionados; executou somente a entrada Python neste ambiente. CMD/Windows físico pendentes.'}
    rendered=json.dumps(result,indent=2,ensure_ascii=False)+'\n'
    if r.output:r.output.write_text(rendered,encoding='utf-8')
    print(rendered,end='')

if __name__=='__main__':
    main()
