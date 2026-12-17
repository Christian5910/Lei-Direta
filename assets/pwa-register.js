/* Model: platform install prompt when offered, Safari instructions otherwise. */
(function(){
 'use strict';
 const install=document.getElementById('install-btn'),iosTip=document.getElementById('install-ios'),status=document.getElementById('offline-state');
 if(!install||!iosTip||!status)return;
 const standalone=matchMedia('(display-mode: standalone)');
 let deferred=null;
 function active(){return standalone.matches||navigator.standalone===true;}
 function hide(){deferred=null;install.hidden=true;iosTip.hidden=true;}
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(location.protocol==='file:'){
   status.textContent='Consulta por arquivo. Para instalar e preparar o cache offline, use o servidor local.';
   return;
 }
 if(ios&&!active())iosTip.hidden=false;
 addEventListener('beforeinstallprompt',e=>{
   if(active())return;
   e.preventDefault();deferred=e;install.hidden=false;iosTip.hidden=true;
 });
 install.onclick=async()=>{
   if(!deferred)return;
   const event=deferred;deferred=null;install.hidden=true;
   try{await event.prompt();await event.userChoice;}catch{}
 };
 addEventListener('appinstalled',hide);
 standalone.addEventListener?.('change',()=>{if(active())hide()});
 if(!('serviceWorker' in navigator)){
   status.textContent='O cache offline não está disponível neste navegador ou endereço.';
   return;
 }
 let statusEpoch=0;
 function paint(reg){
   const controller=navigator.serviceWorker.controller;if(!controller)return;
   const epoch=++statusEpoch;
   const channel=new MessageChannel();
   const unknown='Não foi possível confirmar a cópia offline. Mantenha a conexão para garantir a consulta.';
   const timer=setTimeout(()=>{if(statusEpoch===epoch)status.textContent=unknown;channel.port1.close();},2400);
   channel.port1.onmessage=e=>{
     if(e.data?.type!=='OFFLINE_STATUS')return;
     clearTimeout(timer);channel.port1.close();
     if(epoch!==statusEpoch)return;
     status.textContent=e.data.complete
       ?'Páginas prontas para uso offline neste navegador.'+(reg?.waiting?' A atualização será aplicada quando todas as abas da Lei Direta forem fechadas.':'')
       :'A cópia offline está incompleta. Mantenha a conexão para garantir a consulta.';
   };
   try{controller.postMessage('OFFLINE_STATUS',[channel.port2]);}
   catch{clearTimeout(timer);channel.port1.close();if(statusEpoch===epoch)status.textContent=unknown;}
 }
 // Installations from before the MPA used sw.js. Both files are generated
 // from the same build; retaining that registration avoids a duplicate wait.
 function prepareOffline(){
 navigator.serviceWorker.getRegistration(Portal.base.href).then(existing=>{
   const script=(existing?.installing||existing?.waiting||existing?.active)?.scriptURL;
   if(existing?.scope===Portal.base.href&&script===Portal.href('sw.js'))return existing;
   return navigator.serviceWorker.register(Portal.href('service-worker.js'),{scope:Portal.base.pathname,updateViaCache:'none'});
 }).then(reg=>{
   const refresh=()=>paint(reg);
   navigator.serviceWorker.addEventListener('controllerchange',refresh);
   let pulse;
   addEventListener('pageshow',()=>{clearTimeout(pulse);pulse=setTimeout(refresh,150);});
   addEventListener('online',refresh);
   if(navigator.serviceWorker.controller)refresh();
   else status.textContent='Preparando as páginas para uso offline…';
   const check=()=>{reg.update().catch(()=>{});};
   setInterval(check,30*60*1000);
   function watch(worker){
     if(!worker)return;
     worker.addEventListener('statechange',()=>{
       if(worker.state==='redundant'&&!navigator.serviceWorker.controller)
         status.textContent='A cópia offline não ficou pronta. Mantenha o servidor ativo e recarregue para tentar de novo.';
       else if(worker.state==='installed'||worker.state==='activated')refresh();
     });
   }
   watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));
 }).catch(()=>{status.textContent='Não foi possível preparar o cache offline. Você ainda pode consultar com o servidor disponível.';});
 }
 const schedule=()=>{if('requestIdleCallback' in window)window.requestIdleCallback(prepareOffline,{timeout:3000});else setTimeout(prepareOffline,600);};
 if(document.readyState==='complete')schedule();else addEventListener('load',schedule,{once:true});
})();
