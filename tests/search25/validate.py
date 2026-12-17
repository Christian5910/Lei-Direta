import csv, json, sys, re, unicodedata, hashlib, collections, pathlib, subprocess
b=pathlib.Path(sys.argv[1]); reserve=pathlib.Path(sys.argv[2]); cmd=pathlib.Path(sys.argv[3]);
def n(s):
    return " ".join(re.findall('[a-z0-9]+', unicodedata.normalize('NFKD',s.casefold()).encode('ascii','ignore').decode()))
known={}
for p in (b/'tests').rglob('*.tsv'):
    if p.name=='wqf_search_expansion.tsv': continue
    for line in p.read_text('utf-8').splitlines():
        if line and not line.startswith('#'):
            cells=line.split('|')
            if len(cells)>2: known[n(cells[2])]=cells[2]
for q in re.findall(r'^- “([^”]+)” →', cmd.read_text('utf-8'), re.M):
    known[n(q)] = q
idx=subprocess.check_output(['node','-e', """const vm=require('vm'),fs=require('fs');let sand=vm.createContext({});sand.window=sand;vm.runInContext(fs.readFileSync(process.argv[1], 'utf8'),sand);console.log(JSON.stringify(sand.SEARCH_INDEX.records.flatMap(x=>[x.id,x.parent||x.id])));""",b/'data/search.js'])
universe=set(json.loads(idx))
legal=json.loads((b/'data/laws.json').read_text('utf-8'))
family=collections.Counter(); state=collections.Counter(); triples=collections.Counter(); ids=set(); observed=set(); asciiq=set(); bad=[]; longest=0
for line in reserve.read_text('utf-8').splitlines():
    if not line or line.startswith('#'): continue
    cols=line.split('|')
    assert len(cols)==5,line
    key,cls,theme,q,notes=cols
    assert key not in ids,key
    ids.add(key)
    assert q.strip() and n(q) not in observed and n(q) not in known,(key,known.get(n(q),q))
    observed.add(n(q)); longest=max(longest,len(q.encode('utf-16-le'))//2)
    family[cls]+=1
    parts=notes.split(';;')
    triples[len(parts)]+=1
    for a in parts:
        cells=a.split('~')
        assert len(cells) in (4,5),(key,cells)
        s, act, label, grades, *ref=cells
        assert s in ('supported','ambiguous','unavailable','individual','outside','unsupported','budget'),(key,s)
        assert label,(key,act)
        state[s]+=1
        if ref:
            refkey,flag=ref[0].split('@')
            law, art=refkey.split('/',1); art, *loc=art.split('#')
            exists=art in legal.get(law,{})
            assert exists==(flag not in ('N','F')),(key,flag,art,law)
            if flag=='E': assert f'legislacao/{law}/{art}' in universe,(key,law,art)
            if flag=='I': assert f'legislacao/{law}/{art}' not in universe,(key,law,art)
        for gg in grades.split(','):
            if gg:
                g,*eta=gg.split('=')
                assert g in universe and (not eta or eta[0] in ('1','2','3')),(key,g,eta)
    a=set(n(q).split())
    for normalized,kq in known.items():
        tokens=set(normalized.split())
        if len(a)>=5 and len(tokens)>=5 and len(a&tokens)/len(a|tokens)>=.65: bad.append((key,q,kq))
print('Fixture:',len(ids),'known unique:',len(known),'families:',dict(family),'states:',dict(state),'aspect counts:',dict(triples),'max UTF16:',longest)
print('Near dup threshold .65 token Jaccard candidates:',len(bad))
for row in bad: print(row)
print(hashlib.sha256(reserve.read_bytes()).hexdigest())
