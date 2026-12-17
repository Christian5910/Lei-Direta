"""Reproduz F12 da busca Lei Direta v2.5 e suas regressões históricas locais."""
from pathlib import Path
import argparse, json, subprocess, sys, os
from summary import summarize

HERE=Path(__file__).resolve().parent

def payload(args, env=None):
    p=subprocess.run([str(x) for x in args],env=env,capture_output=True,check=False)
    if p.returncode:raise RuntimeError(p.stderr.decode('utf-8','replace')[:3200].strip())
    return json.loads(p.stdout)

def save(f,x):
    f.write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ('base24','candidate','wqf','output'):p.add_argument('--'+key,type=Path,required=True)
    p.add_argument('--base23',type=Path);p.add_argument('--base22',type=Path)
    p.add_argument('--node',default='node')
    p.add_argument('--rounds',type=int,default=3)
    p.add_argument('--baseline-only',action='store_true')
    p.add_argument('--skip-history',action='store_true')
    p.add_argument('--only',choices=('reserva','known225','known162','comando'),nargs='+')
    p.add_argument('--lanes',nargs='+',help='Filtro de lanes; use 24,25,25-lexical,25-sem-escopo,25-sem-segmentacao,25-intencao-24,25-corpus-24,24-corpus-25.')
    a=p.parse_args()
    B=a.base24.resolve(); C=a.candidate.resolve(); E=a.output.resolve()
    W=a.wqf.resolve()/'tools/search_metrics.py'
    if not W.is_file():p.error('informe a raiz do Web Quality Framework original')
    E.mkdir(parents=True,exist_ok=True)
    lanes=[('24',B,B,'hybrid')]
    if not a.baseline_only:
        lanes += [('25',C,C,'hybrid'),('25-lexical',C,C,'lexical'),('25-sem-escopo',C,C,'no-scope'),
                  ('25-sem-segmentacao',C,C,'no-segmentation'),('25-intencao-24',C,C,'legacy-intent'),
                  ('25-corpus-24',C,B,'hybrid'),('24-corpus-25',B,C,'hybrid')]
    if a.lanes:lanes=[lane for lane in lanes if lane[0] in a.lanes]
    if not lanes:p.error('sem lanes selecionadas')
    failures={};ok=[]
    knownroot=next((r for r in (C,B) if (r/'tests/search24/reserva.tsv').exists()),B)
    env=os.environ.copy()|{'REGRESSION_ROOT':str(knownroot)}
    def replace_paths(s):
        for location,name in [(B,'<base24>'),(C,'<candidato>'),(E,'<evidencias>'),(HERE,'<harness>')]:
            s=s.replace(str(location),name)
        return s
    for fixture in a.only or ('known225','known162','comando','reserva'):
        aggregate=[]
        for label,engine,corpus,method in lanes:
            if fixture=='comando' and label not in ('24','25') and not a.lanes:continue
            key=f'{fixture}-{label}';out=E/(key+'.json')
            try:
                d=payload([a.node,HERE/'benchmark.cjs',engine,corpus,label,method,fixture,a.rounds],env)
                save(out,d);aggregate.append(summarize(d));ok.append(key)
                if label in ('24','25') and fixture!='comando':
                    save(E/f'wqf-{key}.json',payload([sys.executable,W,out,'--k','10']))
            except (RuntimeError,ValueError,KeyError,TypeError) as e:failures[key]=replace_paths(str(e))
        save(E/f'{fixture}-summary.json',aggregate)
    if not a.skip_history:
        past={'24':B,'25':C}
        if a.base23:past={'23':a.base23.resolve(),**past}
        if a.base22:past={'22':a.base22.resolve(),**past}
        history=[]
        for label,d in past.items():
            if a.baseline_only and label=='25':continue
            for part in ('dev','heldout'):
                key=f'conhecida-{part}-{label}'
                try:
                    result=payload([a.node,knownroot/'tests/search22/benchmark.cjs',part,d/'assets/search.js',d/'data/search.js'])
                    target=E/(key+'.json');save(target,result)
                    history.append(target);ok.append(key)
                except (RuntimeError,ValueError,KeyError,TypeError) as e:failures[key]=replace_paths(str(e))
        if history:
            try:save(E/'conhecida-128-summary.json',payload([sys.executable,knownroot/'tests/search22/summary.py',*history]))
            except (RuntimeError,ValueError,KeyError,TypeError) as e:failures['conhecida-128-summary']=replace_paths(str(e))
        for label,d in ((k,v) for k,v in past.items() if k in ('24','25') and not(a.baseline_only and k=='25')):
            for part, edition in [('dev','original'),('holdout','original'),('holdout','expanded')]:
                key=f'historica-wqf-{part}-{edition}-{label}'
                try:
                    value=payload([a.node,knownroot/'tests/wqf_search_benchmark.cjs',part,d/'assets/search.js',d/'data/search.js',edition])
                    target=E/(key+'.json');save(target,value)
                    save(E/f'wqf-{key}.json',payload([sys.executable,W,target,'--k','10']))
                    ok.append(key)
                except (RuntimeError,ValueError,KeyError,TypeError) as e:failures[key]=replace_paths(str(e))
        key='conhecida-36'
        script=knownroot/'tests/search22/historical.cjs'
        if a.baseline_only:root=B; old=a.base23
        else:root=C; old=B
        if old:
            try:
                cmd=[a.node,str(script),str(old.resolve())]
                proc=subprocess.run(cmd,capture_output=True,check=False,cwd=root)
                if proc.returncode:raise RuntimeError(proc.stderr.decode('utf-8','replace')[:3200])
                values=json.loads(proc.stdout);assert len(values)==36
                save(E/(key+'.json'),values);ok.append(key)
            except (RuntimeError,ValueError,KeyError,TypeError,AssertionError) as e:failures[key]=replace_paths(str(e))
    save(E/'execucao.json',{'lanes':[x[0] for x in lanes],'matrizes_concluidas':ok,'falhas':failures})
    if failures:
        for k,s in failures.items():print(k,s,file=sys.stderr)
    return bool(failures)

if __name__=='__main__':raise SystemExit(main())
