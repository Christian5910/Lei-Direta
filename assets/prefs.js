(function(){
  'use strict';
  const root=document.documentElement;
  const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('bd:'+key))??fallback}catch{return fallback}};
  const put=(key,value)=>{try{localStorage.setItem('bd:'+key,JSON.stringify(value))}catch{}};
  const c=matchMedia('(prefers-color-scheme: dark)');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function apply(){
    root.dataset.theme=get('theme',c.matches?'dark':'light')==='dark'?'dark':'light';
    root.dataset.contrast=String(get('contrast',false)===true);
  }
  apply();root.classList.add('js');
  function start(){
    const theme=document.querySelector('#theme'),contrast=document.querySelector('#contrast'),top=document.querySelector('#back-top');
    theme.hidden=contrast.hidden=false;
    function paint(){
      const dark=root.dataset.theme==='dark',high=root.dataset.contrast==='true';
      const t=theme.querySelector('span'),k=contrast.querySelector('span');
      theme.setAttribute('aria-pressed',String(dark));theme.setAttribute('aria-label','Tema escuro');
      t.textContent=dark?'Tema escuro':'Tema claro';
      theme.title=dark?'Ativar tema claro':'Ativar tema escuro';
      // One owner-approved yellow balance mark in all themes.
      theme.querySelector('use').setAttribute('href',Portal.href('assets/icons.svg#'+(dark?'moon':'sun')));
      contrast.setAttribute('aria-pressed',String(high));contrast.setAttribute('aria-label','Alto contraste');
      k.textContent=high?'Contraste alto':'Contraste';
      document.querySelector('meta[name=theme-color]').content=high?'#101810':'#123d2c';
    }
    theme.onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';put('theme',root.dataset.theme);paint()};
    contrast.onclick=()=>{root.dataset.contrast=String(root.dataset.contrast!=='true');put('contrast',root.dataset.contrast==='true');paint()};
    addEventListener('storage',e=>{if([null,'bd:theme','bd:contrast'].includes(e.key)){apply();paint();}});
    addEventListener('bd:preferences-cleared',()=>{apply();paint();});
    c.addEventListener?.('change',()=>{apply();paint();});
    let scheduled=false;
    const footer=document.querySelector('.site-footer');
    const scroll=()=>{
      scheduled=false;
      if(window.scrollY>48)root.classList.add('scrolled');
      else if(window.scrollY<16)root.classList.remove('scrolled');
      top.hidden=window.scrollY<340;
      const margin=14,edge=footer?.getBoundingClientRect().top??innerHeight;
      // Move upward only while approaching the footer; never float over its content.
      const lift=Math.max(0,innerHeight-edge);
      top.style.setProperty('--footer-lift',lift+'px');
      top.classList.toggle('ld-top-outside',edge<top.offsetHeight+margin*2);
    };
    const requestScroll=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(scroll);}};
    addEventListener('scroll',requestScroll,{passive:true});addEventListener('resize',requestScroll,{passive:true});
    if(footer&&'ResizeObserver'in window)new ResizeObserver(requestScroll).observe(footer);
    addEventListener('pageshow',scroll);
    top.onclick=()=>{
      document.querySelector('.identity').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'});
    };
    paint();scroll();
  }
  addEventListener('DOMContentLoaded',start,{once:true});
})();
