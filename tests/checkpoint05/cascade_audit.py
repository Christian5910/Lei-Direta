"""Static CSS audit; optional dependency tinycss2. Flags candidates, not computed-style findings."""
import collections,json,re,sys,zipfile
from pathlib import Path
import tinycss2 as t
R=Path(__file__).resolve().parents[2]
def audit(sheets):
 rows=[];errors=[]
 def walk(rules,source,context=()):
  for r in rules:
   if r.type=='error':errors.append({'source':source,'line':r.source_line,'message':r.message})
   elif r.type=='qualified-rule':
    sel=t.serialize(r.prelude).strip();decls={d.lower_name:t.serialize(d.value).strip()+(' !important' if d.important else '') for d in t.parse_declaration_list(r.content,skip_comments=True,skip_whitespace=True) if d.type=='declaration'}
    rows.append({'source':source,'context':list(context),'selector':sel,'line':r.source_line,'properties':decls})
   elif r.type=='at-rule' and r.content is not None and r.lower_at_keyword in ('media','supports','layer','container'):
    walk(t.parse_rule_list(r.content,skip_comments=True,skip_whitespace=True),source,context+(r.lower_at_keyword+' '+t.serialize(r.prelude).strip(),))
 for source,text in sheets.items():walk(t.parse_stylesheet(text,skip_comments=True,skip_whitespace=True),source)
 d=collections.defaultdict(list)
 for r in rows:d[(tuple(r['context']),r['selector'])].append(r)
 duplicates=[]
 for (ctx,selector),rr in d.items():
  if len(rr)<2:continue
  p=collections.defaultdict(set)
  for row in rr:
   for name,v in row['properties'].items():p[name].add(v)
  duplicates.append({'context':ctx,'selector':selector,'rules':rr,'conflicting_exact_properties':{k:sorted(v) for k,v in p.items() if len(v)>1}})
 return {'rules':len(rows),'parse_errors':errors,'duplicate_exact_selector_context':duplicates,'important_rules':[r for r in rows if any(v.endswith(' !important') for v in r['properties'].values())],'limitations':'Exact selector/context only; specificity, shorthands, inheritance, nested CSS v4 and media intersection require computed-style/browser review.'}
with zipfile.ZipFile(sys.argv[1]) as z:
 before={n:z.read('portal-juridico/'+n).decode() for n in ('assets/tailwind.css','assets/style.css')}
after={n:(R/n).read_text() for n in before}
print(json.dumps({'before':audit(before),'after':audit(after)},ensure_ascii=False,indent=2))
