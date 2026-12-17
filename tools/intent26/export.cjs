'use strict';
const fs=require('node:fs'),path=require('node:path');
const {intent26Terms,intent26Keys}=require('./features.cjs'),{intent26Runtime}=require('./runtime.cjs');
const root=__dirname;
const empty={keys:[],weights:'',bias:[0,0,0,0,0,0,0,0],scale:1,temperature:1,threshold:{risk:.52,safe:.52,margin:.12},version:'2.6-provisional'};
function makeSource(model){
  return "/* Lei Direta · Classificador local de intenção · Gerado de tools/intent26, não contém registros. */\n"+
    "(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Search26Intent=api;})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';\n"+
    intent26Terms.toString()+"\n"+intent26Keys.toString()+"\n"+intent26Runtime.toString()+"\nreturn intent26Runtime(intent26Terms,intent26Keys,"+JSON.stringify(model)+");\n});\n";
}
if(require.main===module){
  const [inFile,outFile=path.join(root,'search26-intent.js')]=process.argv.slice(2);
  const model=inFile==='--provisional'?empty:JSON.parse(fs.readFileSync(inFile||path.join(root,'model.json'),'utf8'));
  fs.writeFileSync(outFile,makeSource(model));
}
module.exports={makeSource};
