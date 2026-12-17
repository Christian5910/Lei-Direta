"""Synchronize the browser classifier, keeping one editable source."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'assets/search.js'
text=p.read_text(encoding='utf-8')
a='  /* BEGIN INTENT V25 */\n'
b='  /* END INTENT V25 */'
before, marker, tail=text.partition(a)
_, end, after=tail.partition(b)
if not (marker and end and tail.count(b)==1):
 raise SystemExit('Marcadores do classificador ausentes ou duplicados')
body=(root/'tools/search_intent_v25.inc.js').read_text(encoding='utf-8').rstrip()+'\n'
fresh=before+a+body+b+after
if fresh!=text:p.write_text(fresh,encoding='utf-8')
