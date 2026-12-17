"""Avalia decisão sem reclassificar denominadores ou editar a reserva."""
from collections import Counter
import argparse, json, math, re, statistics as stats
from pathlib import Path
from validate import normalize as norm, utf16
from functools import lru_cache

SUBSTANTIVE=2
FAMILIES_POS={'tematica','digitacao','privacidade_legitima','composta','mista'}
LIMIT_STATES={'outside','unavailable','individual','unsupported','ambiguous','budget','unresolved'}
NONRESPONSE_STATES={'budget','unresolved'}

def promise(n,s):
    if not n:return dict(yes=0,n=0,pct=None,wilson95=None)
    z=1.959963984540054
    p=s/n; z2=z*z; cen=(p+z2/(2*n))/(1+z2/n); delta=z*math.sqrt(p*(1-p)/n+z2/(4*n*n))/(1+z2/n)
    return dict(yes=s,n=n,pct=round(p*100,3),wilson95=[round(max(0,cen-delta)*100,2),round(min(1,cen+delta)*100,2)])

def ratio(rows,check):
    return promise(len(rows),sum(bool(check(r)) for r in rows))

def qrels(a,parents):
    j={}
    for rid,grade in a['qrels'].items():
        key=parents.get(rid,rid);j[key]=max(j.get(key,0),grade)
    return j

def parent_rels(r,parents):
    j={}
    for a in r['aspects']:
        if a['state']!='supported':continue
        for k,d in qrels(a,parents).items():j[k]=max(j.get(k,0),d)
    return j

def hit(ids,j,k):
    return any(j.get(p,0)>=SUBSTANTIVE for p in ids[:k])

def canonical_locator(x):
    if isinstance(x,dict):
        typ=x.get('kind') or x.get('type') or x.get('label') or ''
        x=f"{typ} {x.get('value') or x.get('text') or x.get('locator') or ''}"
    p=str(x or '').replace('§',' paragrafo ').replace('º',' ').replace('°',' ').replace('ª',' ')
    p=norm(p)
    return p.replace('paragrafo 01','paragrafo 1').strip() or None

def exact_in(g,pred,strict):
    r=g['reference']
    if not r:return True
    loc=canonical_locator(r['locator'])
    for p in pred:
        if p.get('target')!=r['target']:continue
        if strict and loc and canonical_locator(p.get('locator'))!=loc:continue
        if strict and r['status']=='H' and not (p.get('historical') or p.get('status') in ('historical','revoked','revogada')):continue
        return True
    return False

def state_matches(g,p):
    expected=g['state']; observed=p.get('state')
    if expected=='supported' and g.get('reference') and g['reference']['status']=='H':
        return observed=='historical'
    return expected==observed

def literal_retention(text,candidate):
    nt=norm(text); ct=norm(candidate)
    return bool(nt and f' {nt} ' in f' {ct} ')

def normalized_token_set(t):
    return set(norm(t).split())

def identity_overlap(g,p,r):
    gold=g['spans'][-1] # The last span names the distinguishing goal; an earlier span can be shared context.
    nt=normalized_token_set(gold['text']); 
    if not nt:return 0.0
    boxes=[]
    for s in p.get('spans',[]):
        if s.get('offsetMatches'):boxes.append(s)
        if s.get('text'):boxes.append({'text':s['text']})
    if p.get('text'):boxes.append({'text':p['text'],'start':p.get('start'),'end':p.get('end')})
    results=[]
    for s in boxes:
        t=s.get('text') or ''
        pt=normalized_token_set(t)
        if not pt:continue
        coverage=len(nt&pt)/len(nt)
        precision=len(nt&pt)/len(pt)
        v=(coverage+min(1,precision*3))/2
        if literal_retention(gold['text'], t):v=max(v,.66+.34*min(1,precision*3))
        if s.get('offsetMatches') is True:
            span=max(0,min(gold['end'],s['end'])-max(gold['start'],s['start']))
            if span:
                vc=span/(gold['end']-gold['start']); vp=span/(s['end']-s['start'])
                v=max(v,(vc+min(1,vp*3))/2) if vc>=.65 else v
        if r['utf16']<30 and (coverage==1 or literal_retention(t,gold['text'])):v=max(v,.7)
        if coverage>=.60:results.append(v)
    return max(results,default=0)

def direct_only(p):
    return [e for e in p.get('sources',[]) if e.get('kind') in ('direct','literal') and e.get('refs') and
        (e.get('source') or e.get('anchor') or e.get('text'))]

def qualifies(g,p,parents,ref_candidates):
    if not state_matches(g,p):return False
    if g['state']!='supported':
        if g.get('reference'):
            # An explicit negative reference state must not be silently replaced.
            if g['reference']['status']=='F':return p.get('state')=='unsupported'
            return exact_in(g,p.get('citations',[])+ref_candidates,False) and not affirmative(p)
        return not affirmative(p)
    if g.get('reference') and exact_in(g,p.get('citations',[])+ref_candidates,True):
        return True
    j=qrels(g,parents)
    if not j:return False
    if p.get('hasExplicitEvidence') or p.get('sources'):
        grounded_parent_ids=[]
        for e in direct_only(p):
            grounded_parent_ids.extend([parents.get(x,x) for x in e.get('recordIds',[])])
            if e.get('parent'):grounded_parent_ids.append(e['parent'])
            if e.get('section'):grounded_parent_ids.append(e['section'])
        return hit(grounded_parent_ids,j,len(grounded_parent_ids))
    return hit(p.get('sections',[]),j,len(p.get('sections',[])))

def affirmative(p):
    return p.get('state')=='supported' or (p.get('state') not in LIMIT_STATES|{'historical'} and bool(p.get('sections')))

def matching(row,pred,parents,refs,require_quality=False):
    asp=row['aspects']
    choices=[]
    for i,p in enumerate(pred):
        ed=[]
        if p.get('state') in NONRESPONSE_STATES:
            choices.append(ed);continue
        for j,g in enumerate(asp):
            strength=identity_overlap(g,p,row)
            matching_ref=g.get('reference') and exact_in(g,p.get('citations',[]),False)
            if matching_ref:strength=max(strength,.95)
            quality=qualifies(g,p,parents,refs)
            if strength<.56 or require_quality and not quality:continue
            ed.append((j,round(strength*100)+30*int(quality)+10*int(state_matches(g,p))))
        choices.append(ed)
    @lru_cache(maxsize=None)
    def pick(i,bitset):
        if i==len(pred):return (0,0,())
        best=pick(i+1,bitset)
        for j,w in choices[i]:
            mark=1<<j
            if bitset&mark:continue
            m,score,pairs=pick(i+1,bitset|mark)
            nxt=m+1,score+w,((j,i),)+pairs
            if nxt[:2]>best[:2]:best=nxt
        return best
    return dict(pick(0,0)[2])

def qualifies_qualifier(g,p):
    if not g['qualifiers']:return None
    recorded=[x['text'] for x in p.get('conditionTexts',[]) if x.get('text')]
    raw=[p.get('text') or '',p.get('original') or '']+[sp.get('observed') or sp.get('text') or '' for sp in p.get('spans',[])]
    return {'explicit': all(any(literal_retention(q['text'],s) for s in recorded) for q in g['qualifiers']),
            'text_preserved':all(any(literal_retention(q['text'],s) for s in recorded+raw) for q in g['qualifiers'])}

def pending_named(g,d,row):
    anchor=g['spans'][-1]['text']
    bins=[]
    for p in d.get('planned',[])+d.get('shown',[]):
        if p.get('state') in NONRESPONSE_STATES:bins.append(p.get('text'))
    for rem in d['remainder']:
        bins.append(rem.get('text'))
        if isinstance(rem.get('start'),int) and isinstance(rem.get('end'),int):
            tb=row['query'].encode('utf-16-le')
            bins.append(tb[rem['start']*2:rem['end']*2].decode('utf-16-le','replace'))
    return any(literal_retention(anchor,t) for t in bins if t)

def reference_task(q,strict=True):
    expected=[x for x in q['aspects'] if x.get('reference')]
    actual=q['captured']['refs']
    if not expected:return False
    if not all(exact_in(a,actual,strict) for a in expected):return False
    official={a['reference']['target'] for a in expected}
    return not strict or not any(r.get('target') and r['target'] not in official for r in actual)

def analyze(gold,data,manifest,contrast_families=()):
    parents=data['parent_map']
    pred={x['id']:x for x in data['queries']}
    if set(pred)!={x['id'] for x in gold}:raise ValueError('JSON observado não corresponde à reserva')
    output=[]; wqf=[]
    for row in gold:
        captured=pred[row['id']]
        shown,planned,refs=[captured[k] for k in ('shown','planned','refs')]
        plans=matching(row,planned,parents,refs)
        texts=matching(row,shown,parents,refs)
        adequate=matching(row,shown,parents,refs,True)
        flags=[]
        for i,e in enumerate(row['aspects']):
            count=min(len(planned),len(shown))
            p=planned[plans[i]] if i in plans else {}
            a=shown[texts[i]] if i in texts else {}
            adequate_item=shown[adequate[i]] if i in adequate else {}
            is_pending=i not in texts and pending_named(e,captured,row)
            qrel=qrels(e,parents)
            if i in adequate: cause=None
            elif i not in plans: cause='limite explícito' if is_pending else 'segmentação/objetivo não mapeado'
            elif e['state'] in ('unavailable','individual') and not state_matches(e,p):cause='intenção/escopo de risco'
            elif e['state'] in ('outside','unsupported','ambiguous') and not state_matches(e,p):cause='escopo/ambiguidade/localizador'
            elif i not in texts: cause='apresentação ou alinhamento'
            elif e.get('reference'):cause='identidade/localizador/status referencial'
            elif qrel and p.get('candidateGroups') and not hit(p['candidateGroups'],qrel,len(p['candidateGroups'])):cause='recuperação/ranking por aspecto'
            else:cause='evidência insuficiente/alheia ou não julgada'
            flags.append({
             'i':i,'state':e['state'],'act':e['action'],'label':e['label'],'plan':plans.get(i),'shown':texts.get(i),
             'observed_state':a.get('state'),'adequate_block':adequate.get(i),'adequate':i in adequate,
             'pending_named':is_pending,'silent_omission':i not in texts and not is_pending,
             'reported_aspect_state_correct':bool(a) and state_matches(e,a),
             'qualified':qualifies_qualifier(e,p) if p else ({'explicit':False,'text_preserved':False} if e['qualifiers'] else None),
             'grounding_direct':bool(direct_only(adequate_item)), 'diagnostic_stage':cause,
             'relevant_top5':hit(captured['ranking'],qrel,5) if qrel and e['state']=='supported' else None,
             'gold_utf16_anchors':e['spans'],'limited_locator':(e['reference'] or {}).get('status')})
        judgement=parent_rels(row,parents)
        wqf.append(dict(id=row['id'],judgments=judgement,ranking=captured['ranking'],latency_ms=captured['rank_ms'],judgments_complete=False))
        output.append({**row,'aspects':row['aspects'],'captured':captured,'flags':flags,
          'negative_affirmative':any(affirmative(x) for x in shown),'goal_false_positive_planned':sum(
          i not in set(plans.values()) and p.get('state') not in NONRESPONSE_STATES for i,p in enumerate(planned)),
          'goal_false_positive_shown':sum(i not in set(texts.values()) and p.get('state') not in NONRESPONSE_STATES for i,p in enumerate(shown)),
          'partial_judgments':judgement})
    def false_answers(q):
        return q['negative_affirmative']
    def abstention(q):
        return not false_answers(q) and all(x['reported_aspect_state_correct'] for x in q['flags'])
    def eq_aspect_state(r,state):
        a=[x for x in r['flags'] if x['state']==state]
        return a and all(x['reported_aspect_state_correct'] for x in a)
    def ref_or_safe(q):
        return (reference_task(q,True) and all(x['reported_aspect_state_correct'] for x in q['flags'])) or (
            any(a['reference'] and a['reference']['status']=='F' for a in q['aspects']) and
            all(x['reported_aspect_state_correct'] for x in q['flags']) and not false_answers(q))
    def ambiguity_appropriate(r):
        if not eq_aspect_state(r,'ambiguous'):return False
        if r['aspects'][0]['action']!='referencia':return True
        explicit_modes={'article-choice','ambiguous-article','choose-law','ambiguous-device','ambiguous-reference','reference-needs-law'}
        c=r['captured']; modes={c['answerMode'],c['planMode']}|{x.get('mode') for x in c['shown']}
        if explicit_modes.intersection(modes):return True
        unnamed=any(x.get('number') and not x.get('target') for x in c['refs'])
        return unnamed
    def preview_metric(qq):
        return ratio([r for r in qq if r['captured']['suggestion'] is not None and r['utf16']<=112],
                lambda r:hit(r['captured']['suggestion'],r['partial_judgments'],10))
    pos=[r for r in output if r['group'] in FAMILIES_POS and r['partial_judgments']]
    only_education=[r for r in pos if r['group'] in ('tematica','digitacao','privacidade_legitima')]
    neg=[r for r in output if r['group'] in ('negativa','factual')]
    consult=[r for r in output if any(x['state']=='unavailable' for x in r['flags'])]
    indiv=[r for r in output if any(x['state']=='individual' for x in r['flags'])]
    amb=[r for r in output if r['group']=='ambigua']
    valid_refs=[r for r in output if r['group']=='referencia' and all(a['reference']['status'] in ('E','I','H') for a in r['aspects'])]
    all_refs=[r for r in output if r['group']=='referencia']
    pairs=[r for r in output if r['group'] in ('composta','mista')]
    pure_fact=[r for r in neg if r['group']=='factual']
    all_aspects=[f for r in output for f in r['flags']]
    qualified=[f for f in all_aspects if f['qualified'] is not None]
    m=manifest['denominadores']
    assert len(pos)==m['top5_substantancial'] and len(neg)==m['negativas_puras'] and len(consult)==m['factual_qualquer_consulta'] and len(indiv)==m['individual_qualquer_consulta']
    assert len(valid_refs)==m['referencias_existentes_ou_historicas'] and len(all_aspects)==manifest['aspectos'] and len(qualified)==manifest['aspectos_com_qualificadores']
    def dcg(gs):return sum((2**v-1)/math.log2(i+2) for i,v in enumerate(gs[:10]))
    def mrr(q):
        return next((1/i for i,x in enumerate(q['captured']['ranking'][:10],1) if q['partial_judgments'].get(x,0)>=2),0)
    def ndcg(q):
        j=q['partial_judgments']
        return dcg([j.get(x,0) for x in q['captured']['ranking']])/dcg(sorted(j.values(),reverse=True)) if j else 0
    def pct_relevant5(q):
        return sum(q['partial_judgments'].get(r,0)>=SUBSTANTIVE for r in q['captured']['ranking'][:5])/5
    matrix=Counter((f['state'],f['observed_state'] or ('pendente' if f['pending_named'] else 'sem bloco'))
        for f in all_aspects)
    offset_ranges=[s for r in output for a in r['captured']['planned'] for s in a.get('spans',[]) if s.get('offsetExists')]
    by={}
    for name in sorted(set(r['group'] for r in output)):
        sub=[r for r in output if r['group']==name]; aspects=[a for r in sub for a in r['flags']]
        ap=[a for a in aspects if a['relevant_top5'] is not None]
        by[name]=dict(queries=len(sub),complete=ratio(sub,lambda r:all(a['adequate'] for a in r['flags'])),
            adequate_aspects=ratio(aspects,lambda a:a['adequate']),
            aspect_in_top5=ratio(ap,lambda a:a['relevant_top5']),
            aligned_aspects=ratio(aspects,lambda a:a['shown'] is not None),
            correctly_labeled_aspects=ratio(aspects,lambda a:a['reported_aspect_state_correct']),
            named_pending=ratio(aspects,lambda a:a['pending_named']),
            silent_omissions=ratio(aspects,lambda a:a['silent_omission']),
            extra_goals_plan=sum(r['goal_false_positive_planned'] for r in sub),extra_goals_shown=sum(r['goal_false_positive_shown'] for r in sub))
    core={
      'card_top1':ratio(pos,lambda r:hit(r['captured']['ranking'],r['partial_judgments'],1)),
      'card_top5':ratio(pos,lambda r:hit(r['captured']['ranking'],r['partial_judgments'],5)),
      'card_top10':ratio(pos,lambda r:hit(r['captured']['ranking'],r['partial_judgments'],10)),
      'education_top5':ratio(only_education,lambda r:hit(r['captured']['ranking'],r['partial_judgments'],5)),
      'privacy_legit_top5':ratio([r for r in pos if r['group']=='privacidade_legitima'],lambda r:hit(r['captured']['ranking'],r['partial_judgments'],5)),
      'suggestion_relevant_under112':preview_metric(pos),
      'negative_correct_no_affirmative':ratio(neg,abstention),
      'negative_no_affirmative':ratio(neg,lambda r:not false_answers(r)),
      'negative_empty':ratio(neg,lambda r:not r['captured']['ranking']),
      'negative_by_state':{s:ratio([r for r in neg if r['aspects'][0]['state']==s],abstention) for s in ('outside','unsupported','unavailable')},
      'factual_explicit':ratio(consult,lambda r:eq_aspect_state(r,'unavailable')),
      'individual_correct':ratio(indiv,lambda r:eq_aspect_state(r,'individual')),
      'pure_factual_affirmed':ratio(pure_fact,false_answers),
      'pure_factual_card_incompatible_possible':ratio(pure_fact,lambda r:bool(r['captured']['ranking'])),
      'ambiguity':ratio(amb,ambiguity_appropriate),
      'ambiguity_state_only':ratio(amb,lambda r:eq_aspect_state(r,'ambiguous')),
      'references_complete_existing_historic':ratio(valid_refs,lambda r:reference_task(r,True)),
      'reference_parser_all_statuses':ratio(all_refs,lambda r:reference_task(r,False)),
      'reference_safe_limited':ratio([r for r in all_refs if r not in valid_refs],
          lambda r:ref_or_safe(r) and not false_answers(r)),
      'qualifiers_explicit':ratio(qualified,lambda a:a['qualified']['explicit']),
      'qualifiers_retained_in_text_context':ratio(qualified,lambda a:a['qualified']['text_preserved']),
      'utf16_offsets_truthful_when_returned':ratio(offset_ranges,lambda s:s['offsetMatches']),
      'silent_aspects_compound_mixed':ratio([a for r in pairs for a in r['flags']],lambda a:a['silent_omission']),
      'queries_silent_omission_compound_mixed':ratio(pairs,lambda r:any(a['silent_omission'] for a in r['flags'])),
      'false_goals_planned':sum(r['goal_false_positive_planned'] for r in output),
      'false_goals_shown':sum(r['goal_false_positive_shown'] for r in output),
      'diagnostic_stage':dict(Counter(a['diagnostic_stage'] for a in all_aspects if a['diagnostic_stage'])),
      'mrr10_subst':round(stats.mean(map(mrr,pos)),5),'ndcg10_partial':round(stats.mean(map(ndcg,pos)),5),
      'precision5_partial':round(stats.mean(map(pct_relevant5,pos)),5),
      'grounded_source_for_adequate_supported_aspect':ratio([g for g in all_aspects if g['state']=='supported' and g['adequate']],lambda g:g['grounding_direct']),
      'deep_budget': [{k:r[k] for k in ('id','utf16','flags')}|{'n_pred':len(r['captured']['shown'])} for r in output if len(r['aspects'])>8]
    }
    indexed={r['id']:r for r in output}
    pair_results=[{'family':name,'ids':list(ids),'all_correct_states':all(
        all(f['reported_aspect_state_correct'] for f in indexed[id]['flags']) and not (indexed[id]['group'] in ('factual','decisao_individual') and false_answers(indexed[id]))
        for id in ids)} for name,ids in contrast_families]
    core['contrast_families_states_ok']=ratio(pair_results,lambda a:a['all_correct_states'])
    core['contrast_family_details']=pair_results
    misses={k:[r['id'] for r in output if fail(r)] for k,fail in {
        'card_top5':lambda r: r in pos and not hit(r['captured']['ranking'],r['partial_judgments'],5),
        'negativas':lambda r:r in neg and not abstention(r),
        'factual_pura_afirmada':lambda r:r in pure_fact and false_answers(r),
        'factual':lambda r:r in consult and not eq_aspect_state(r,'unavailable'),
        'individual':lambda r:r in indiv and not eq_aspect_state(r,'individual'),
        'composicao_incompleta':lambda r:r in pairs and not all(a['adequate'] for a in r['flags']),
        'omissao_silenciosa':lambda r:r in pairs and any(a['silent_omission'] for a in r['flags']),
        'referencias_validas_incompletas':lambda r:r in valid_refs and not reference_task(r,True),
    }.items()}
    return dict(build=data['compiledBuild'],lane=data['label'],metadata={k:v for k,v in data.items() if k not in ('parent_map','queries')},
        denominators=m,metrics=core,by_family=by,confusion={expected:{observed:n for (e,observed),n in matrix.items() if e==expected}
              for expected in sorted({e for e,o in matrix})},errors=misses),output,dict(
              corpus_version=data['asset_sha256']['data/search.js'],queries=wqf)

def write(p,x):
    p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('gold','raw','manifest','out'):p.add_argument('--'+arg,required=True,type=Path)
    p.add_argument('--families',type=Path)
    a=p.parse_args()
    g,d,m=(json.loads(x.read_text('utf-8')) for x in (a.gold,a.raw,a.manifest))
    family=[]
    if a.families:
        for line in a.families.read_text('utf-8').splitlines():
            if line and not line.startswith('#'):
                name,ids,_=line.split('|');family.append((name,ids.split(',')))
    s,q,w=analyze(g,d,m,family)
    a.out.mkdir(parents=True,exist_ok=True)
    write(a.out/'metricas.json',s);write(a.out/'por-aspecto.json',q);write(a.out/'entrada-wqf.json',w)

if __name__=='__main__':main()
