"""Run the 28 CP02 selected historical suites; preserve failures and exit nonzero if any fail."""
from pathlib import Path
import subprocess, sys, json
R=Path(__file__).resolve().parents[2];out=R/'cp03-regression-local';out.mkdir(exist_ok=True)
paths=[line.split(' ',1)[1] for line in (R.parent/'evidencias-m1/tests/status.txt').read_text().splitlines() if line.strip()]
results=[]
for path in paths:
    cmd=[sys.executable if path.endswith('.py') else 'node',path]
    with (out/(Path(path).name+'.log')).open('wb') as f:
        p=subprocess.run(cmd,cwd=R,stdout=f,stderr=subprocess.STDOUT)
    results.append({'test':path,'exit_code':p.returncode});print(p.returncode,path,flush=True)
(out/'results.json').write_text(json.dumps(results,indent=2))
sys.exit(int(any(x['exit_code'] for x in results)))
