(function(){
  'use strict';
  // Canonicalize only catalogue terms, never legal answers or visitor data.
  const norm=x=>String(x||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/(\d)\.(?=\d)/g,'$1').replace(/[^a-z0-9]+/g,' ').trim();
  function selectRows(rows,query,type='',topic=''){
    const terms=norm(String(query||'').replace(/\bn\s*[º°.]\s*(?=\d)/gi,'')).split(/\s+/).filter(Boolean);
    const matched=rows.filter(r=>(!type||type===r.kind)&&(!topic||(topic==='geral'?!r.topics.length:r.topics.includes(topic)))&&terms.every(t=>norm(r.text).includes(t)));
    return {matched:new Set(matched.map(r=>r.id)),families:new Set(matched.map(r=>r.family||r.id)),active:Boolean(terms.length||type||topic)};
  }
  if(typeof module==='object'&&module.exports){module.exports={norm,selectRows};return;}
  const input=document.querySelector('#local-filter'),kind=document.querySelector('#source-kind'),topic=document.querySelector('#source-topic');
  const controls=document.querySelector('#filter-controls'),reset=document.querySelector('#filter-reset'),out=document.querySelector('#filter-total');
  if(!input||!controls||!reset||!out)return;
  const cards=[...document.querySelectorAll('.filter-item')].map((el,i)=>({el,id:el.id||String(i),family:el.dataset.canonical||'',kind:el.dataset.kind||'',topics:(el.dataset.topics||'').split(/\s+/).filter(Boolean),text:el.dataset.filterText}));
  const families=[...document.querySelectorAll('[data-source-family]')],groups=[...document.querySelectorAll('[data-filter-group]')];
  let oldOpen=null;
  function draw(){
    const result=selectRows(cards,input.value,kind?.value||'',topic?.value||'');
    if(result.active&&!oldOpen)oldOpen=new Map(groups.map(g=>[g,g.open]));
    for(const r of cards){const yes=result.matched.has(r.id);const context=r.family&&r.id==='fonte-'+r.family&&result.families.has(r.family);r.el.hidden=!yes&&!context;}
    for(const family of families)family.hidden=!result.families.has(family.dataset.sourceFamily);
    for(const group of groups){
      // A family context row is visible; versions with no matches remain hidden.
      group.hidden=!group.querySelector('.filter-item:not([hidden])');
      if(result.active)group.open=!group.hidden;
      else if(oldOpen)group.open=oldOpen.get(group);
    }
    if(!result.active)oldOpen=null;
    reset.hidden=!result.active;
    const hits=result.matched.size;
    out.textContent=!hits?'Nenhuma correspondência. Mude o termo ou limpe os filtros.':families.length?`${hits} ${hits===1?'publicação localizada':'publicações localizadas'} em ${result.families.size} ${result.families.size===1?'entrada principal':'entradas principais'}.`:hits+(hits===1?' termo localizado':' termos localizados');
  }
  function clear(focus=false){input.value='';if(kind)kind.value='';if(topic)topic.value='';draw();if(focus)input.focus({preventScroll:true});}
  controls.hidden=false;
  input.addEventListener('input',draw);kind?.addEventListener('change',draw);topic?.addEventListener('change',draw);
  reset.onclick=()=>clear(true);
  // Quick links are intentional navigation. If a filter hides the target,
  // reset the catalogue before the shared hash/focus handler reveals it.
  document.addEventListener('click',e=>{const a=e.target.closest('.ld-catalog-quick a[href^="#"]');if(!a)return;const target=document.getElementById(a.hash.slice(1));if(target?.closest('[hidden]'))clear();},true);
  draw();
})();
