"""Known fixtures and unchanged historical metric functions, never F12-v26."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse, json, subprocess, sys, os
here=Path(__file__).resolve().parent
root=here.parents[1]
sys.path.insert(0,str(here.parent/'search25'))
from summary import summarize
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--root',type=Path,default=root)
ap.add_argument('--corpus',type=Path)
ap.add_argument('--output',type=Path,required=True)
ap.add_argument('--label',default='26')
ap.add_argument('--rounds',default='1')
ap.add_argument('--variants',nargs='+',default=['hybrid','legacy-planner','union-planner','lexical','passage-retrieval','legacy-evidence','linear-intent','rule-intent'])
a=ap.parse_args();a.output.mkdir(parents=True,exist_ok=True)
fams=('known225','known162','reserva','comando')
def task(pair):
    v,f=pair
    out=a.output/f'{a.label}-{v}-{f}.json'
    with out.open('wb') as target:
        subprocess.run(['node',str(here/'known-lane.cjs'),v,str(a.root),str(a.corpus or a.root),a.label+' '+v,'hybrid',f,str(a.rounds)],
                       check=True,env=os.environ|{'REGRESSION_ROOT':str(root)},stdout=target)
    d=json.loads(out.read_bytes())
    entry=summarize(d);entry['pipeline_variant']=v
    # Avoid copying the build manifest's complete route list into the compact table.
    entry['engine_build']=(entry.get('engine_build') or '').splitlines()[0:1]
    entry['corpus_build']=(entry.get('corpus_build') or '').splitlines()[0:1]
    return entry
work=[(v,f) for v in a.variants for f in fams]
with ThreadPoolExecutor(max_workers=4) as pool: results=list(pool.map(task,work))
(a.output/f'{a.label}-summary.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
