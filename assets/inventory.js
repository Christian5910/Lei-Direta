/* Records stay on the device; this tool never determines legal clearance. */
(function (g) {
  'use strict';
  const LIMIT = 300;
  const labels = Object.freeze({link:'Link comum', embed:'Recurso incorporado', copy:'Cópia ou distribuição'});
  function normalize(row) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Registro inválido.');
    const {id, title, mode, source, basis, evidence} = row;
    const fields = [[id,80],[title,160],[source,1000],[basis,160],[evidence,700]];
    if (!fields.every(([v,n])=>typeof v==='string' && v.length<=n) || !id || !title.trim() ||
        typeof mode!=='string' || !Object.prototype.hasOwnProperty.call(labels,mode)) throw Error('Registro inválido.');
    let url = '';
    if (source.trim()) {
      try {
        const parsed = new URL(source.trim());
        if (!['http:','https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw Error();
        url = parsed.href;
        if (url.length>1000) throw Error();
      } catch { throw Error('Use um endereço HTTP ou HTTPS sem credenciais.'); }
    }
    return {id,title:title.trim(),mode,source:url,basis:basis.trim(),evidence:evidence.trim()};
  }
  function parse(raw) {
    if (typeof raw!=='string' || raw.length>850000) throw Error('Arquivo grande demais.');
    let data;
    try { data=JSON.parse(raw); } catch { throw Error('O arquivo não contém JSON válido.'); }
    if (!data || data.format!=='biblioteca-acervo' || data.version!==1 ||
        !Array.isArray(data.records) || data.records.length>LIMIT) throw Error('Arquivo incompatível.');
    return data.records.map(normalize);
  }
  function merge(current, incoming) {
    const rows = [...current], ids = new Set(rows.map(r=>r.id));
    for (const r of incoming) {
      if (ids.has(r.id)) continue;
      if (rows.length>=LIMIT) throw Error('A importação ultrapassaria o limite de 300 registros.');
      rows.push(r);
      ids.add(r.id);
    }
    return rows;
  }
  function nextCheck(r) {
    if (r.mode==='link') return 'Confira se a origem é oficial ou autorizada. Se também mostrar ou copiar o arquivo, registre esse uso separadamente.';
    if (r.mode==='embed') return 'Confira as condições do player e quais informações chegam ao serviço na visita ou no clique.';
    return 'Confira se a permissão cobre a cópia, que crédito deve aparecer e se o arquivo será entregue no pacote ou no cache offline.';
  }
  function mount(root, {esc, external, store, toast, download}) {
    const key='asset-register';
    function loadRecords() {
      const rows=store.get(key,[]);
      return Array.isArray(rows) ? rows.slice(0,LIMIT).flatMap(r=>{try{return [normalize(r)];}catch{return [];}}) : [];
    }
    let records=loadRecords();
    let editing=null;
    root.innerHTML=`<div class="layout"><aside class="toc"><p class="eyebrow">Antes de publicar</p><a href="${esc(g.Portal?.route('biblioteca/direitos-autorais/catalogo')||'../../index.html')}">Entenda o inventário</a><a href="${esc(g.Portal?.route('biblioteca/lgpd/cookies')||'../../index.html')}">Recursos de terceiros e dados</a><a href="${esc(g.Portal?.route('ferramentas/casos')||'../../index.html')}">Voltar ao estudo de casos</a></aside>
      <div><form class="card" id="asset-form"><h2 id="asset-heading">Adicionar material</h2><p>Informe o material e como ele entra na página. Uma capa e um trailer do mesmo título podem ter permissões diferentes; crie um registro para cada um.</p>
        <div class="fieldgrid"><div><label for="asset-title">Material ou arquivo</label><input id="asset-title" required maxlength="160" aria-describedby="asset-error" placeholder="Ex.: capa que ilustra uma ficha"></div>
        <div><label for="asset-mode">Como entra na página?</label><select id="asset-mode">${Object.entries(labels).map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('')}</select></div></div>
        <label for="asset-source">Endereço da origem (opcional)</label><input id="asset-source" type="url" maxlength="1000" aria-describedby="asset-error" placeholder="https://…">
        <label for="asset-basis">Licença ou outra permissão (opcional)</label><input id="asset-basis" maxlength="160" placeholder="Não preencha se estiver em dúvida">
        <label for="asset-evidence">Prova, condições e data da verificação (opcional)</label><textarea id="asset-evidence" maxlength="700" rows="3"></textarea>
        <p class="muted">O formulário guarda suas notas; ele não testa a licença ou baixa o material. Não inclua dados pessoais nem segredos.</p>
        <div class="toolbar"><button type="submit" class="primary" id="asset-save">Adicionar</button><button type="button" id="asset-cancel" hidden>Cancelar edição</button></div>
        <p class="field-error" role="alert" id="asset-error"></p>
      </form>
      <div class="sectionhead"><h2>Materiais registrados</h2></div><div class="toolbar"><button id="asset-export">Exportar inventário</button><button id="asset-import">Importar inventário</button><input id="asset-file" type="file" accept=".json,application/json" hidden></div>
      <p class="muted">Os registros ficam neste navegador. Guarde o JSON se quiser levar a lista a outro dispositivo. A importação mantém os registros locais já existentes.</p>
      <p class="field-error" id="asset-import-error" role="alert"></p><p id="asset-count" class="muted" aria-live="polite"></p><div id="asset-list"></div></div></div>`;
    const $=q=>root.querySelector('#asset-'+q);
    const form=$('form');
    const fields=['title','mode','source','basis','evidence'];
    const error=e=>{$('error').textContent=e?.message||'Não foi possível concluir.';};
    function clearError(){
      $('error').textContent='';
      for(const f of ['title','source']) $(f).removeAttribute('aria-invalid');
    }
    function fieldError(field,message){
      $(field).setAttribute('aria-invalid','true');
      error(Error(message));
      $(field).focus();
    }
    function persist(next) {
      if (!store.set(key,next)) throw Error('Não foi possível gravar neste navegador. Sua lista local não mudou.');
      records=next;
    }
    function reset() {
      editing=null;
      form.reset();
      $('heading').textContent='Adicionar material';
      $('save').textContent='Adicionar';
      $('cancel').hidden=true;
      clearError();
    }
    function draw() {
      const pending=records.filter(r=>r.mode==='copy' && (!r.basis || !r.evidence)).length;
      $('count').textContent=`${records.length} ${records.length===1?'registro':'registros'} · ${pending} ${pending===1?'cópia sem base ou prova anotada':'cópias sem base ou prova anotada'}.`;
      $('export').disabled=!records.length;
      $('list').innerHTML=records.map((r,i)=>`<article class="result"><p class="eyebrow">${esc(labels[r.mode])}</p><h3>${esc(r.title)}</h3>
        <p>${esc(nextCheck(r))}</p>${r.source?`<p>${external(r.source,'Abrir origem')}</p>`:''}
        ${r.basis?`<p><strong>Base informada:</strong> ${esc(r.basis)}</p>`:''}
        ${r.evidence?`<p><strong>Condições ou comprovante:</strong> ${esc(r.evidence)}</p>`:''}
        <div class="toolbar"><button data-edit="${i}" aria-label="Editar: ${esc(r.title)}">Editar</button><button data-remove="${i}" aria-label="Excluir: ${esc(r.title)}">Excluir</button></div></article>`).join('')||'<p>Nenhum material registrado.</p>';
      $('list').querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>{
        const row=records[Number(button.dataset.edit)]; editing=row.id;
        for(const f of fields) $(f).value=row[f];
        $('heading').textContent='Editar material'; $('save').textContent='Salvar alterações';
        $('cancel').hidden=false; clearError(); $('title').focus({preventScroll:true});
      });
      $('list').querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{
        const row=records[Number(button.dataset.remove)];
        if(!confirm('Excluir este registro do inventário local?')) return;
        try {
          persist(loadRecords().filter(r=>r.id!==row.id));
          if(editing===row.id) reset();
          draw(); $('title').focus({preventScroll:true}); toast('Registro removido.');
        } catch(e) {error(e);}
      });
    }
    form.onsubmit=e=>{
      e.preventDefault();
      clearError();
      if(!$('title').value.trim()){ fieldError('title','Informe o nome do material.');return; }
      if($('source').value.trim()){
        try {
          const u=new URL($('source').value.trim());
          if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>1000)throw Error();
        }catch{
          fieldError('source','Use um endereço HTTP ou HTTPS sem credenciais, de até 1.000 caracteres.');return;
        }
      }
      const id=editing??(globalThis.crypto?.randomUUID?.()??`asset-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      try {
        const row=normalize({id,...Object.fromEntries(fields.map(f=>[f,$(f).value]))});
        const latest=loadRecords();
        if(editing&&!latest.some(r=>r.id===editing))throw Error('O registro foi removido em outra aba. Cancele a edição e adicione novamente.');
        const next=editing ? latest.map(r=>r.id===editing?row:r) : merge(latest,[row]);
        persist(next); reset(); draw(); $('title').focus({preventScroll:true}); toast('Registro salvo neste navegador.');
      } catch(err) {error(err);}
    };
    for(const f of ['title','source']) $(f).addEventListener('input',()=>{if($(f).hasAttribute('aria-invalid'))clearError();});
    $('cancel').onclick=()=>{reset();$('title').focus({preventScroll:true});};
    $('export').onclick=()=>download('inventario-do-acervo.json',JSON.stringify({format:'biblioteca-acervo',version:1,records:loadRecords()},null,2),'application/json');
    $('import').onclick=()=>{$('import-error').textContent='';$('file').click();};
    $('file').onchange=async e=>{
      $('import-error').textContent='';
      try {
        const f=e.target.files[0]; if(!f) return;
        if (f.size>2500000) throw Error('Arquivo grande demais.');
        const input=parse(await f.text());
        if(!root.isConnected&&root.isConnected!==undefined)return;
        const latest=loadRecords(),next=merge(latest,input);
        const added=next.length-latest.length;
        persist(next); draw(); toast(`${added} registro(s) incluído(s). Os existentes foram mantidos.`);
      } catch(err) {$('import-error').textContent=err?.message||'Não foi possível importar.';}
      finally {e.target.value='';}
    };
    g.addEventListener?.('storage',e=>{
      if(e.key==='bd:'+key||e.key===null){records=loadRecords();draw();}
    });
    draw();
  }
  g.RightsInventory = Object.freeze({LIMIT,labels,normalize,parse,merge,nextCheck,mount});
})(globalThis);
