/* Source-linked task routes, notes, and workspace management. */
(function(g){
  'use strict';
  function localTitle(route,K){
    const [,id,section]=route.split('/');
    const p=K.pages.find(x=>x.id===id);
    return section?p?.title+' · '+p?.sections.find(x=>x.id===section)?.title:p?.title;
  }
  function mount(root,{K,store,esc,toast,download,openNote,resume}){
    const W=g.RightsWorkspace;
    const header=root.innerHTML;
    const $=q=>root.querySelector(q);
    function save(fn){
      try{W.update(store,K,fn);return true;}
      catch(e){$('#space-alert').textContent=e.message;return false;}
    }
    function draw(focusId){
      let state;
      try{state=W.get(store,K);}catch(e){
        root.innerHTML=header;
        const warning=document.createElement('p');
        warning.setAttribute('role','alert');warning.textContent=e.message+' Os dados não foram alterados.';
        root.append(warning);return;
      }
      const {saved,dossiers,notes,flows}=state;
      root.innerHTML=header+`<p class="muted">Exporte o backup antes de apagar dados do navegador ou mudar de dispositivo. Na importação, o site mantém o que já está salvo com o mesmo identificador.</p>
        <div class="toolbar"><button id="export-all">Exportar backup do Meu espaço</button><button id="import">Importar backup ou dossiê</button><input type="file" accept="application/json,.json" id="import-file" hidden></div>
        <p role="alert" id="space-alert"></p>
        <div class="ld-space-sections"><section class="ld-space-wide" aria-labelledby="space-dossiers"><h2 id="space-dossiers" tabindex="-1">Dossiês</h2>
        ${dossiers.map(d=>`<article class="result"><h3>${esc(d.name||'Meu projeto')}</h3><p>${esc(d.kind)} · ${d.taskProgress?d.taskProgress.length+' tarefa(s) marcada(s)':d.completed.length+' de 8 etapas na versão anterior'}${d.simulations?.length?' · '+d.simulations.length+' simulação(ões)':''}</p><button data-resume="${esc(d.id)}">Continuar</button> <button data-delete-case="${esc(d.id)}" aria-label="Excluir dossiê: ${esc(d.name||'Meu projeto')}">Excluir</button></article>`).join('')||`<p>Nenhum dossiê salvo. <a href="${esc(g.Portal?.route('ferramentas/casos')||'../ferramentas/casos/index.html')}">Monte um roteiro.</a></p>`}</section>
        <section aria-labelledby="space-saved"><h2 id="space-saved" tabindex="-1">Favoritos</h2>
        ${saved.map(p=>`<div class="result"><a href="${esc(g.Portal?.route(p) || '#'+p)}">${esc(localTitle(p,K))}</a> <button data-delete-save="${esc(p)}" aria-label="Remover favorito: ${esc(localTitle(p,K))}">Remover</button></div>`).join('')||'<p>Nenhum favorito.</p>'}</section>
        <section aria-labelledby="space-notes"><h2 id="space-notes" tabindex="-1">Anotações</h2>
        ${Object.entries(notes).map(([k,v])=>`<div class="result"><a href="${esc(g.Portal?.route('biblioteca/'+k) || '#biblioteca/'+k)}">${esc(localTitle('biblioteca/'+k,K))}</a><p class="note-text">${esc(v)}</p><button data-space-note="${esc(k)}">Editar anotação</button></div>`).join('')||'<p>Nenhuma anotação.</p>'}</section>
        <section><h2>Mapa de dados pessoais</h2><p>${flows.length} ${flows.length===1?'operação':'operações'} no backup. <a href="${esc(g.Portal?.route('ferramentas/mapa-dados')||'mapa-dados/index.html')}">Abrir mapa de dados</a>.</p>
        </section><section><h2>Inventário do acervo</h2><p>Link, incorporação e cópia são registrados em uma lista separada. <a href="${esc(g.Portal?.route('ferramentas/acervo')||'acervo/index.html')}">Abrir inventário e exportar a lista</a>.</p></section></div>
        <div class="toolbar"><button id="clear-all" type="button" aria-haspopup="dialog">Apagar dados locais</button></div>
        <dialog id="clear-dialog" aria-labelledby="clear-title"><form method="dialog">
          <h2 id="clear-title">Escolha o que apagar</h2>
          <p>Apagar neste navegador não apaga arquivos exportados. Backups JSON podem ser lidos sem senha.</p>
          <fieldset><legend>Dados deste endereço</legend>
           <label class="check"><input type="checkbox" id="clear-space">Favoritos, anotações, dossiês e mapa de dados</label>
           <label class="check"><input type="checkbox" id="clear-inventory">Inventário do acervo</label>
           <label class="check"><input type="checkbox" id="clear-preferences">Preferências de tema, contraste e autorização da IA</label>
          </fieldset>
          <p class="field-error" role="alert" id="clear-error"></p>
          <div class="toolbar"><button type="submit" value="cancel" autofocus>Cancelar</button><button type="submit" value="erase">Apagar os dados selecionados</button></div>
        </form></dialog>`;
      for(const b of root.querySelectorAll('[data-resume]'))b.onclick=()=>resume(dossiers.find(x=>x.id===b.dataset.resume));
      for(const b of root.querySelectorAll('[data-delete-case]'))b.onclick=()=>{
        if(confirm('Excluir este dossiê local?')&&save(w=>({...w,dossiers:w.dossiers.filter(x=>x.id!==b.dataset.deleteCase)}))){draw('space-dossiers');toast('Dossiê excluído.');}
      };
      for(const b of root.querySelectorAll('[data-delete-save]'))b.onclick=()=>{
        if(save(w=>({...w,saved:w.saved.filter(x=>x!==b.dataset.deleteSave)}))){draw('space-saved');toast('Favorito removido.');}
      };
      for(const b of root.querySelectorAll('[data-space-note]'))b.onclick=()=>openNote(b.dataset.spaceNote,()=>draw('space-notes'));
      $('#export-all').onclick=async()=>{
        try{download('meu-espaco.json',await W.seal(W.backup(W.get(store,K))),'application/json');}
        catch(e){$('#space-alert').textContent=e.message;}
      };
      const clear=$('#clear-dialog');
      $('#clear-all').onclick=()=>clear.showModal();
      clear.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        if(e.submitter?.value!=='erase'){clear.close();return;}
        const emptyError=$('#clear-error');
        const space=$('#clear-space').checked,inventory=$('#clear-inventory').checked,prefs=$('#clear-preferences').checked;
        if(!space&&!inventory&&!prefs){emptyError.textContent='Marque pelo menos um grupo para apagar.';$('#clear-space').focus({preventScroll:true});return;}
        let failures=[];
        function remove(keys){return keys.map(k=>store.remove(k)).every(Boolean);}
        if(space){
          // Erase the legacy aliases too, so they cannot repopulate an empty workspace.
          if(!remove(['saved','notes','dossiers','resume',...W.storageKeys]))failures.push('Meu espaço');
        }
        if(inventory&&!remove(['asset-register']))failures.push('Inventário');
        if(prefs){
          if(!remove(['theme','contrast','chat-consent-v1','chat-web-consent-v1']))failures.push('Preferências');
          else g.dispatchEvent(new Event('bd:preferences-cleared'));
        }
        clear.close();draw('clear-all');
        if(failures.length){$('#space-alert').textContent='Não confirmei a exclusão de: '+failures.join(', ')+'. Confira as permissões de armazenamento e tente de novo.';}
        else toast('Dados selecionados foram apagados.');
      };
      $('#import').onclick=()=>$('#import-file').click();
      $('#import-file').onchange=async e=>{
        const input=e.target,f=input.files[0];
        if(!f)return;
        try{
          if(f.size>W.MAX_BYTES)throw Error('O arquivo é grande demais.');
          const {validated:incoming,verified}=await W.parseVerified(await f.text(),K);
          if(!input.isConnected)return;
          if(save(current=>W.merge(current,incoming,K))){draw('import');toast(verified?'Backup importado. Integridade confirmada; registros locais mantidos.':'Backup importado sem selo. Os registros locais foram mantidos.');}
        }catch(e){if(input.isConnected)$('#space-alert').textContent=e.message;}
        finally{input.value='';}
      };
      if(focusId)$('#'+focusId)?.focus({preventScroll:true});
    }
    draw();
  }
  function openNote(key,{K,store,toast,after}){
    const W=g.RightsWorkspace,dialog=document.getElementById('note-dialog'),input=document.getElementById('note-value'),error=document.getElementById('note-error');
    try{input.value=W.get(store,K).notes[key]||'';}catch(e){toast(e.message);return;}
    error.textContent='';dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      if(e.submitter?.value!=='save'){dialog.close();return;}
      try{
        W.update(store,K,w=>{const notes={...w.notes};if(input.value.trim())notes[key]=input.value.trim();else delete notes[key];return {...w,notes};});
        dialog.close();after?.();toast(input.value.trim()?'Anotação salva.':'Anotação removida.');
      }catch(e){error.textContent=e.message;}
    };
    dialog.showModal();input.focus({preventScroll:true});
  }
  g.RightsPortfolio=Object.freeze({mount,openNote});
})(globalThis);
