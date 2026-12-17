/* The header is shared by independently loaded documents. */
(function(g){
  'use strict';
  let loading;
  function loadSearch(){
    if(g.LocalSearch)return Promise.resolve(g.LocalSearch);
    if(!loading){
      const script=path=>new Promise((ok,fail)=>{
        const s=document.createElement('script');s.src=Portal.href(path);
        s.onload=ok;s.onerror=()=>{s.remove();fail(Error('Busca temporariamente indisponível.'));};document.head.append(s);
      });
      loading=script('data/search.js').then(()=>script('assets/search.js')).then(()=>g.LocalSearch).catch(e=>{loading=undefined;throw e});
    }
    return loading;
  }
  g.loadPortalSearch=loadSearch;
  const home=document.getElementById('home-search');if(home){home.addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('home-query').value.trim();if(q.length>=3&&!Portal.openQuery(q))document.getElementById('home-search-status').textContent='Não foi possível transferir a consulta. Use o campo de pesquisa global.';});}

  const form=document.getElementById('search-form'),input=document.getElementById('query'),pop=document.getElementById('suggest-pop'),list=document.getElementById('suggest-list'),status=document.getElementById('suggest-status');
  if(!form||!input||!pop||!list||!status)return;
  const msg=document.getElementById('suggest-message'),title=document.getElementById('suggest-title');
  form.hidden=false;document.getElementById('search-fallback').hidden=true;
  const strip=x=>x.trim(),valid=x=>(x.match(/[\p{L}\p{N}]/gu)||[]).length>=3,maxChars=720,suggestChars=112;
  const lengthMessage='O limite é de 720 caracteres. Nada foi cortado. Abra o editor de pesquisa para dividir o texto.';
  const closedAria=()=>{input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');};
  function message(text){
    title.hidden=true;list.hidden=true;msg.hidden=false;msg.textContent=text;
    pop.hidden=false;closedAria();status.textContent=text;
  }
  let timer,epoch=0,rows=[],active=-1,composing=false;
  const options=document.getElementById('search-options'),optionsToggle=document.getElementById('search-options-toggle'),wrap=form.closest('.search-wrap');
  const optionsOpen=()=>options&&!options.hidden;
  function closeOptions(restore=false){if(!options||!optionsToggle)return;options.hidden=true;optionsToggle.setAttribute('aria-expanded','false');if(restore)optionsToggle.focus({preventScroll:true});}
  if(options&&optionsToggle){
    optionsToggle.addEventListener('click',()=>{if(optionsOpen()){closeOptions(true);return;}close();options.hidden=false;optionsToggle.setAttribute('aria-expanded','true');});
    document.getElementById('search-options-close').onclick=()=>closeOptions(true);
    document.getElementById('search-free-mode').onclick=()=>{closeOptions();input.focus({preventScroll:true});};
    document.getElementById('header-long-form').addEventListener('submit',e=>{e.preventDefault();const value=document.getElementById('header-long-query').value;if(Portal.openQuery(value))closeOptions();else document.getElementById('header-long-status').textContent='Não foi possível transferir a pergunta. Use o editor de pesquisa.';});
    const gd=document.getElementById('header-guided-study'),obj=document.getElementById('header-guided-object'),act=document.getElementById('header-guided-action'),gf=document.getElementById('header-guided-form'),gs=document.getElementById('header-guided-status'),gr=document.getElementById('header-guided-result');
    let catalogPromise,units=[];const names={marca:'Marcas',software:'Software',autoral:'Direitos autorais',patente:'Patentes',lgpd:'LGPD'};
    const opt=(value,label)=>new Option(label,value);
    function actions(){act.replaceChildren(...units.filter(u=>u.object===obj.value).map(u=>opt(u.action,u.title)));gr.replaceChildren();}
    async function prepare(){if(units.length)return;gs.textContent='Carregando consulta guiada…';try{
      if(!g.GUIDED_UNITS){catalogPromise??=new Promise((ok,fail)=>{const s=document.createElement('script');s.src=Portal.href('data/guided-units.js');s.onload=ok;s.onerror=()=>{s.remove();fail(Error('Catálogo indisponível'));};document.head.append(s);}).catch(e=>{catalogPromise=undefined;throw e;});await catalogPromise;}
      units=g.GUIDED_UNITS.units;obj.replaceChildren(...Object.keys(names).filter(o=>units.some(u=>u.object===o)).map(o=>opt(o,names[o])));actions();gf.querySelector('[type=submit]').disabled=false;gs.textContent='';
    }catch{gs.textContent='A consulta guiada não carregou. Feche e abra novamente ou use a página completa.';}}
    gd.addEventListener('toggle',()=>{if(gd.open)prepare();});obj.addEventListener('change',actions);act.addEventListener('change',()=>gr.replaceChildren());
    gf.addEventListener('submit',e=>{e.preventDefault();const u=units.find(u=>u.object===obj.value&&u.action===act.value);if(!u)return;
      // Public catalog identifiers only; no free-text or personal information in URLs.
      const a=document.createElement('a');a.href=Portal.href('busca/index.html?guided='+encodeURIComponent(u.id)+'#guided-study');a.textContent='Ler: '+u.title;gr.replaceChildren(a);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&optionsOpen()&&wrap.contains(e.target)){e.preventDefault();closeOptions(true);}});
    document.addEventListener('pointerdown',e=>{if(optionsOpen()&&!wrap.contains(e.target))closeOptions();});
    document.addEventListener('focusin',e=>{if(optionsOpen()&&!wrap.contains(e.target))closeOptions();});
  }

  input.setAttribute('role','combobox');
  input.setAttribute('aria-autocomplete','list');
  input.setAttribute('aria-controls','suggest-list');
  input.setAttribute('aria-expanded','false');
  if(document.body.dataset.kind==='search'){
    const incoming=new URLSearchParams(location.hash.slice(1)).get('q')||'';
    if(incoming.length<=4000)input.value=incoming;
  }
  function close(){
    clearTimeout(timer);epoch++;
    pop.hidden=true;list.hidden=true;msg.hidden=true;list.textContent='';rows=[];active=-1;
    closedAria();status.textContent='';
  }
  function show(records){
    list.textContent='';active=-1;input.removeAttribute('aria-activedescendant');
    rows=records.map((r,i)=>{
      const a=document.createElement('a');
      a.id='suggest-'+i;a.href=Portal.result(r.id);a.className='suggest-row';a.setAttribute('role','option');a.setAttribute('aria-selected','false');a.tabIndex=-1;
      const t=document.createElement('span'),k=document.createElement('small');t.textContent=r.title;k.textContent=r.page||r.category;
      a.append(t,k,Portal.svg('arrow'));list.append(a);return a;
    });
    if(!rows.length){message('Nenhuma correspondência. Tente outra palavra.');return;}
    msg.hidden=true;title.hidden=false;list.hidden=false;pop.hidden=false;input.setAttribute('aria-expanded','true');
    status.textContent=rows.length===1?'1 sugestão. Use as setas para escolher.':rows.length+' sugestões. Use as setas para escolher.';
  }
  function update(now=false){
    closeOptions();clearTimeout(timer);
    const q=strip(input.value),e=++epoch;
    if(composing){close();return;}
    if(q.length>maxChars){close();message(lengthMessage);return;}
    if(!valid(q)){close();return;}
    if(q.length>suggestChars){close();message(q.length+' de '+maxChars+' caracteres. Pressione Enter para pesquisar todas as partes da pergunta.');return;}
    // Old suggestions must never be keyboard-selectable for a newer query.
    pop.hidden=true;rows=[];active=-1;closedAria();
    async function go(){
      const direct=g.LawFinder?.find(q)||[];
      if(direct.length&&g.LawFinder?.direct(q)&&epoch===e&&document.activeElement===input){show(direct);return;}
      if(!g.LocalSearch&&epoch===e&&document.activeElement===input)message('Carregando a busca local…');
      try{
        const engine=await loadSearch();
        if(epoch!==e||document.activeElement!==input)return;
        const found=engine.suggest?engine.suggest(q):engine.search(q);const seen=new Set();show([...found,...direct].filter(r=>!seen.has(r.id)&&seen.add(r.id)).slice(0,10));
      }catch{if(epoch===e&&document.activeElement===input){if(direct.length)show(direct);else message('A busca não carregou. Tente novamente ou consulte os temas no menu.');}}
    }
    if(now)go();else timer=setTimeout(go,110);
  }
  input.addEventListener('focus',()=>{closeOptions();if(valid(strip(input.value)))update(true);});
  input.addEventListener('input',()=>{input.setCustomValidity('');update();});
  input.addEventListener('compositionstart',()=>{composing=true;close();});
  input.addEventListener('compositionend',()=>{composing=false;update();});
  input.addEventListener('keydown',e=>{
    if(e.isComposing||composing)return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key==='Tab'){close();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      if(!rows.length){if(pop.hidden&&valid(strip(input.value))){e.preventDefault();update(true);}return;}
      e.preventDefault();
      if(active>=0)rows[active].setAttribute('aria-selected','false');
      active=active<0?(e.key==='ArrowDown'?0:rows.length-1):(active+(e.key==='ArrowDown'?1:rows.length-1))%rows.length;
      const row=rows[active];row.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',row.id);const rr=row.getBoundingClientRect(),lr=list.getBoundingClientRect();if(rr.bottom>lr.bottom)list.scrollTop+=rr.bottom-lr.bottom;else if(rr.top<lr.top)list.scrollTop-=lr.top-rr.top;return;
    }
    if(e.key==='Enter'&&active>=0&&rows[active]){e.preventDefault();rows[active].click();}
  });
  form.addEventListener('submit',e=>{
    if(input.value.length>maxChars){
      e.preventDefault();
      const raw=input.value;close();
      if(raw.length<=4000&&Portal.openQuery(raw))return;
      input.setCustomValidity(lengthMessage+' O texto não será transferido nesta aba; copie trechos menores para o editor.');input.reportValidity();return;
    }
    if(!valid(strip(input.value))){e.preventDefault();input.setCustomValidity('Digite pelo menos três letras ou números.');input.reportValidity();return;}
    e.preventDefault();const q=input.value;close();
    if(!Portal.openQuery(q))message('A transferência local está desativada neste navegador. Abra a página Pesquisa e use Editar pergunta ali; a consulta não foi salva.');
  });
  document.getElementById('search-all')?.addEventListener('click',()=>{const q=input.value.trim();if(valid(q)&&q.length<=4000)Portal.openQuery(q);});
  document.getElementById('search-ask-ai')?.addEventListener('click',()=>{const q=input.value.trim();if(q.length<3||q.length>720){message('Para perguntar à IA, use de 3 a 720 caracteres.');return;}try{sessionStorage.setItem('lei-direta:pergunta-ia',JSON.stringify({text:q,until:Date.now()+300000}));}catch{message('Não foi possível transferir a pergunta. Abra o assistente pelo menu.');return;}location.assign(Portal.href('assistente/index.html'));});
  // Keep pointer activation available before the focus leaves the textbox.
  list.addEventListener('mousedown',e=>{if(e.target.closest('a'))e.preventDefault();});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.search-wrap'))close();});
  document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))close();});
  addEventListener('pagehide',()=>{close();closeOptions();});
})(window);
