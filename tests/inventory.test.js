const assert = require('node:assert/strict');
require('../assets/inventory.js');
const R=RightsInventory;
const row=(opts={})=>({id:'r1',title:'Capa <ilustrada>',mode:'copy',source:'https://example.org/catalogo',basis:'',evidence:'',...opts});
const pack=records=>JSON.stringify({format:'biblioteca-acervo',version:1,records});

assert.equal(R.normalize(row({title:'  Capa  '})).title,'Capa');
assert.equal(R.normalize(row({source:'https://example.org'})).source,'https://example.org/');
assert.throws(()=>R.normalize(row({mode:['copy']})),/Registro inválido/);
assert.throws(()=>R.normalize(row({source:'file:///arquivo'})),/HTTP/);
assert.throws(()=>R.normalize(row({source:'https://usuario:senha@example.org'})),/HTTP/);
assert.throws(()=>R.parse(JSON.stringify({version:1,records:[row()]})),/incompatível/);
assert.throws(()=>R.parse(pack([row(),row({title:''})])),/inválido/);
assert.deepEqual(R.parse(pack([row()])),[row()]);
assert.deepEqual(R.merge([row({title:'local'})],[row({title:'backup'}),row({id:'r2'})]),
                [row({title:'local'}),row({id:'r2'})]);
assert.throws(()=>R.merge(Array.from({length:R.LIMIT},(_,i)=>row({id:String(i)})),[row()]),/limite/);
for (const mode of Object.keys(R.labels)) assert.ok(R.nextCheck(row({mode})).length>20);

// Drive the exported implementation in a DOM shim; the Playwright test is separate.
const nodes = {};
function node() {
 const attributes=new Map(),listeners=new Map();
 return {value:'',innerHTML:'',textContent:'',hidden:false,disabled:false,focus(){},click(){},
  querySelectorAll(){return [];}, addEventListener(k,f){listeners.set(k,f);}, setAttribute(k,v){attributes.set(k,v);},
  removeAttribute(k){attributes.delete(k);},hasAttribute(k){return attributes.has(k);}};
}
const root = {innerHTML:'',querySelector:id => nodes[id] ??= node()};
const get=id=>root.querySelector('#asset-'+id);
get('form').reset=()=>{for(const field of ['title','source','basis','evidence']) get(field).value=''; get('mode').value='link';};
let records=[], last, blocked=false;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
R.mount(root,{
  esc, external:(url,label)=>`<a href="${esc(url)}">${esc(label)}</a>`, toast:()=>{},
  download:(name,text)=>last={name,text}, store:{get:()=>records,set:(k,next)=>{if(blocked)return false;records=next;return true;}},
});
assert.match(root.innerHTML,/id="asset-title"/);
assert.match(get('list').innerHTML,/Nenhum material/);
assert.ok(get('export').disabled);
get('title').value='Capa <ilustrada>';
get('mode').value='copy';
get('source').value='https://example.org/catalogo';
get('form').onsubmit({preventDefault(){}});
assert.equal(records.length,1);
assert.match(get('list').innerHTML,/Capa &lt;ilustrada>/);
assert.match(get('count').textContent,/1 cópia sem base/);
get('export').onclick();
assert.equal(last.name,'inventario-do-acervo.json');
assert.deepEqual(R.parse(last.text),records);
blocked=true;
get('title').value='Teste de gravação';
get('form').onsubmit({preventDefault(){}});
assert.match(get('error').textContent,/não mudou/);
assert.equal(records.length,1);
blocked=false;
async function finish(){
 const fileText=pack([records[0],row({id:'r2',mode:'embed'})]);
 await get('file').onchange({target:{files:[{size:fileText.length,text:async()=>fileText}],value:'valid.json'}});
 assert.equal(records.length,2);
 assert.match(get('list').innerHTML,/Recurso incorporado/);
 const badText=pack([row({id:'r3'}),row({id:'r4',title:''})]);
 await get('file').onchange({target:{files:[{size:badText.length,text:async()=>badText}],value:'bad.json'}});
 assert.equal(records.length,2);
 assert.match(get('import-error').textContent,/inválido/);
 console.log('OK: inventário, validações, inclusão, exportação, importação, conflito e falha de armazenamento (VM/Node).');
}
finish().catch(e=>{console.error(e);process.exitCode=1;});
