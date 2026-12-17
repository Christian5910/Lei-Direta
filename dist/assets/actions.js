/* Same local storage keys and backup format as the earlier edition. */
(function(g){
 'use strict';
 const $=q=>document.querySelector(q);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const store={
   get(k,d){try{return JSON.parse(localStorage.getItem('bd:'+k))??d}catch{return d}},
   set(k,v){try{localStorage.setItem('bd:'+k,JSON.stringify(v));return true}catch{return false}},
   remove(k){try{localStorage.removeItem('bd:'+k);return true}catch{return false}}
 };
 let timer;
 function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('visible'),2900);}
 function paint(){
   const buttons=[...document.querySelectorAll('[data-save]')];if(!buttons.length)return;
   try{
    const w=RightsWorkspace.get(store,KNOWLEDGE);
    for(const b of buttons){const on=w.saved.includes(b.dataset.save),span=b.querySelector('span');b.setAttribute('aria-pressed',String(on));if(span)span.textContent=on?'Trecho salvo':'Salvar trecho';}
   }catch(e){toast(e.message)}
 }
 document.addEventListener('click',async e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-print')){window.print();return;}
   if(b.dataset.note){RightsPortfolio.openNote(b.dataset.note,{K:KNOWLEDGE,store,toast});return;}
   if(b.dataset.save){
     try{RightsWorkspace.update(store,KNOWLEDGE,w=>({...w,saved:w.saved.includes(b.dataset.save)?w.saved.filter(x=>x!==b.dataset.save):[...w.saved,b.dataset.save]}));paint();}catch(err){toast(err.message);}
   }
   if(b.dataset.copy){
     const url=Portal.route(b.dataset.copy);
     try{await navigator.clipboard.writeText(url);toast('Link copiado.');}catch{window.prompt('Copie o endereço desta página:',url);}
   }
 });
 addEventListener('storage',paint);addEventListener('pageshow',paint);paint();
 g.PortalActions=Object.freeze({store,esc,toast});
})(window);
