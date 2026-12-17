"""Reprodução 2.6 após abertura registrada; não lê candidato para preparar a reserva."""
import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path
from validate import parse

HERE=Path(__file__).resolve().parent
DEFAULT_VARIANT='hybrid'

def write(p,x):
    p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def getsha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def run(args,display=False):
    r=subprocess.run([str(x) for x in args],capture_output=True)
    if r.returncode:
        print(r.stderr.decode('utf-8','replace')[:5000],file=sys.stderr)
        raise RuntimeError(f'execução falhou: {args[0]} {Path(str(args[1])).name}')
    return r.stdout

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('base24','base25','candidate','wqf','opening','out'):p.add_argument('--'+name,type=Path,required=True)
    p.add_argument('--node',default='node')
    a=p.parse_args()
    E=a.out.resolve(); E.mkdir(parents=True,exist_ok=True)
    opening=json.loads(a.opening.read_text('utf-8'))
    assert opening.get('release') in ('known-criteria-met','documented-partial-candidate') and opening.get('opened_utc'),           'Falta o registro explícito de abertura.'
    manifest=json.loads((HERE/'manifest.json').read_text('utf-8'))
    reserve=HERE/'reserva.tsv'; families=HERE/'families.tsv'
    assert getsha(reserve)==manifest['sha256']==opening['reserve_sha256'],'Hash da reserva divergente'
    assert getsha(families)==manifest['familias_sha256'],'Hash das famílias divergente'
    assert getsha(a.candidate/'assets/search.js')==opening['engine_sha256'],'Motor diverge do congelamento'
    assert getsha(a.candidate/'data/search.js')==opening['index_sha256'],'Índice diverge do congelamento'
    w=a.wqf/'tools/search_metrics.py'
    assert w.is_file(),'Indique a raiz do WQF original'
    gold=E/'rotulos-reserva.json';write(gold,parse(reserve))
    runs=[('24',a.base24,a.base24),('25',a.base25,a.base25),('26',a.candidate,a.candidate)]
    for label,e,c in runs:
        out=E/label;out.mkdir(exist_ok=True)
        raw=out/'observado.json'
        raw.write_bytes(run([a.node,HERE/'collect.cjs',gold,e.resolve(),c.resolve(),label,DEFAULT_VARIANT]))
        run([sys.executable,HERE/'assess.py','--gold',gold,'--raw',raw,'--manifest',HERE/'manifest.json','--families',families,'--out',out])
        (out/'wqf-original.json').write_bytes(run([sys.executable,w,out/'entrada-wqf.json','--k','10']))
        print(label, (out/'metricas.json').stat().st_size,'bytes',flush=True)
    write(E/'execucao.json',dict(opening=opening,protocol_sha256={n:getsha(HERE/n) for n in ('validate.py','collect.cjs','assess.py','reproduce.py','PROTOCOLO.md')},
        scripts={'wqf_original_sha256':getsha(w)},variants='Produção de cada versão; ablações só nas regressões; nenhuma seleção por desempenho na reserva.',
        lanes=[q[0] for q in runs],verified_reserve_sha256=getsha(reserve)))
    write(E/'comparacao.json',[json.loads((E/x[0]/'metricas.json').read_text('utf-8')) for x in runs])

if __name__=='__main__':main()
