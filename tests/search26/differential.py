"""Report gains/losses by ID; original F12 summary handles response matching."""
from pathlib import Path
import csv, json, argparse, sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'search25'))
from summary import summarize
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('results',type=Path);ap.add_argument('output',type=Path)
a=ap.parse_args()
sets=['known225','known162','reserva','comando','known100']
def rows(version,f):
    p=(a.results/('base'+version)/(f+'.json')) if version!='26' else a.results/'final-known'/('known100-26.json' if f=='known100' else f'26-hybrid-{f}.json')
    return json.loads(p.read_bytes())
def ok(x):
    return any(x['judgments'].get(g,0)>=2 for g in x['ranking'][:5])
with a.output.open('w',encoding='utf-8',newline='') as out:
    writer=csv.writer(out,delimiter='\t')
    writer.writerow(('conjunto','id','dimensão','2.4','2.5','2.6','2.4 top5','2.5 top5','2.6 top5','2.6 estados','consulta fictícia'))
    for f in sets:
        items=[rows(v,f) for v in ['24','25','26']]
        s=[summarize(x).get('failures',{}) if f!='known100' else {} for x in items]
        for q24,q25,q26 in zip(*(x['queries'] for x in items),strict=True):
            key=q26['id'];qs=[q24,q25,q26];assert all(x['id']==key for x in qs)
            def add(name,vals):
                if len(set(vals))<=1:return
                writer.writerow((f,key,name,*vals,*(';'.join(x['ranking'][:5]) for x in qs),
                    ';'.join(v['state'] for v in q26.get('shown',[])),q26['query']))
            if any(q26['judgments'].values()):add('top5 substancial',[ok(x) for x in qs])
            if f!='known100' and (all(not x['judgments'] for x in qs) or q26.get('cls')=='negativa'):
                add('sem cartões',[not x['ranking'] for x in qs])
            if f=='known100' and not any(q26['judgments'].values()):add('sem cartões',[not x['ranking'] for x in qs])
            for name in sorted(set().union(*(set(x) for x in s))):
                fsets=[v.get(name,[]) for v in s]
                if all(isinstance(x,list) for x in fsets) and any(key in x for x in fsets):
                    add('F12 '+name,[key not in x for x in fsets])
