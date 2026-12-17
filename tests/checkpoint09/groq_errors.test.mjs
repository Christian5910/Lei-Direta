import assert from 'node:assert/strict';
import {handler} from '../../netlify/functions/chat.mjs';
const settings={LEI_CHAT_ENABLED:'1',GROQ_API_KEY:'gsk_TEST_SECRET'};
const req=()=>new Request('https://test.invalid/api/chat',{method:'POST',headers:{origin:'https://test.invalid','content-type':'application/json'},body:JSON.stringify({consent:true,question:'Qual o prazo de proteção do software?'})});
for(const [upstream,expected,code] of [[400,502,'groq_request'],[401,502,'groq_auth'],[403,502,'groq_permission'],[404,502,'groq_model'],[429,429,'groq_rate_limit'],[503,503,'groq_capacity'],[504,504,'groq_timeout'],[502,502,'groq_upstream']]){
 const r=await handler(req(),{},settings,async()=>new Response(JSON.stringify({error:{message:'gsk_TEST_SECRET private content',code:'invalid_request_error',param:'temperature',type:'gsk_TEST_SECRET'}}),{status:upstream})); const result=await r.json();assert.equal(r.status,expected);assert.equal(result.code,code);assert.equal(result.provider_status,upstream);assert.equal(result.provider_param,'temperature');assert.ok(!JSON.stringify(result).includes('gsk_TEST_SECRET'));
}
for(const [response,code] of [[{choices:[{message:{content:null},finish_reason:'length'}]},'groq_token_budget'],[{choices:[{message:{content:''}}]},'groq_empty']]){const r=await handler(req(),{},settings,async()=>new Response(JSON.stringify(response)));assert.equal((await r.json()).code,code);}
const r=await handler(req(),{},settings,async()=>{throw new TypeError('gsk_TEST_SECRET')});assert.equal((await r.json()).code,'groq_network');
console.log('11 cenarios de erro Netlify: OK');
