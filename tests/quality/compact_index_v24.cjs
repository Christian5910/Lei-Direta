/* Offline prototype: preserve all six decimal places, compare codecs only. */
const fs=require('node:fs'),vm=require('node:vm'),{gzipSync}=require('node:zlib');
const {performance}=require('node:perf_hooks'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||'data/search.js','utf8');
const keys=['idf','components','vectors'],divisor=1e6;
const extract=s=>JSON.parse(s.slice('window.SEARCH_INDEX='.length,-1));
const prior=extract(source),payload={...prior};
for(const k of keys){
 const a=prior[k], rows=a.length, cols=Array.isArray(a[0])?a[0].length:0;
 const flat=cols?a.flat():a;
 const buf=Buffer.alloc(4*flat.length);
 flat.forEach((n,i)=>buf.writeInt32LE(Math.round(n*divisor),i*4));
 payload[k]=[rows,cols,buf.toString('base64')];
}
const serialized=JSON.stringify(payload);
function unpack(){
 const v=JSON.parse(serialized);
 for(const k of keys){
  const [rows,cols,b64]=v[k], buf=Buffer.from(b64,'base64');
  const a=new Array(cols?rows*cols:rows);
  for(let i=0;i<a.length;i++)a[i]=buf.readInt32LE(i*4)/divisor;
  v[k]=cols?Array.from({length:rows},(_,i)=>a.slice(i*cols,(i+1)*cols)):a;
 }
 return v;
}
const modern=unpack();
for(const k of keys){
 const a=prior[k].flat(),b=modern[k].flat();
 assert(a.length===b.length && a.every((x,i)=>x===b[i]),k);
}
assert.deepEqual(prior.records,modern.records);
const arr=[[],[]],f=[()=>extract(source),unpack];
for(let i=0;i<6;i++)for(const x of f)x();
for(let i=0;i<75;i++)for(const j of [i%2,1-i%2]){const s=performance.now();f[j]();arr[j].push(performance.now()-s);}
const sizes=[source,serialized].map((s,i)=>{
 const xs=arr[i].sort((a,b)=>a-b);
 return {bytes:Buffer.byteLength(s),gzip_bytes:gzipSync(s,{level:5,mtime:0}).length,p50_ms:+xs[37].toFixed(3),p95_ms:+xs[71].toFixed(3)};
});
console.log(JSON.stringify({runtime:process.version,records:prior.records.length,codec:'int32 LE / 1e6, Base64; all numbers identical except sign of zero',scope:'Node JSON parse and materialization, 75 alternating runs; no browser memory or loader measured',json:sizes[0],prototype:sizes[1]},null,2));
