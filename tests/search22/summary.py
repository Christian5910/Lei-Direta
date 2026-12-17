"""Aggregate TREC-style partial judgments without representing Recall as known."""
import json, sys, math
from pathlib import Path
def score(path):
 d=json.loads(path.read_text())
 answer=[q for q in d['queries'] if not q['judgments_complete']]
 out=[q for q in d['queries'] if q['judgments_complete']]
 def grade(q, x):return q['judgments'].get(x,0)
 def hits(q,n):return [grade(q,x)>=2 for x in q['ranking'][:n]]
 def dcg(grades):return sum((2**g-1)/math.log2(i+2) for i,g in enumerate(grades[:10]))
 def ap_mean(q):
  rel=hits(q,10)
  return next((1/i for i,x in enumerate(rel,1) if x),0)
 def ndcg(q):
  ideal=dcg(sorted(q['judgments'].values(),reverse=True))
  return dcg([grade(q,x) for x in q['ranking']])/ideal if ideal else 0
 def avg(values):return round(sum(values)/len(values),4)
 return dict(dataset=d['dataset'],method=path.stem.split('-')[-1],
  n_answerable=len(answer),n_negative=len(out),
  top1=sum(any(hits(q,1)) for q in answer),
  top5=sum(any(hits(q,5)) for q in answer),
  top10=sum(any(hits(q,10)) for q in answer),
  no_results_negatives=sum(not q['ranking'] for q in out),
  mrr_at_10=avg([ap_mean(q) for q in answer]),
  ndcg_at_10_lower_bound=avg([ndcg(q) for q in answer]),
  precision_at_5_lower_bound=avg([sum(hits(q,5))/5 for q in answer]),
  returned_judgment_coverage=round(sum(x in q['judgments'] for q in answer for x in q['ranking'])/max(1,sum(len(q['ranking']) for q in answer)),4),
  index_bytes=d['indexBytes'],engine_latency=d['latency'])
print(json.dumps([score(Path(f)) for f in sys.argv[1:]],ensure_ascii=False,indent=2))
