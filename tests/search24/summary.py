"""Auditoria de ranking, escopo, facetas e citações; medidas de busca, não revisão jurídica."""
from pathlib import Path
import json, sys, math, statistics as st
from collections import Counter
import unicodedata


def norm(s):
    return ''.join(x for x in unicodedata.normalize('NFD', str(s or '').lower()) if unicodedata.category(x)!='Mn')


def prop(data, ok):
    yes=sum(bool(ok(q)) for q in data)
    n=len(data)
    if not n: return dict(yes=0,n=0,percent=None,wilson95=None)
    p=yes/n; z=1.95996398454; f=1+z*z/n
    c=(p+z*z/(2*n))/f; d=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/f
    return dict(yes=yes,n=n,percent=round(100*p,2),wilson95=[round(100*max(0,c-d),2),round(100*min(1,c+d),2)])


def intersect(documents, acceptable):
    return bool(set(documents).intersection(acceptable))


def records(answer):
    return (answer or {}).get('records') or []


def aspect_records(answer):
    return [d for a in (answer or {}).get('aspects') or [] for d in records(a)]


def positives(q):
    return records(q['explanation'])+aspect_records(q['explanation'])


def has_assertive(q):
    answer=q['explanation']
    if answer is None:return False
    return bool(positives(q) or norm(answer.get('mode')) in ('answer','resposta','responder','apoio','supported'))


def has_explanation(q):
    return q['explanation'] is not None


def asked_for_law(q):
    ans=q['explanation'] or {}
    return norm(ans.get('mode')) in ('ambiguous-article','choose-law','pedir-lei','article-choice','citacoes-ambiguas','pedir-lei-exata','article-ambiguity')


def asked_for_theme(q):
    ans=q['explanation'] or {}
    return norm(ans.get('mode')) in ('choose','choose-topic','context','clarify','pedir-tema','ambiguous','ambigua','ambiguidade','duvida')


def is_unavailable(q):
    a=q['explanation'] or {}
    s=q.get('scope') or {}
    names=((s.get('mode'),s.get('reason')) if isinstance(s,dict) else (s,))
    return any('unavailable' in norm(x) or 'indispon' in norm(x) for x in [a.get('mode'),a.get('reason'),*names])


def faceted(q):
    return len((q['explanation'] or {}).get('aspects') or [])>1


def mixed_adequate(q):
    """Every fixture has supported topic first and unsupported request last."""
    answer=q['explanation'] or {}
    parts=answer.get('aspects') or []
    if len(parts)<2 or not q['aspects'] or not q['aspects'][0]:return False
    # Only accept if a suitable response came from the first aspect(s), NEVER the final clause.
    return (any(intersect(records(part),q['aspects'][0]) for part in parts[:-1]) and not records(parts[-1])
            and norm(parts[-1].get('mode')) not in ('answer','resposta','responder','supported'))


def evaluate(d):
    qs=d['queries']
    pos=[q for q in qs if q['cls'] in ('alvo','composta','mista') or d['fixture']=='known' and q['cls']=='exata']
    neg=[q for q in qs if q['cls'] in ('negativa','indisponivel')]
    nega=[q for q in qs if q['cls']=='negativa']
    unavailable=[q for q in qs if q['cls']=='indisponivel']
    compounds=[q for q in qs if q['cls']=='composta']
    mixed=[q for q in qs if q['cls']=='mista']
    amb=[q for q in qs if q['cls']=='ambigua']
    ex=[q for q in qs if q['cls']=='exata']
    ex_idx=[q for q in ex if q['expectedRefs'] and all(x['state']=='indexado' for x in q['expectedRefs'])]
    ex_single=[q for q in ex_idx if len(q['expectedRefs'])==1]
    exact_missing=[q for q in nega if any(x['state']=='ausente' for x in q['expectedRefs'])]
    suffix=[q for q in ex if any('-' in x['target'] for x in q['expectedRefs'])]
    multis=[q for q in ex if len(q['expectedRefs'])>1]
    def has_support(q,k):return any(q['judgments'].get(r,0)>=2 for r in q['ranking'][:k])
    def both(q,docs):return bool(q['aspects']) and all(intersect(docs,g) for g in q['aspects'] if g)
    def refs_found(q):return all(r['target'] in [x['ref'] for x in q['references']] for r in q['expectedRefs'])
    def lit(q,k):return all('legislacao/'+r['target'] in q['retrieved'][:k] for r in q['expectedRefs'])
    def dcg(values):return sum((2**v-1)/math.log2(i+2) for i,v in enumerate(values[:10]))
    def ndcg(q):
        j=q['judgments']; ideal=dcg(sorted(j.values(),reverse=True))
        return dcg([j.get(x,0) for x in q['ranking']])/ideal if ideal else 0
    def first_rr(q):return next((1/i for i,x in enumerate(q['ranking'][:10],1) if q['judgments'].get(x,0)>=2),0)
    precision=lambda q:sum(q['judgments'].get(x,0)>=2 for x in q['ranking'][:5])/5
    all_retrieved=[(q,d) for q in pos for d in q['ranking']]
    answer_negs=[q for q in neg if has_explanation(q)]
    correct_ambiguity=lambda q:asked_for_law(q) if q['expectedScope']=='pedir-lei' else asked_for_theme(q)
    return dict(
        label=d['label'], method=d['method'], fixture=d['fixture'], runtime=d['runtime'],
        engine_build=d['engine_version'], corpus_build=d['corpus_build'], engine_sha256=d['engine_sha256'],
        corpus_version=d['corpus_version'], index_bytes=d['index_bytes'], records=d['records'], timing=d['timing'],
        classes=dict(Counter(q['cls'] for q in qs)),
        top1=prop(pos,lambda q:has_support(q,1)),top5=prop(pos,lambda q:has_support(q,5)),top10=prop(pos,lambda q:has_support(q,10)),
        mrr10_substantive=round(st.mean(map(first_rr,pos)),5),
        ndcg10_partial=round(st.mean(map(ndcg,pos)),5),
        precision5_substantive_partial=round(st.mean(map(precision,pos)),5),
        judged_fraction=round(sum(r in q['judgments'] for q,r in all_retrieved)/max(len(all_retrieved),1),5),
        all_negatives_empty=prop(neg,lambda q:not q['ranking']),
        negatives_empty_by_type={k:prop([q for q in neg if q["theme"]==k],lambda q:not q['ranking']) for k in sorted({q['theme'] for q in neg})},
        negatives_no_affirmative=prop(answer_negs,lambda q:not has_assertive(q)),
        negatives_no_affirmative_unavailable=prop([q for q in unavailable if has_explanation(q)],lambda q:not has_assertive(q)),
        requested_lookup_explicit_unavailable=prop(unavailable,is_unavailable),
        negatives_autocomplete_empty=prop([q for q in neg if q['suggestions'] is not None],lambda q:not q['suggestions']),
        missing_reader_ref_no_assertion=prop(exact_missing,lambda q:not q['ranking'] and has_explanation(q) and not has_assertive(q)),
        compounds_all_top5=prop(compounds,lambda q:both(q,q['ranking'][:5])),
        compounds_all_explanation=prop(compounds,lambda q:both(q,positives(q))),
        compounds_split=prop(compounds,faceted),
        mixed_positive_top5=prop(mixed,lambda q:has_support(q,5)),
        mixed_full_solution=prop(mixed,mixed_adequate),
        proper_ambiguity_mode=prop(amb,correct_ambiguity),
        amb_modes=dict(Counter((q['explanation'] or {}).get('mode') or 'não observado' for q in amb)),
        exact_parser_all_targets=prop(ex,refs_found),
        exact_parser_suffix=prop(suffix,refs_found),
        exact_parser_multiref=prop(multis,refs_found),
        literal_indexed_top1_single=prop(ex_single,lambda q:lit(q,1)),
        literal_indexed_top5=prop(ex_idx,lambda q:lit(q,5)),
        errors=dict(
            topical_false_negatives=[q['id'] for q in pos if not has_support(q,5)],
            negatives_nonempty=[q['id'] for q in neg if q['ranking']],
            negatives_with_affirmation=[q['id'] for q in answer_negs if has_assertive(q)],
            incomplete_compounds=[q['id'] for q in compounds if not both(q,positives(q))],
            unsatisfactory_mixed=[q['id'] for q in mixed if not mixed_adequate(q)],
            unsatisfactory_ambiguity=[q['id'] for q in amb if not correct_ambiguity(q)],
            exact_parser_missing=[q['id'] for q in ex if not refs_found(q)]))

if __name__=='__main__':
    print(json.dumps([evaluate(json.loads(Path(f).read_text(encoding='utf-8-sig'))) for f in sys.argv[1:]],ensure_ascii=False,indent=2))
