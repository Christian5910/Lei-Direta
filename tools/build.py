"""Deterministic build entrypoint used on supported platforms."""
import argparse,os,subprocess,sys,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1]
def run(*command):
    print('>',*command,flush=True)
    env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1'}
    subprocess.run(command,cwd=R,env=env,check=True)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--test',action='store_true')
    parser.add_argument('--standalone',type=Path,help='CLI oficial Tailwind 3.4.19')
    parser.add_argument('--reuse-icons',action='store_true',help='Reutiliza ícones já compilados; não é build integral dos ativos')
    a=parser.parse_args()
    run(sys.executable,'tools/assemble_search26.py')
    if not a.reuse_icons:run(sys.executable,'tools/build_design.py')
    else:print('Atenção: ícones compilados anteriores reutilizados.')
    run(sys.executable,'tools/build_css.py',*(['--standalone',str(a.standalone.resolve())] if a.standalone else []))
    for t in ['sync_data.py','build_guided.py','build_index.py','build_public.py']:
        run(sys.executable,'tools/'+t)
    if a.test:
        node=shutil.which('node')
        for t in sorted((R/'tests').glob('*.test.js')):
            run(node,t.relative_to(R))
        for t in ['editorial_test.py','public_test.py','quality/refs_parity.py']:
            run(sys.executable,'tests/'+t)
if __name__=='__main__':main()
