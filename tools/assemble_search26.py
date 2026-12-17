"""Concat editor-authored modules into the v25-compatible offline asset."""
from pathlib import Path
r=Path(__file__).resolve().parent
p=r/'search26'
base=(p/'reference25.js').read_text(encoding='utf-8')
i='  g.LocalSearch = Object.freeze'
assert base.count(i)==1
base=base.replace(i,'''  g.__LeiReference = {collect,goal25,rank,evidenceScope,refine25,prioritizeAspect,
    signalList,strongLocal,group,recordBodies,describe25,separateQuery,fixedChannels25,
    article,locatorMatches,qualifiers25,normalizeQuery,rankingConfig,lawNames,tok,norm};
'''+i)
files=['planner.js','policy.js','../intent26/search26-intent.js','evidence.js','capability.js','pipeline.js']
parts=[base]+[(p/name).read_text(encoding='utf-8') for name in files if (p/name).is_file()]
(r.parent/'assets'/'search.js').write_text('\n'.join(parts),encoding='utf-8',newline='\n')
