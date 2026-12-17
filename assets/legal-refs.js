/* Shared reference policy. Parity tested against tools/legal_refs.py. */
(function(g){
 'use strict';
 function clean(u){
   if(typeof u!=='string')return null;
   try {
     const x=new URL(u);
     return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&/\.(?:gov|jus|leg)\.br$/.test(x.hostname)?x.href:null;
   }catch{return null;}
 }
 function resolve(k,r){
   const id=r?.source;
   if(typeof id!=='string'||!/^[a-z][a-z0-9_]*$/.test(id)||!Object.hasOwn(k.sources,id))return null;
   const source=k.sources[id],canonicalURL=clean(source.url);
   if(!canonicalURL)return null;
   const article=String(r.article??'').toLowerCase();
   if(article&&!/^\d+(?:-[a-z])?$/.test(article))return null;
   const f='art'+article, catalog=article&&source.anchors?.includes(f),historical=article&&source.article_anchors?.includes(f);
   const link=(u,f)=>u.split('#',1)[0]+'#'+f;
   const articleURL=historical&&clean(source.article_url)?link(clean(source.article_url),f):null;
   const url=catalog?link(canonicalURL,f):canonicalURL;
   const reader=article&&k.localArticles?.[id]?.includes(article)?'legislacao/'+id+'/index.html?art='+article:null;
   const anchorState=catalog?'catalogo':articleURL?'historico':article?'sem-ancora':'fonte';
   const observation=k.sourceReview?.[id], state=observation?.state||observation;
   const warning=state==='changed'?'Fonte alterada desde a captura; síntese em revisão.':articleURL&&!catalog?'A âncora cadastrada está no texto com histórico. Confira a redação compilada.':article&&!catalog?'Sem âncora cadastrada no texto oficial. Procure o número do artigo na página da fonte.':'';
   return {url,canonicalURL,articleURL,reader,label:source.title+(article?' · art. '+article:''),anchorState,warning};
 }
 g.LegalRefs=Object.freeze({resolve});
})(globalThis);
