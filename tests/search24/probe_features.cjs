'use strict';
/* Optional offline diagnostic on known v2.3 only. Does not open the v2.4 reserve. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const base=process.argv[2];
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const c=vm.createContext({});c.window=c;
const idx=read('data/search.js'),engine=read('assets/search.js'),data=read('tests/search23/avaliacao.tsv');
assert.equal(sha(data),'d0e2cda1004c69eeac2751762f22cbdac5833899434308c8abb5876805574b23');
vm.runInContext(idx,c);vm.runInContext(engine,c);
const api=c.LocalSearch;
const n=x=>Number.isFinite(x)?x:0;
const rows=data.trim().split('\n').filter(x=>x&&!x.startsWith('#')).map((l,i)=>{
 const [kind,cls,text,g3,g2]=l.split('|');
 if(cls==='ambíguo')return null;
 const tok=api.tok(text);
 const seen=new Set(tok);
 const v=[...seen].filter(t=>Object.hasOwn(c.SEARCH_INDEX.vocabulary,t));
 const rank=Array.from(api.search(text)).slice(0,10);
 const [best,runner]=rank;
 const relevant=new Set((g3+','+g2).split(',').filter(Boolean));
 const art=api.article(text);
 return {id:'Q'+String(i+1).padStart(3,'0'),kind,positive:cls!=='negativo',result:!!rank.length,
  baseline_substantive_top5:rank.slice(0,5).some(d=>relevant.has(d.parent||d.id)),
  features:[
   seen.size, v.length/Math.max(1,seen.size), rank.length, n(best?.score), n(best?.score)-n(runner?.score),
   n(best?.foreground),n(best?.intent),n(best?.conceptual),n(best?.bm),n(best?.similarity),
   art?.law?1:0, best?.exactTitle?1:0,
 ],
 };
}).filter(Boolean);
console.log(JSON.stringify({version:read('sw-version.txt').split('\n')[0],fixture_sha256:sha(data),engine_sha256:sha(engine),index_sha256:sha(idx), features:['n informativos','fração no vocabulário','n documentos aceitos','score máximo','margem para segundo','palavras no primeiro plano','score do contexto','score do conceito','BM25 primeiro','LSA primeiro','lei+artigo reconhecido','título exato'],rows},null,2));
