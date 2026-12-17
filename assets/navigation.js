/* CP03 N1: shared disclosure and native document navigation. No query/data storage. */
(function(){
 'use strict';
 const root=document.documentElement, header=document.querySelector('.site-header'),
  row=header?.querySelector('.header-inner'), toggle=document.getElementById('mobile-menu'),
  panel=document.getElementById('navigation-panel'), main=document.getElementById('main');
 if(!header||!row||!toggle||!panel||!main)return;
 const isOpen=()=>toggle.getAttribute('aria-expanded')==='true';
 const first=()=>[...panel.querySelectorAll('a[href]')].find(a=>a.getClientRects().length&&getComputedStyle(a).visibility==='visible');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let closeTimer=0;
 function setMenu(open,restore=false){
  clearTimeout(closeTimer);
  if(!open&&restore)toggle.focus({preventScroll:true});
  toggle.setAttribute('aria-expanded',String(open));
  if(open){
   panel.hidden=false;panel.inert=false;panel.classList.remove('nav-closing');
   panel.scrollTop=0;first()?.focus({preventScroll:true});
  }else{
   panel.inert=true;
   if(panel.hidden||reduce.matches){panel.hidden=true;panel.classList.remove('nav-closing');}
   else {panel.classList.add('nav-closing');closeTimer=setTimeout(()=>{panel.hidden=true;panel.classList.remove('nav-closing');},160);}
  }
 }
 panel.hidden=true;panel.inert=true;toggle.hidden=false;root.classList.add('nav-ready');
 toggle.addEventListener('click',()=>setMenu(!isOpen(),isOpen()));
 let keyboardNavigation=false;
 document.addEventListener('keydown',e=>{
  keyboardNavigation=e.key==='Tab';
  if(e.key==='Escape'&&isOpen()&&(panel.contains(e.target)||toggle.contains(e.target))){e.preventDefault();setMenu(false,true);}
 });
 document.addEventListener('focusin',e=>{
  if(isOpen()&&!panel.contains(e.target)&&!toggle.contains(e.target))setMenu(false);
  if(keyboardNavigation&&main.contains(e.target)&&e.target instanceof HTMLElement){
   keyboardNavigation=false;
   const focused=e.target;requestAnimationFrame(()=>{
    if(document.activeElement!==focused||getComputedStyle(header).position!=='sticky')return;
    const rect=focused.getBoundingClientRect(),edge=header.getBoundingClientRect().bottom;
    if(rect.top<edge+4&&rect.bottom>0&&rect.top>=-rect.height)window.scrollBy({top:rect.top-edge-8,behavior:'instant'});
   });
  }
 });
 document.addEventListener('pointerdown',e=>{
  keyboardNavigation=false;
  if(isOpen()&&!panel.contains(e.target)&&!toggle.contains(e.target)){
   const restore=panel.contains(document.activeElement);setMenu(false,restore);
  }
 });
 // Collapse on navigation; focus the target only for a user-activated same-document link.
 const narrow=matchMedia('(max-width: 63.99rem)');
 // If a responsive change hides the focused menu group, restore the disclosure.
 narrow.addEventListener?.('change',()=>{if(isOpen())setMenu(false,panel.contains(document.activeElement));});
 const indexes=[...main.querySelectorAll('.section-index,.chapter-contents')];
 if(narrow.matches&&!location.hash)indexes.forEach(el=>el.open=false);
 function targetOf(hash){
  if(!hash||hash.length>180)return null;
  try{return document.getElementById(decodeURIComponent(hash.slice(1)));}catch{return null;}
 }
 function mark(target){
  for(const index of indexes){
   for(const a of index.querySelectorAll('a[href^="#"]')){
    const point=targetOf(a.hash);
    if(point&&(point===target||point===target?.closest('.chapter-object'))){a.setAttribute('aria-current','location');}
    else a.removeAttribute('aria-current');
   }
  }
 }
 function reveal(target,focus=false){
  if(!target||!main.contains(target))return;
  // Do not affect query/portfolio state or interpret arbitrary fragments.
  let opened=false;
  for(let p=target;p&&p!==main;p=p.parentElement){if(p.tagName==='DETAILS'&&!p.open){p.open=true;opened=true;}}
  mark(target);
  if(focus||opened)requestAnimationFrame(()=>{
   if(focus){if(!target.matches('a,button,input,select,textarea,summary,[tabindex]'))target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
   target.scrollIntoView({block:'start',behavior:'instant'});
  });
 }
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const same=a.origin===location.origin&&a.pathname===location.pathname&&a.search===location.search;
  const target=same?targetOf(a.hash):null;
  if(isOpen()&&panel.contains(a))setMenu(false,!target);
  if(target&&main.contains(target)){
   const index=a.closest('.section-index,.chapter-contents');if(index&&narrow.matches)index.open=false;
   reveal(target,true);
  }
 });
 addEventListener('hashchange',()=>reveal(targetOf(location.hash)));
 addEventListener('popstate',()=>reveal(targetOf(location.hash)));
 // Height is based on the persistent row, not the open overlay. Small-height
 // windows (including zoom/virtual keyboards) use an in-flow header instead.
 function measure(){
  const height=Math.ceil(row.getBoundingClientRect().height)+1; // includes desktop direct-nav inside row
  const viewport=window.visualViewport?.height||window.innerHeight;
  root.classList.toggle('nav-short',viewport<500||height>viewport*.35);
  const fixed=getComputedStyle(header).position==='sticky';
  root.style.setProperty('--header-h',(fixed?Math.ceil(height):0)+'px');
  root.style.setProperty('--nav-room',Math.max(120,Math.floor(viewport-height-12))+'px');
 }
 if('ResizeObserver' in window)new ResizeObserver(measure).observe(row);
 addEventListener('resize',measure,{passive:true});window.visualViewport?.addEventListener('resize',measure,{passive:true});
 addEventListener('pageshow',()=>{setMenu(false,panel.contains(document.activeElement));measure();});
 measure();const initial=targetOf(location.hash);reveal(initial);
 if(initial&&main.contains(initial))requestAnimationFrame(()=>initial.scrollIntoView({block:'start',behavior:'instant'}));
})();
