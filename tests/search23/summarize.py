"""Report fixed-set diagnostics and substantive relevance, in addition to WQF's original output."""
import json, statistics as st, sys, math
from pathlib import Path
from collections import Counter

def prop(x,n):
    if not n:return {'count': x,'n': n,'rate': None,'wilson_95': None}
    p=x/n; z=1.959963984540054; a=z*z/n
    m=(p+a/2)/(1+a); delta=z*((p*(1-p)/n+a/(4*n))**0.5)/(1+a)
    return {'count':x,'n':n,'rate':round(p,5),'wilson_95':[round(max(0,m-delta),5),round(min(1,m+delta),5)]}

def analyze(data):
    qs=data['queries']; classes=Counter(q['cls'] for q in qs)
    pos=[q for q in qs if q['cls'] in ('alvo','composto','exato')]
    neg=[q for q in qs if q['cls']=='negativo']
    compound=[q for q in qs if q['cls']=='composto']
    ambiguous=[q for q in qs if q['cls']=='ambíguo']
    exact=[q for q in qs if q['cls']=='exato']
    def grade(q,d):
        return q['judgments'].get(d,0)
    def hits(q,k,minimum=2):
        return [i for i,d in enumerate(q['ranking'][:k],1) if grade(q,d)>=minimum]
    def hitp(rows,k):
        return prop(sum(bool(hits(q,k)) for q in rows),len(rows))
    def dcg(grades):
        return sum((2**g-1)/math.log2(i+2) for i,g in enumerate(grades[:10]))
    def n(q):
        j=q['judgments']; ideal=dcg(sorted(j.values(),reverse=True))
        return dcg([grade(q,d) for d in q['ranking']])/ideal if ideal else 0
    def metric(fun,rows=pos):
        return round(st.mean(fun(q) for q in rows),5) if rows else None
    def all_aspects(q,docs):
        return all(set(docs).intersection(ids) for ids in q['aspects'].values())
    def mode(q):
        return (q.get('explain') or {}).get('mode')
    def explicit(q):
        d=q.get('classified') or {}
        return f"legislacao/{d.get('law','')}/{d.get('a','')}"
    def exact_at(q,k):
        return q['exact'] in q['retrieved'][:k]
    return dict(label=data['label'],method=data['method'],records=data['records'],index_bytes=data['index_bytes'],
        by_class=dict(classes),top1=hitp(pos,1),top5=hitp(pos,5),top10=hitp(pos,10),
        negative_empty=prop(sum(not q['ranking'] for q in neg),len(neg)),
        negative_no_assertive_explanation=prop(sum(q.get('explain') is not None and not any(q['explain'].get('ids',[])) for q in neg),len(neg)),
        compound_all_aspects_top5=prop(sum(all_aspects(q,q['ranking'][:5]) for q in compound),len(compound)),
        compound_all_aspects_explanation=prop(sum(all_aspects(q,(q.get('explain') or {}).get('ids',[])) for q in compound),len(compound)),
        compound_explicit_context=prop(sum(mode(q)=='choose' for q in compound),len(compound)),
        ambiguous_modes=dict(Counter(mode(q) or 'unavailable' for q in ambiguous)),
        exact_classifier_match=prop(sum(explicit(q)==q['exact'] for q in exact),len(exact)),
        exact_raw_top1=prop(sum(exact_at(q,1) for q in exact),len(exact)),
        exact_raw_top5=prop(sum(exact_at(q,5) for q in exact),len(exact)),
        mrr_at_10_min2=metric(lambda q:1/h[0] if (h:=hits(q,10)) else 0),
        precision_at_5_min2_partial=metric(lambda q:len(hits(q,5))/5),
        ndcg_at_10_partial=metric(n),
        judged_docs_at_10_partial=round(sum(grade(q,d)!=0 or d in q['judgments'] for q in pos for d in q['ranking'])/max(1,sum(len(q['ranking']) for q in pos)),5),
        top5_by_theme={g:hitp([q for q in pos if q['theme']==g],5) for g in sorted({q['theme'] for q in pos})},
        positive_misses=[q['id'] for q in pos if not hits(q,5)],negative_false_results=[q['id'] for q in neg if q['ranking']],
        exact_misses=[q['id'] for q in exact if not exact_at(q,1)],
        compound_incomplete=[q['id'] for q in compound if not all_aspects(q,q['ranking'][:5])],
        timing=data['timing'],fixture_sha256=data['fixture_sha256'],corpus_sha256=data['corpus_version'],engine_sha256=data['engine_sha256'])

if __name__=='__main__':
    files=[json.loads(Path(x).read_text(encoding='utf-8-sig')) for x in sys.argv[1:]]
    assert files and len({f['fixture_sha256'] for f in files})==1
    print(json.dumps([analyze(f) for f in files],ensure_ascii=False,indent=2))
