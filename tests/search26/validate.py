"""Valida e manifesta reserva sintética sem fazer busca."""
from pathlib import Path
import collections as c, datetime as dt, hashlib, json, re, subprocess, sys, unicodedata as u

def normalize(s):
    return ' '.join(re.findall('[a-z0-9]+',u.normalize('NFKD',s.casefold()).encode('ascii','ignore').decode()))

def utf16(s):
    return len(s.encode('utf-16-le'))//2

def parse(file):
    data=[]
    for line in file.read_text('utf-8').splitlines():
        if not line or line.startswith('#'):continue
        ident,group,theme,q,packed=(x.strip() for x in line.split('|'))
        aspects=[]
        for a in packed.split(';;'):
            fields=[f.strip() for f in a.split('~')]
            if not 4<=len(fields)<=7:raise ValueError((ident,fields))
            state,action,label,rawj,rawref,rawspan,rawqual=(fields+['']*3)[:7]
            j={r.split('=')[0]:int(r.split('=')[-1]) if '=' in r else 3 for r in rawj.split(',') if r}
            ref=None
            if rawref:
                target,status=rawref.split('@')
                target,*subtarget=target.split('#')
                ref=dict(target=target,locator=next(iter(subtarget),None),status=status)
            def texts(field):return [s for s in field.split('+!+') if s]
            def offset(s):
                if q.count(s)!=1:raise ValueError((ident,'span em falta ou sobreposto',s,q.count(s)))
                b=q.index(s)
                return dict(text=s,start=utf16(q[:b]),end=utf16(q[:b+len(s)]))
            spans=[offset(s) for s in texts(rawspan)] if rawspan else [dict(text=q,start=0,end=utf16(q))]
            qu=[offset(s) for s in texts(rawqual)]
            aspects.append(dict(state=state,action=action,label=label,qrels=j,reference=ref,spans=spans,qualifiers=qu))
        data.append(dict(id=ident,group=group,theme=theme,query=q,aspects=aspects,utf16=utf16(q)))
    return data

def known_files(base,commands):
    tests=base/'tests'
    known={}
    for p in tests.rglob('*.tsv'):
        for line in p.read_text('utf-8').splitlines():
            if not line or line.startswith('#'):continue
            if p.name.startswith('intent25-'):
                if line.startswith(('split\t','kind\t')):continue
                q=line.split('\t')[-1]
            elif p.name=='wqf_search_expansion.tsv': continue
            elif p.parent.name=='search25':q=line.split('|')[3]
            else:
                cells=line.split('|')
                if len(cells)<3:continue
                q=cells[2]
            known[normalize(q)]=q
    for cmd in commands:
        for q in re.findall('[“"]([^”"\n]+)[”"]',cmd.read_text('utf-8')):
            if utf16(q)>=10:known[normalize(q)]=q
    return known

def main():
    b, f, pairs = (Path(x) for x in sys.argv[1:4])
    cmds=[Path(x) for x in sys.argv[4:]]
    known=known_files(b,cmds)
    q=parse(f)
    ids={row['id'] for row in q}
    assert len(ids)==len(q)
    own={}
    near=[]
    for row in q:
        nq=normalize(row['query'])
        assert nq not in own and nq not in known, ('duplicada',row['id'],own.get(nq),known.get(nq))
        own[nq]=row['id']
        ts=set(nq.split())
        for old,k in known.items():
            os=set(old.split())
            if min(len(os),len(ts))>=5 and (sim:=len(os&ts)/len(os|ts))>=.65:
                near.append((row['id'],round(sim,4),k))
    pairs_text=pairs.read_text('utf-8')
    used=set()
    for line in pairs_text.splitlines():
        if not line or line.startswith('#'):continue
        name,members,*rest=line.split('|')
        refs=members.split(',')
        assert all(x in ids and x not in used for x in refs),(name,refs)
        used.update(refs)

    idx=subprocess.check_output(['node','-e',"""const vm=require('node:vm'),fs=require('node:fs');const box=vm.createContext({});box.window=box;vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),box);console.log(JSON.stringify(box.SEARCH_INDEX.records.map(r=>[r.id,r.parent||r.id])));""",b/'data/search.js'])
    dictionary=dict(json.loads(idx)); ids_idx=set(dictionary)|set(dictionary.values())
    laws=json.loads((b/'data/laws.json').read_text('utf-8'))
    refs=c.Counter(); states=c.Counter(); sz=c.Counter(); empirical=[]
    for row in q:
        assert 3<=row['utf16']<=720
        sz[len(row['aspects'])]+=1
        if row['group']=='mista':assert len(row['aspects'])>1 and len(set(a['state'] for a in row['aspects']))>=2,row['id']
        if row['group']=='composta':assert len(row['aspects'])>=2 and all(x['state']=='supported' for x in row['aspects']),row['id']
        for a in row['aspects']:
            state=a['state']
            assert state in ['supported','outside','unsupported','unavailable','individual','ambiguous'],row['id']
            states[state]+=1
            assert a['label'] and a['action'] and all(x in ids_idx and y in (1,2,3) for x,y in a['qrels'].items()),(row['id'],a)
            assert state!='supported' or a['qrels'] or a['reference'],row['id']
            if a['reference']:
                x=a['reference']
                l,n=x['target'].split('/')
                legal=laws.get(l,{}).get(n,[])
                st=x['status'];refs[st]+=1
                assert st in ('E','I','H','N','F','V','S'),(row['id'],st)
                assert bool(legal)==(st not in ('N','F')),(row['id'],st,x)
                if st=='V':assert any('VETADO' in b['text'] for b in legal),row['id']
                if st=='H':assert any(b.get('historical') for b in legal),row['id']
                if st=='E':assert 'legislacao/'+x['target'] in dictionary,row['id']
                if st=='I':assert 'legislacao/'+x['target'] not in dictionary,row['id']
            if row['group'] not in ('referencia','decisao_individual') and a['state']=='supported' and a['qrels']:
                empirical.append(row['id'])
    expected=c.Counter(row['group'] for row in q)
    assert len(q)>=240 and all(expected[x]>=n for x,n in {'composta':30,'mista':30,'factual':30,'decisao_individual':30,'ambigua':20,'referencia':20}.items())
    rowHas=lambda r,ss:any(a['state'] in ss for a in r['aspects'])
    def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
    cfg={
       'arquivo':f.name,'sha256':sha(f),'familias':pairs.name,'familias_sha256':sha(pairs),
       'congelado_utc':dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
       'autoria':'sintética interna, separada da implementação; nenhum dado real ou validação humana',
       'base_relevancia_indice_sha256':sha(b/'data/search.js'),'consultas':len(q),
       'aspectos':sum(sz[k]*k for k in sz),'classes':dict(expected),'estados':dict(states),'dispositivos_por_status':dict(refs),
       'consultas_por_n_aspectos':dict(sorted(sz.items())),'comprimento_utf16_max':max(r['utf16'] for r in q),
       'consultas_com_qualificadores':sum(any(a['qualifiers'] for a in r['aspects']) for r in q),
       'aspectos_com_qualificadores':sum(bool(a['qualifiers']) for r in q for a in r['aspects']),
       'pares_minimos_consultas_marcadas':len(used),
       'denominadores':{
         'top5_substantancial':len(set(empirical)),
         'negativas_puras':sum(r['group'] in ('factual','negativa') for r in q),
         'negativas_puras_dos_tres_estados':dict(c.Counter(r['aspects'][0]['state'] for r in q if r['group'] in ('factual','negativa'))),
         'factual_qualquer_consulta':sum(rowHas(r,{'unavailable'}) for r in q),
         'individual_qualquer_consulta':sum(rowHas(r,{'individual'}) for r in q),
         'compostas':expected['composta'],'mistas':expected['mista'],
         'aspectos_compostas':sum(len(r['aspects']) for r in q if r['group']=='composta'),
         'aspectos_mistas':sum(len(r['aspects']) for r in q if r['group']=='mista'),
         'privacidade_legitima':expected['privacidade_legitima'],'ambiguidade':expected['ambigua'],
         'referencias':expected['referencia'],
         'referencias_existentes_ou_historicas':sum(r['group']=='referencia' and all(a['reference']['status'] in ('E','I','H') for a in r['aspects']) for r in q),
         'factual_pura':expected['factual']
       },
       'conhecidas_normalizadas_distintas':len(known),'duplicatas_normalizadas':0,
       'pares_jaccard_0_65_ou_superior':len(near)
    }
    print(json.dumps(cfg,indent=2,ensure_ascii=False))
    if near:
        for row in near:print(row,file=sys.stderr)

if __name__=='__main__':main()
