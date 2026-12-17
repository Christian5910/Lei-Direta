/* One-time migration for bookmarks created before the multipage release. */
(function(){
  'use strict';
  const {kind,item}=document.body.dataset;
  if(kind==='redirect'&&/^glossario\/\d+$/.test(item)){location.replace(Portal.route(item));return;}
  const h=location.hash.slice(1);
  if(kind==='home'&&/^(biblioteca|legislacao|glossario|ferramentas|espaco|sobre|busca)(\/|$)/.test(h))location.replace(Portal.route(h));
})();
