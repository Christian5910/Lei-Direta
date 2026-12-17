'use strict';
// Execute the original fixture reader / metrics; only select another API lane.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const variant=process.argv[2]||'hybrid';process.argv.splice(2,1);
const fn=path.resolve(__dirname,'../search25/benchmark.cjs');
const replacement=`
const apiBase=ctx.LocalSearch, method=${JSON.stringify(variant)};
if(method!=='hybrid'){
  const search=q=>apiBase.plan(q,method).records;
  ctx.LocalSearch={...apiBase,search,plan:q=>apiBase.plan(q,method),
    explain:(q,records,cat,split)=>apiBase.explain(q,records,cat,split,method),
    assess:q=>apiBase.assess(q,method),
    citations:q=>apiBase.plan(q,method).aspects.map(a=>a.citation).filter(Boolean)};
}
`;
const mark='const initMs=performance.now()-init,';
const source=fs.readFileSync(fn,'utf8');
if(!source.includes(mark))throw new Error('Harness histórico incompatível');
const instance=new Module(fn,module);instance.filename=fn;instance.paths=Module._nodeModulePaths(path.dirname(fn));instance._compile(source.replace(mark,replacement+mark),fn);
