(()=>{'use strict';if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 let dialog,trigger,catalog,pending=false;
 function show(a,t=a?.nextElementSibling,base=null){if(!a||!(t instanceof HTMLTemplateElement))return false;
 if(!dialog){dialog=document.createElement('dialog');dialog.className='ld-term-dialog';dialog.setAttribute('aria-label','Termo jurídico');const content=document.createElement('div');content.className='ld-term-content';const close=document.createElement('button');close.type='button';close.textContent='Fechar';close.onclick=()=>dialog.close();dialog.append(content,close);document.body.append(dialog);dialog.addEventListener('close',()=>{const dest=trigger?.getClientRects().length?trigger:document.getElementById('query');dest?.focus({preventScroll:true});});}
 const fragment=t.content.cloneNode(true);if(base)for(const node of fragment.querySelectorAll('[href]'))node.setAttribute('href',new URL(node.getAttribute('href'),base).href);
 trigger=a;dialog.firstElementChild.replaceChildren(fragment);if(!dialog.open)dialog.showModal();dialog.lastElementChild.focus({preventScroll:true});return true;}
 const item=(doc,id)=>doc.getElementById('termo-'+id)?.closest('.filter-item')?.querySelector('a[data-term]');
 document.addEventListener('click',async e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(a.hasAttribute('data-term')&&a.nextElementSibling?.dataset.termDefinition===a.dataset.term){if(show(a))e.preventDefault();return;}
 const u=new URL(a.href,location.href),base=Portal.href('glossario/index.html'),m=/^#termo-(\d+)$/.exec(u.hash);if(!m||u.origin!==location.origin||u.href.split('#')[0]!==base)return;
 e.preventDefault();if(pending)return;pending=true;
 try{catalog??=fetch(base,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Glossário indisponível');return r.text()}).then(text=>new DOMParser().parseFromString(text,'text/html')).catch(err=>{catalog=undefined;throw err;});const doc=await catalog;const term=item(doc,m[1]);if(!show(a,term?.nextElementSibling,base))location.assign(a.href);}catch{location.assign(a.href);}finally{pending=false;}
 });
 function contextual(){const m=/^#termo-(\d+)$/.exec(location.hash);if(m)show(item(document,m[1]));}
 addEventListener('hashchange',contextual);contextual();
})();
