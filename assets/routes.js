(function(g){
  'use strict';
  const base=new URL(document.querySelector('meta[name="site-base"]').content,location.href);
  const href=(path='index.html')=>new URL(path,base).href;
  function route(id){
    id=String(id??'').replace(/^#/,''); const [key,...params]=id.split('/');
    const [p,s]=params;
    const safe=t=>/^[a-z0-9-]+$/.test(t??'');
    if(key==='inicio'||!key)return href();
    if((key==='biblioteca'||key==='temas')&&params.every(safe)&&params.length<=2)return href('temas/'+(params.length?params.join('/')+'/':'')+'index.html');
    if(key==='legislacao'&&params.every(t=>/^[a-z0-9_-]+$/.test(t??''))&&params.length<=2)return href('legislacao/'+(p?p+'/':'')+'index.html'+(s?'?art='+s:''));
    if(key==='glossario'&&(!p||/^\d+$/.test(p)))return href('glossario/'+(p?p+'/':'')+'index.html');
    if(key==='ferramentas'&&params.every(safe)&&params.length<=1)return href('ferramentas/'+(p?p+'/':'')+'index.html');
    if(key==='espaco'||key==='sobre')return href(key+'/index.html');
    if(key==='busca'){
      let q=params.join('/');
      try{q=decodeURIComponent(q)}catch{}
      return query(q);
    }
    return href();
  }
  function result(id){
    const term=/^glossario\/(\d+)$/.exec(id);if(term)return href('glossario/index.html#termo-'+term[1]);
    const section=/^trechos\/([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(id);
    if(section)return route('biblioteca/'+section[1]+'/'+section[2])+'#'+section[3];
    return route(id.startsWith('glossario/')||id.startsWith('ferramentas/')||id.startsWith('legislacao/')?id:'biblioteca/'+id);
  }
  function query(q){const u=new URL('busca/index.html',base);u.hash=new URLSearchParams({q:String(q)}).toString();return u.href;}
  // A submitted query is transferred between local documents once, not recorded in the URL or personal workspace.
  const pendingQuery='lei-direta:pesquisa-pendente', returnQuery='lei-direta:pesquisa-voltar';
  const searchPage=()=>href('busca/index.html');
  function queryTransfer(key,payload){
    try{
      if(payload===undefined){
        const raw=g.sessionStorage.getItem(key);
        g.sessionStorage.removeItem(key);
        if(!raw)return null;
        const data=JSON.parse(raw);
        if(!(data.until>=Date.now()&&typeof data.text==='string'&&data.text.length<=4000))return null;
        const review=Array.isArray(data.review)&&data.review.length<=8&&data.review.every(x=>x&&typeof x.text==='string'&&
          x.text.length<=720&&(x.context===undefined||typeof x.context==='string'&&x.context.length<=720))?data.review:null;
        return {text:data.text,review};
      }
      if(typeof payload.text!=='string'||payload.text.length>4000)return false;
      g.sessionStorage.setItem(key,JSON.stringify({...payload,until:Date.now()+300000}));
      return true;
    }catch{return payload===undefined?null:false;}
  }
  function openQuery(text){
    if(document.body.dataset.kind==='search'){
      g.dispatchEvent(new CustomEvent('lei-query',{detail:{text}}));return true;
    }
    if(!queryTransfer(pendingQuery,{text}))return false;
    location.assign(searchPage());return true;
  }
  function takeQuery(){
    const p=new URLSearchParams(location.hash.slice(1)),legacy=p.get('q');
    if(legacy!==null){
      const clean=new URL(location.href);p.delete('q');clean.hash=p.toString();
      try{history.replaceState(null,'',clean);}catch{}
      return {text:legacy};
    }
    if(p.has('retomar')){
      try{history.replaceState(null,'',searchPage());}catch{}
      return queryTransfer(returnQuery);
    }
    return queryTransfer(pendingQuery)||(
      g.performance?.getEntriesByType('navigation')[0]?.type==='back_forward'?queryTransfer(returnQuery):null
    );
  }
  function clearQuery(){try{g.sessionStorage.removeItem(pendingQuery);g.sessionStorage.removeItem(returnQuery);}catch{}}
  const holdQuery=(text,review)=>queryTransfer(returnQuery,{text,review});
  function svg(id){
    const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
    n.classList.add('i');n.setAttribute('viewBox','0 0 16 16');n.setAttribute('aria-hidden','true');n.setAttribute('focusable','false');
    const u=document.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href',href('assets/icons.svg#'+id));n.append(u);return n;
  }
  g.Portal=Object.freeze({base,href,route,result,query,openQuery,takeQuery,holdQuery,clearQuery,searchPage,svg});
})(window);
