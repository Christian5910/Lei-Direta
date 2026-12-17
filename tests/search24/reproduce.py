"""Reproduz as matrizes de busca canônica 2.2–2.4 sem conectar a rede."""
import argparse,json,sys,os,subprocess
from pathlib import Path
from summary import evaluate

HERE=Path(__file__).resolve().parent

def run(args,out=None,env=None):
    r=subprocess.run(args,capture_output=True,env=env,check=False)
    if r.returncode:raise RuntimeError(r.stderr.decode('utf-8','replace').strip())
    payload=json.loads(r.stdout)
    if out:out.write_bytes(r.stdout)
    return payload

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('base22','base23','candidate','wqf','output'):p.add_argument('--'+name,required=True,type=Path)
    p.add_argument('--node',default='node')
    p.add_argument('--include-historical',action='store_true')
    p.add_argument('--without-candidate',action='store_true',help='Executa apenas 2.2 e 2.3.')
    a=p.parse_args()
    B22=a.base22.resolve(); B23=a.base23.resolve(); V=a.candidate.resolve(); E=a.output.resolve()
    wqf=a.wqf.resolve()/'tools/search_metrics.py'
    if not wqf.is_file():p.error('Indique o WQF original.')
    E.mkdir(parents=True,exist_ok=True)
    board=[('22',B22,B22,'hybrid'),('23',B23,B23,'hybrid')]
    variants=[('24',V,V,'hybrid'),('24-lexical',V,V,'bm25'),('24-sem-escopo',V,V,'no-scope'),('24-sem-segmentacao',V,V,'no-segmentation'),('24-corpo-23',V,B23,'hybrid'),('23-corpo-24',B23,V,'hybrid')]
    failures={}
    if not a.without_candidate:board.extend(variants)
    def note(s):
        for loc,mark in [(str(B22),'<base22>'),(str(B23),'<base23>'),(str(V),'<projeto>'),(str(E),'<evidencia>')]:s=s.replace(loc,mark)
        return s
    for fixture in ('known','reserva'):
        scored=[]
        for label,engine,corpus,method in board:
            output=E/f'{fixture}-{label}.json'
            try:
                r=run([a.node,str(HERE/'benchmark.cjs'),str(engine),str(corpus),label,method,fixture],output)
                scored.append(evaluate(r))
                if label in ('22','23','24'):
                    run([sys.executable,str(wqf),str(output),'--k','10'],E/f'wqf-{fixture}-{label}.json')
            except (RuntimeError,json.JSONDecodeError,KeyError) as e:
                failures[f'{fixture}-{label}']=note(str(e))
        (E/f'{fixture}-summary.json').write_text(json.dumps(scored,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    if a.include_historical:
        legacy=[]
        for label,engine,corpus,method in board[:3]:
            if label not in ('22','23','24'):continue
            for part in ('dev','heldout'):
                k=f'conhecida-{part}-{label}'
                try:
                    legacy.append(E/f'{k}.json')
                    run([a.node,str(HERE.parent/'search22/benchmark.cjs'),part,str(engine/'assets/search.js'),str(corpus/'data/search.js')],legacy[-1])
                except (RuntimeError,json.JSONDecodeError) as e:
                    failures[k]=note(str(e));legacy.pop()
        if legacy:run([sys.executable,str(HERE.parent/'search22/summary.py'),*map(str,legacy)],E/'conhecida-128-summary.json')
        if not a.without_candidate:
            try:
                out=subprocess.run([a.node,str(HERE.parent/'search22/historical.cjs'),str(B23)],cwd=V,capture_output=True,check=False)
                if out.returncode:raise RuntimeError(out.stderr.decode('utf-8','replace').strip())
                a36=json.loads(out.stdout);assert len(a36)==36
                (E/'conhecida-36.json').write_bytes(out.stdout)
            except (RuntimeError,json.JSONDecodeError) as e:
                failures['conhecida-36']=note(str(e))
    (E/'execucao.json').write_text(json.dumps(dict(engines=[r[0] for r in board],failures=failures),indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    for k,s in failures.items():print(k,s,file=sys.stderr)
    return bool(failures)

if __name__=='__main__':raise SystemExit(main())
