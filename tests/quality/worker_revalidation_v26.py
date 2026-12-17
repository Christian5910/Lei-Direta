"""Compare HTTP worker revalidation across distributions with identical ZIP timestamps.
Run: python tests/quality/worker_revalidation_v26.py ROOT_2.4 ROOT_2.5 [ROOT_2.6]
"""
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
import json, subprocess, sys
from urllib.parse import urlsplit

def inspect(root, previous=None):
    p=subprocess.Popen([sys.executable,'server.py','--port','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        addr=urlsplit(p.stdout.readline().strip())
        assert addr.hostname=='127.0.0.1', addr
        entries={}
        for key in ['service-worker.js','sw.js','sw-version.txt','index.html']:
            uri='/'+key
            def query(method,headers=None):
                c=HTTPConnection(addr.hostname,addr.port,timeout=3)
                try:
                    c.request(method,uri,headers=headers or {})
                    r=c.getresponse()
                    return r.status,r.getheader('Last-Modified'),r.getheader('Cache-Control'),r.read()
                finally:
                    c.close()
            status,mtime,policy,body=query('GET')
            assert status==200 and body==(root/key).read_bytes(),key
            entry=entries[key]={'lastModified':mtime,'cacheControl':policy,'bytes':len(body),'sha256':sha256(body).hexdigest()}
            if previous:
                validator=previous[key]['lastModified']
                x=query('GET',{'If-Modified-Since':validator})
                y=query('HEAD',{'If-Modified-Since':validator})
                assert not y[3] and x[0]==y[0],(key,x[0],y[0])
                entry['withPreviousTimestamp']={'validator':validator,'status':x[0],'bytes':len(x[3]),'head':y[0]}
                if x[0]==200: assert x[3]==body,key
        return entries
    finally:
        p.terminate();p.wait(timeout=8)

if __name__=='__main__':
    roots=[Path(a).resolve() for a in sys.argv[1:]]
    if not 2<=len(roots)<=3:
        raise SystemExit('Forneça diretórios 2.4, 2.5 e, opcionalmente, 2.6.')
    versions=[(r/'sw-version.txt').read_text().splitlines()[0] for r in roots]
    evidence={}
    prev=None
    for v,r in zip(versions,roots):
        prev=evidence[v]=inspect(r,prev)
    print(json.dumps(evidence,indent=2))
    # 2.4 vs 2.5 demonstrates the problem in ZIPs with identical timestamps.
    a,b=(evidence[v]['service-worker.js'] for v in versions[:2])
    assert a['sha256']!=b['sha256']
    if a['lastModified']==b['lastModified']:
        assert b['withPreviousTimestamp']['status']==304,'equal timestamp reproduction changed'
    if len(roots)==3:
        c=evidence[versions[2]]
        assert all(c[k]['withPreviousTimestamp']['status']==200 for k in ('service-worker.js','sw.js','sw-version.txt'))
        assert all(c[k]['cacheControl']=='no-cache' for k in ('service-worker.js','sw.js','sw-version.txt'))
