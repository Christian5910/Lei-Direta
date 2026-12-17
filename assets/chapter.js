/* Progressive enhancement for multi-page study trails. */
(function(){
 'use strict';
 const root=document.querySelector('.chapter-reading'), btn=document.querySelector('#chapter-details');
 if(!root||!btn)return;
 const index=document.querySelector('.chapter-contents');
 if(index&&!location.hash&&matchMedia('(max-width: 880px)').matches)index.open=false;
 const details=[...root.querySelectorAll('.chapter-object > details')];
 const sync=()=>{btn.textContent=details.every(el=>el.open)?'Recolher explicações':'Abrir todas as explicações';};
 btn.hidden=false; btn.addEventListener('click',()=>{const open=!details.every(el=>el.open);for(const el of details)el.open=open;sync();});
 details.forEach(el=>el.addEventListener('toggle',sync));
 function linkTarget(){
  const hash=location.hash.slice(1);if(!/^[a-z0-9-]{1,140}$/.test(hash))return;
  const target=document.getElementById(hash);if(!target)return;
  const pane=target.closest('.chapter-object > details');
  if(pane&&!pane.open){pane.open=true;requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}
  for(const a of document.querySelectorAll('.chapter-contents nav a')){
   if(a.getAttribute('href')===location.hash||a.getAttribute('href')==='#'+target.closest('.chapter-object')?.id)a.setAttribute('aria-current','location');
   else a.removeAttribute('aria-current');
  }
 }
 addEventListener('hashchange',linkTarget);linkTarget();sync();
})();
