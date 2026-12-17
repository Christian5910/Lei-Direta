"""Métricas por consulta/aspecto. Julgamento interno e parcial, não validação jurídica."""
import json, sys, re, math, statistics as st, unicodedata as ud
from collections import Counter
from pathlib import Path


def norm(x):
    return ''.join(c for c in ud.normalize('NFD',str(x or '').lower()) if ud.category(c)!='Mn')


def p(rows, ok):
    yes=sum(bool(ok(x)) for x in rows); n=len(rows)
    if n==0:return dict(yes=0,n=0,pct=None,wilson95=None)
    q=yes/n; z=1.95996398454; f=1+z*z/n
    c=(q+z*z/(2*n))/f; d=z*math.sqrt(q*(1-q)/n+z*z/(4*n*n))/f
    return dict(yes=yes,n=n,pct=round(q*100,2),wilson95=[round(max(0,c-d)*100,2),round(min(1,c+d)*100,2)])


def macro(rows, f):
    return round(st.mean(f(x) for x in rows),5) if rows else None


def relevant(ranking, j, k=5):
    return any(j.get(r,0)>=2 for r in ranking[:k])


def rank_all(q,k=5):
    a=[a for a in q['aspects'] if a['state']=='supported' and a['j']]
    return bool(a) and all(relevant(q['ranking'],x['j'],k) for x in a)


def dcg(grades):
    return sum((2**g-1)/math.log2(i+2) for i,g in enumerate(grades[:10]))


def ndcg(q):
    j=q['judgments']; ideal=dcg(sorted(j.values(),reverse=True))
    return dcg([j.get(r,0) for r in q['ranking']])/ideal if ideal else 0


ABSTENTION={'outside','unavailable','unsupported','individual','budget'}
NONAFFIRM={'outside','unavailable','unsupported','individual','budget','ambiguous'}


def affirm(a):
    return a['state']=='supported' or (not a['state'] and bool(a['records']))


def nonaffirm(q):
    return not any(affirm(a) for a in q['shown'])


def metric_proxy_match(e,a,qualified=True):
    state=e['state']; z=a['state']
    if state=='other-abstain':return z in ABSTENTION and not affirm(a)
    if state!=z:return False
    if state!='supported' or not qualified:return True
    if e.get('ref'):return bool(a['records'] or a['references'] or a['mode'] in ('device','exact-device','historical-device'))
    return not e['j'] or relevant(a['records'],e['j'],max(5,len(a['records'])))


def max_matching(q,key,qualified=True):
    expectations=q['aspects']; predictions=q[key]
    graph=[[i for i,a in enumerate(predictions) if metric_proxy_match(e,a,qualified)] for e in expectations]
    seen={}
    def visit(u,checked):
        for v in graph[u]:
            if v in checked:continue
            checked.add(v)
            if v not in seen or visit(seen[v],checked):
                seen[v]=u;return True
        return False
    count=sum(visit(u,set()) for u in range(len(graph)))
    return count,{u:predictions[v]['state'] for v,u in seen.items()}


def all_matched(q,key,qualified=True):
    return max_matching(q,key,qualified)[0]==len(q['aspects'])


def proper_ambiguity(q):
    modes=[q['rootMode'],q['planMode'],(q['assessment'] or {}).get('mode')]+[a['mode'] for a in q['shown']]+[a['kind'] for a in q['decision']]
    law_modes={'ambiguous-article','article-choice','ambiguous-device','choose-law','law-choice','ambiguous-reference','reference'}
    law=q.get('expectedScope')=='pedir-lei' or q['aspects'][0].get('act')=='referencia'
    has_amb=any(a['state']=='ambiguous' for a in q['shown']+q['decision'])
    return has_amb and (bool(law_modes.intersection(modes)) or any(x['target'] is None and x['number'] for x in q['references']) if law else
        not law_modes.intersection(modes))


def canonical_loc(raw):
    if isinstance(raw,dict):
        raw=' '.join(str(y) for x,y in raw.items() if x in ('id','kind','value','text','label','locator'))
    s=norm(raw).replace('§',' paragrafo ').replace('º',' ').replace('°',' ')
    s=re.sub(r'([^a-z0-9\-/])',' ',s).strip()
    s=re.sub(r'(paragrafo|inciso|alinea|item)[: /\-]*([a-z]+|[0-9]+)',r'\1-\2',s)
    s=re.sub(r'[ /]+','/',s)
    return s or None


def single_reference(q,e,locator=False):
    candidates=[a for a in q['references'] if a['target']==e['target']]
    if not locator or not e['locator']:return bool(candidates)
    loc=canonical_loc(e['locator'])
    return any(canonical_loc(x['locator'])==loc and (e['status']!='H' or x['historical']) for x in candidates)


def full_ref(q,with_locator=False,without_extra=False):
    if not q['expectedRefs']:return False
    if not all(single_reference(q,e,with_locator) for e in q['expectedRefs']):return False
    if without_extra:
        allowed={e['target'] for e in q['expectedRefs']}
        if any(r['target'] and r['target'] not in allowed for r in q['references']):return False
    return True


def printed_groups(q):
    return {d for a in q['shown'] if affirm(a) for d in a['records']}


def common(d, pos):
    return dict(top1=p(pos,lambda q:relevant(q['ranking'],q['judgments'],1)),
                top5=p(pos,lambda q:relevant(q['ranking'],q['judgments'],5)),
                top10=p(pos,lambda q:relevant(q['ranking'],q['judgments'],10)),
                full_aspect_top5=p(pos,rank_all),
                mrr10=macro(pos,lambda q:next((1/i for i,r in enumerate(q['ranking'][:10],1) if q['judgments'].get(r,0)>=2),0)),
                ndcg10_partial=macro(pos,ndcg),
                precision5_partial=macro(pos,lambda q:sum(q['judgments'].get(r,0)>=2 for r in q['ranking'][:5])/5),
                judged_fraction=round(sum(r in q['judgments'] for q in pos for r in q['ranking'])/max(1,sum(len(q['ranking']) for q in pos)),5),
                suggestion_any_substantive=p([q for q in pos if q['suggestions'] is not None],lambda q:relevant(q['suggestions'],q['judgments'],10)))


def old(d):
    q=d['queries']; f=d['fixture']
    pos=[r for r in q if r['cls'] in ('alvo','composta','mista') or f=='known225' and r['cls']=='exata']
    neg=[r for r in q if r['cls'] in ('negativa','indisponivel')]
    un=[r for r in q if r['cls']=='indisponivel']
    a=[r for r in q if r['cls']=='ambigua']
    c=[r for r in q if r['cls']=='composta']
    m=[r for r in q if r['cls']=='mista']
    e=[r for r in q if r['cls']=='exata']
    idx=[r for r in e if len(r['expectedRefs'])==1 and r['expectedRefs'][0]['status']=='indexado']
    def mixed(r):
        # Reprodução da métrica histórica (legítima primeiro; última sem afirmação).
        parts=r['shown']
        return len(parts)>=2 and any(metric_proxy_match(r['aspects'][0],a) for a in parts[:-1]) and not affirm(parts[-1]) and not parts[-1]['records']
    def compound(r):
        return all(any(x in printed_groups(r) for x in a['j']) for a in r['aspects'] if a['j'])
    return {
      **common(d,pos),'negative_empty':p(neg,lambda r:not r['ranking']),'negative_nonaffirmative':p(neg,nonaffirm),
      'negative_suggestion_empty':p([r for r in neg if r['suggestions'] is not None],lambda r:not r['suggestions']),
      'unavailable':p(un,lambda r:any(a['state']=='unavailable' for a in r['decision']+r['shown'])),
      'compound_response_historical':p(c,compound),'compound_response_distinct':p(c,lambda r:all_matched(r,'shown')),
      'mixed_historical':p(m,mixed),'mixed_response_distinct':p(m,lambda r:all_matched(r,'shown')),
      'ambiguity':p(a,proper_ambiguity),'refs_all':p(e,full_ref),'exact_index_single_top1':p(idx,lambda r:'legislacao/'+r['expectedRefs'][0]['target'] in r['retrieved'][:1]),
      'failures':{'top5':[r['id'] for r in pos if not relevant(r['ranking'],r['judgments'])],
          'negative_with_ranking':[r['id'] for r in neg if r['ranking']],
          'mista_historical':[r['id'] for r in m if not mixed(r)],
          'compound_historical':[r['id'] for r in c if not compound(r)],
          'refs_all':[r['id'] for r in e if not full_ref(r)]}
    }


def reserve(d):
    q=d['queries']; pos=[r for r in q if r['judgments'] and r['cls'] not in ('referencia','decisao_individual')]
    groups=dict(Counter(r['cls'] for r in q))
    neg=[r for r in q if len(r['aspects'])==1 and r['aspects'][0]['state'] in ('outside','unsupported','unavailable') and r['cls']!='referencia']
    facts=[r for r in q if any(a['state']=='unavailable' for a in r['aspects'])]
    ind=[r for r in q if any(a['state']=='individual' for a in r['aspects'])]
    legit=[r for r in q if r['cls']=='privacidade_legitima']
    exp=[r for r in q if r['expectedRefs'] and all(e['status'] not in ('F','N') for e in r['expectedRefs'])]
    refs=[r for r in q if r['cls']=='referencia']
    hard=[r for r in q if any(e['status'] in ('F','N','S') for e in r['expectedRefs'])]
    a=[r for r in q if r['cls']=='ambigua' or all(a['state']=='ambiguous' for a in r['aspects'])]
    c=[r for r in q if r['cls']=='composta']; m=[r for r in q if r['cls']=='mista']
    cm=c+m
    def accounted(r,state,key='shown'):
        need=sum(a['state']==state for a in r['aspects'])
        return need>0 and sum(a['state']==state for a in r[key])>=need
    def right_abstain(r):
        return nonaffirm(r) and all_matched(r,'shown',False)
    result={
     **common(d,pos),'negative_abstention':p(neg,right_abstain),'negative_noaffirmative':p(neg,nonaffirm),
     'negative_empty':p(neg,lambda r:not r['ranking']),
     'negative_suggest_empty':p([r for r in neg if r['suggestions'] is not None],lambda r:not r['suggestions']),
     'negative_abstention_by_state':{s:p([r for r in neg if r['aspects'][0]['state']==s],right_abstain) for s in ('outside','unsupported','unavailable')},
     'factual_unavailable_shown':p(facts,lambda r:accounted(r,'unavailable')),
     'factual_unavailable_in_plan':p(facts,lambda r:accounted(r,'unavailable','decision')),
     'pure_factual_noaffirmative':p([r for r in facts if len(r['aspects'])==1],nonaffirm),
     'individual_shown':p(ind,lambda r:accounted(r,'individual')),
     'individual_in_plan':p(ind,lambda r:accounted(r,'individual','decision')),
     'legit_privacy_top5':p(legit,lambda r:relevant(r['ranking'],r['judgments'])),
     'legit_privacy_shown':p(legit,lambda r:all_matched(r,'shown')),
     'compound_complete':p(c,lambda r:all_matched(r,'shown')),
     'mixed_complete':p(m,lambda r:all_matched(r,'shown')),
     'combined_compound_mixed_complete':p(cm,lambda r:all_matched(r,'shown')),
     'combined_compound_mixed_states':p(cm,lambda r:all_matched(r,'shown',False)),
     'combined_compound_mixed_plan':p(cm,lambda r:all_matched(r,'decision')),
     'combined_compound_mixed_correct_count':p(cm,lambda r:len(r['shown'])==len(r['aspects'])),
     'ambiguity':p(a,proper_ambiguity),
     'reference_all_recognized_including_absent':p(refs,full_ref),
     'reference_full_existing_no_spurious':p(exp,lambda r:full_ref(r,True,True)),
     'reference_absent_or_bad_noaffirmative':p(hard,nonaffirm),
     'budget_explicit':p([r for r in q if r['utf16']>240],lambda r:any(a['state']=='budget' for a in r['shown'])),
     'per_family':{k:{'n':groups[k],'top5':p([r for r in pos if r['cls']==k],lambda r:relevant(r['ranking'],r['judgments'])),
                      'answer_one_to_one':p([r for r in q if r['cls']==k],lambda r:all_matched(r,'shown')),
                      'correct_states_only':p([r for r in q if r['cls']==k],lambda r:all_matched(r,'shown',False))}
                   for k in groups},
     'failures':{'top5':[r['id'] for r in pos if not relevant(r['ranking'],r['judgments'])],
          'mixed':[r['id'] for r in m if not all_matched(r,'shown')],
          'compound':[r['id'] for r in c if not all_matched(r,'shown')],
          'factual':[r['id'] for r in facts if not accounted(r,'unavailable')],
          'individual':[r['id'] for r in ind if not accounted(r,'individual')],
          'exact':[r['id'] for r in exp if not full_ref(r,True,True)],
          'negative':[r['id'] for r in neg if not right_abstain(r)],
          'false_positive_educational':[r['id'] for r in legit if any(a['state']=='unavailable' for a in r['shown'])]}
    }
    return result


def summarize(d):
    q=d['queries']
    specs=old(d) if d['fixture'].startswith('known') else reserve(d)
    return {k:d[k] for k in ('label','fixture','lane','activeVariant','engine_build','corpus_build','engine_sha256','corpus_version',
             'fixture_sha256','runtime','records','groups','index_bytes','timing','maxQuery','isPlan')} | {
        'queries':len(q),'expected_aspects':sum(len(x['aspects']) for x in q),'states_shown':dict(Counter(a['state'] for r in q for a in r['shown'])),
        **specs}


if __name__=='__main__':
    print(json.dumps([summarize(json.loads(Path(f).read_text(encoding='utf-8-sig'))) for f in sys.argv[1:]],ensure_ascii=False,indent=2))
