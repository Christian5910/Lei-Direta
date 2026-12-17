"""Reproduce the 28 historical suites without requiring the historical evidence directory."""
import argparse,json,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=R/'validacao-local/regression');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
rows=json.loads((Path(__file__).with_name('regression_manifest.json')).read_text());results=[]
for row in rows:
    name=row['test'];cmd=[sys.executable if name.endswith('.py') else 'node',name]
    with (a.out/(name.replace('/','_')+'.log')).open('wb') as log:
        try:rc=subprocess.run(cmd,cwd=R,stdout=log,stderr=subprocess.STDOUT,timeout=180).returncode
        except (OSError,subprocess.TimeoutExpired) as e:log.write(str(e).encode());rc=125
    results.append({'test':name,'cp05':row['cp05'],'actual':rc});print(rc,name,flush=True)
(a.out/'results.json').write_text(json.dumps(results,indent=2));sys.exit(int(any(x['actual'] for x in results)))
