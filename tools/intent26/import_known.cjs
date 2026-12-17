'use strict';
// Importa SOMENTE os conjuntos conhecidos de 2.5; jamais recebe caminho da reserva 2.6.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const [, ,src]=process.argv;
if(!src)throw Error('Uso: node import_known.cjs /caminho/para/base-2.5');
const sha=x=>createHash('sha256').update(x).digest('hex');
const files={
 'tests/quality/intent25-dev.tsv':'e0d1b831f3bdc4804783151cb2bfc91a4f745862b4af116ca63696d39753ad6f',
 'tests/quality/intent25-check.tsv':'01cba0463e0bb798eff0cd455b59453ff6a269f9b694b0294c411a0fc2206de4',
 'tests/search25/reserva.tsv':'20ce7936549016839b43499d064083dd2af21b5446239810c7b520eadf296a2c'
};
const load=f=>{
  const data=fs.readFileSync(path.join(src,f));
  assert.equal(sha(data),files[f],f);
  return data.toString('utf8').split(/\r?\n/).filter(x=>x&&!x.startsWith('#'));
};
const outA=[], outB=[];
for(const l of load('tests/quality/intent25-dev.tsv').slice(1)){
  const [,k,f,q]=l.split('\t');outA.push(['fit','known25-development-'+f,k,q]);
}
for(const l of load('tests/quality/intent25-check.tsv').slice(1)){
  const [k,f,q]=l.split('\t');outA.push(['fit','known25-check-'+f,k,q]);
}
for(const l of load('tests/search25/reserva.tsv')){
  const [id,type,theme,q,p]=l.split('|');
  if(p.includes(';;'))continue;
  const [state,act]=p.split('~');
  // Relevance and unsupported domains are not intent labels. Keep only an
  // unambiguous single aspect with an annotated task; no fabricated text.
  const map={procedimento:'procedure',norma:'normative',fato:'unavailable',decisao:'individual',
    referencia:'exact',referencia_historica:'historical',contexto:'unknown'};
  if(state==='outside'||state==='unsupported'||!map[act])continue;
  outB.push(['dev','known25-f12-'+theme,map[act],q]);
}
const together=[...outA,...outB];
fs.writeFileSync(path.join(__dirname,'known.tsv'),'split\tfamily\tkind\tquery\n'+together.map(row=>row.join('\t')).join('\n')+'\n');
console.log(JSON.stringify({fit:outA.length,dev:outB.length,input:files,snapshot:sha(fs.readFileSync(path.join(__dirname,'known.tsv')))}));
