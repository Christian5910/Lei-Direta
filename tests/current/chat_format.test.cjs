const assert=require('node:assert/strict');const {parseBlocks,inlineParts}=require('../../assets/chat.js');
assert.deepEqual(parseBlocks('## Resumo\n- A\n- B\n\n1. C\n2. D\nTexto'),[{type:'h4',text:'Resumo'},{type:'ul',items:['A','B']},{type:'ol',items:['C','D']},{type:'p',text:'Texto'}]);
assert.deepEqual(inlineParts('**lei** e `artigo`'),[{type:'strong',text:'lei'},{type:'text',text:' e '},{type:'code',text:'artigo'}]);
assert.deepEqual(parseBlocks('<img src=x onerror=alert(1)>'),[{type:'p',text:'<img src=x onerror=alert(1)>'}]);
assert.deepEqual(inlineParts('[clique](javascript:alert(1))'),[{type:'text',text:'[clique](javascript:alert(1))'}]);
console.log('OK: blocos, listas, ênfase e HTML/URL arbitrários permanecem texto');
