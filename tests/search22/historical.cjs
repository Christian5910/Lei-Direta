'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const input=JSON.parse(fs.readFileSync('docs/quality/search-evidence/f12-final-corpus21-julgamentos-ampliados.json'));
function engine(root){const w=vm.createContext({});w.window=w;for(const file of ['/data/search.js','/assets/search.js'])vm.runInContext(fs.readFileSync(root+file,'utf8'),w);return w.LocalSearch;}
const old=engine(process.argv[2]),now=engine('.');
const report=input.queries.map(q=>{
 const run=e=>Array.from(e.search(q.text),x=>x.parent||x.id).slice(0,10);
 const baseline=run(old),candidate=run(now);
 return {id:q.id,query:q.text,judgments:q.judgments,baseline,candidate};
});
assert.equal(report.length,36);
assert.equal(now.search('Art. 999 da Lei 13.709').length,0);
assert.equal(now.search('Art. 52 da Lei 13.709')[0].id,'legislacao/lgpd/52');
console.log(JSON.stringify(report,null,2));
