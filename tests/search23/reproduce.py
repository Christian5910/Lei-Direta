"""Execute controlled ranking matrix and the original WQF evaluator."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from summarize import analyze


def command(invocation, output=None, env=None):
    r=subprocess.run(invocation,capture_output=True,check=False,env=env)
    if r.returncode:
        raise RuntimeError(r.stderr.decode('utf-8','replace').replace(str(Path.cwd()), '<projeto>').strip())
    raw=json.loads(r.stdout)
    if output:
        output.write_bytes(r.stdout)
    return raw


def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--base', required=True, type=Path)
    a.add_argument('--candidate', default='.', type=Path)
    a.add_argument('--wqf', required=True, type=Path, help='Raiz do pacote WQF original')
    a.add_argument('--output', required=True, type=Path)
    a.add_argument('--node', default='node')
    a.add_argument('--browser', action='store_true', help='Requer Playwright em NODE_PATH e PORTAL_CHROMIUM')
    a.add_argument('--known', action='store_true', help='Também executa regressão dos 128 casos da 2.2 e 36 anteriores')
    args=a.parse_args()
    home=Path(__file__).resolve().parent
    out=args.output.resolve()
    out.mkdir(parents=True,exist_ok=True)
    wqf=args.wqf.resolve()/'tools/search_metrics.py'
    if not wqf.is_file(): a.error('tools/search_metrics.py não encontrado na raiz WQF')
    sol=[]
    issues={}
    base=args.base.resolve()
    current=args.candidate.resolve()
    for label,engine,corpus,method in [
        ('baseline',base,base,'hybrid'),('baseline-bm25',base,base,'bm25'),
        ('candidate',current,current,'hybrid'),('candidate-bm25',current,current,'bm25'),
        ('candidate-old-index',current,base,'hybrid'),('old-engine-candidate-index',base,current,'hybrid'),
    ]:
        dest=out/f'{label}.json'
        try:
            raw=command([args.node,str(home/'benchmark.cjs'),str(engine),label,str(corpus),method],dest)
            sol.append(analyze(raw))
            command([sys.executable,str(wqf),str(dest),'--k','10'],out/f'wqf-{label}-k10.json')
        except (RuntimeError,json.JSONDecodeError) as e:
            issues[label]=str(e)
    if args.known:
        for label,tree in [('baseline',base),('candidate',current)]:
            for part in ('heldout','dev'):
                try:
                    command([args.node,str(home.parent/'search22/benchmark.cjs'),part,str(tree/'assets/search.js'),str(tree/'data/search.js')],out/f'known-{part}-{label}.json')
                except (RuntimeError,json.JSONDecodeError) as e:
                    issues[f'known-{part}-{label}']=str(e)
        syntax=[args.node,str(home.parent/'search22/historical.cjs'),str(base)]
        p=subprocess.run(syntax,capture_output=True,check=False,cwd=current)
        if p.returncode==0:
            (out/'known-historical-36.json').write_bytes(p.stdout)
        else:
            issues['known-historical-36']=p.stderr.decode('utf-8','replace').replace(str(current),'<projeto>').strip()
    if args.browser:
        for label,tree in [('baseline',base),('candidate',current)]:
            try:
                command([args.node,str(home/'interaction.cjs'),str(tree)],out/f'interaction-{label}.json',env=os.environ.copy())
            except (RuntimeError,json.JSONDecodeError) as e:
                issues[f'interaction-{label}']=str(e)
    (out/'summary.json').write_text(json.dumps(sol,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (out/'execucao.json').write_text(json.dumps({'completed':[r['label'] for r in sol],'blocked':issues},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return 0 if any(r['label']=='candidate' for r in sol) else 2


if __name__=='__main__':
    raise SystemExit(main())
