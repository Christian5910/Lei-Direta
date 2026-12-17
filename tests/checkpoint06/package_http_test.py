"""Verify compact archive against dist and serve all public assets from fresh extraction."""
import pathlib,tempfile,zipfile,subprocess,sys,urllib.request,urllib.error
R=pathlib.Path(__file__).resolve().parents[2]
with zipfile.ZipFile(sys.argv[1]) as z:
 names=set(z.namelist());public={p.relative_to(R/'dist').as_posix() for p in (R/'dist').rglob('*') if p.is_file()}
 assert names-public=={'ABRIR.cmd','BUILD.json','LEIA-ME.txt','server.py','tools/pages.json','tools/windows/python.cmd'}
 assert z.testzip() is None
 for n in public:assert z.read(n)==(R/'dist'/n).read_bytes(),n
 with tempfile.TemporaryDirectory(prefix='ld06-compact-') as d:
  z.extractall(d);p=subprocess.Popen([sys.executable,str(pathlib.Path(d)/'server.py'),'--port','0'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  try:
   u=p.stdout.readline().strip();assert u.startswith('http://127.0.0.1:');count=0
   for n in sorted(public-{'_headers'}):
    with urllib.request.urlopen(u+n,timeout=5) as res:assert res.read()==z.read(n);count+=1
   for n in ('server.py','tools/pages.json','tools/windows/python.cmd','BUILD.json','LEIA-ME.txt','docs/INDEX.md'):
    try:urllib.request.urlopen(u+n,timeout=5)
    except urllib.error.HTTPError as e:assert e.code==404
    else:raise AssertionError(n)
  finally:p.terminate();p.wait(timeout=5)
 print('PASS compact public parity:',len(public),'files; HTTP:',count,'resources; 6 nonpublic paths rejected.')
