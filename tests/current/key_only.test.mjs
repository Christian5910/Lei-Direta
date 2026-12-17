import assert from 'node:assert/strict';
import {handler} from '../../netlify/functions/chat.mjs';
const req=()=>new Request('https://test.invalid/api/chat',{method:'POST',headers:{origin:'https://test.invalid','content-type':'application/json'},body:JSON.stringify({consent:true,knowledge_mode:'expanded',question:'O que é a Lei Felca?',web_consent:true})});
let calls=0;
const mock=async(url,opts)=>{calls++;assert.equal(opts.headers.Authorization,'Bearer synthetic');assert.ok(JSON.parse(opts.body).tools.length);return new Response(JSON.stringify({choices:[{message:{content:'Resposta simulada'},finish_reason:'stop'}]}));};
let r=await handler(req(),{},{GROQ_API_KEY:' synthetic '},mock);assert.equal(r.status,200);assert.equal((await r.json()).mode,'groq');
for(const cfg of [{},{GROQ_API_KEY:' '},{GROQ_API_KEY:'synthetic',LEI_CHAT_ENABLED:'0'},{GROQ_API_KEY:'synthetic',LEI_CHAT_PREVIEW:'1'}])assert.equal((await handler(req(),{},cfg,mock)).status,503);
assert.equal(calls,1);console.log('OK: chave unica, pesquisa nativa, ausencia de chave e desativacao explicita (mock).');
