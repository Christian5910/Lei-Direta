/* Educational operation inventory. No real personal data is necessary. */
(function(g){
  'use strict';
  const inputs=[
    ['title','Atividade','Ex.: responder a dúvidas do curso'],
    ['purpose','Finalidade','Ex.: responder à pergunta e indicar o material solicitado'],
    ['classes','Categorias de dados','Ex.: endereço de e-mail e assunto da solicitação'],
    ['recipients','Onde fica e quem recebe?','Ex.: caixa de suporte e serviço de hospedagem'],
    ['retention','Até quando guardar e como descartar?','Ex.: revisar depois de encerrar o atendimento'],
    ['basis','Base legal a confirmar','Deixe em branco se ainda não verificou'],
    ['safeguards','Medidas de proteção e pendências','Ex.: acesso restrito; conferir transferência internacional']
  ];
  function mount(root,{K,store,esc,toast,download,ref}){
    const W=g.RightsWorkspace;
    root.innerHTML=`<div class="layout"><aside class="toc"><p class="eyebrow">Para conferir</p><a href="${esc(g.Portal?.route('biblioteca/lgpd/registro-operacoes')||'../../index.html')}">Registro de operações</a><a href="${esc(g.Portal?.route('biblioteca/lgpd/base-legal')||'../../index.html')}">Bases legais</a><a href="${esc(g.Portal?.route('biblioteca/lgpd/retencao')||'../../index.html')}">Retenção e exclusão</a><a href="${esc(g.Portal?.route('biblioteca/lgpd/transferencia')||'../../index.html')}">Transferência internacional</a></aside>
    <div><div class="notice">Descreva a atividade usando categorias como “e-mail de contato”, sem nomes, senhas ou cadastros reais. O mapa ajuda a preparar o registro de operações. Não substitui o relatório de impacto nem valida uma base legal. ${ref({source:'lgpd',article:'37'})}</div>
    <form class="card" id="flow-form"><h2 id="flow-heading">Adicionar operação</h2><p>Se o mesmo e-mail confirma uma inscrição e envia propaganda, abra duas operações. Cada uso precisa de justificativa e prazo próprios. Atividade e finalidade são obrigatórias.</p>${inputs.map(([k,t,p],i)=>`<label for="flow-${k}">${t}</label><input id="flow-${k}" maxlength="${W.flowFields[k]}" placeholder="${p}" ${i<2?'required aria-describedby="flow-error"':''}>`).join('')}
    <div class="toolbar"><button class="primary" type="submit">Salvar operação</button><button id="flow-cancel" type="button" hidden>Cancelar edição</button></div>
    <p class="field-error" id="flow-error" role="alert"></p></form><div class="sectionhead"><h2>Operações registradas</h2><a href="${esc(g.Portal?.route('espaco')||'../../index.html')}">Backup no Meu espaço</a></div><div id="flow-list"></div></div></div>`;
    const $=name=>root.querySelector('#flow-'+name);
    let editing=null;
    const requiredFields=['title','purpose'];
    function clearError(){$('error').textContent='';for(const field of requiredFields)$(field).removeAttribute('aria-invalid');}
    function reset(){$('form').reset();editing=null;$('heading').textContent='Adicionar operação';$('cancel').hidden=true;clearError();}
    function draw(){
      let rows;
      try{ rows=W.get(store,K).flows; }catch(e){$('error').textContent=e.message;return;}
      $('list').innerHTML=rows.map(d=>`<article class="result"><h3>${esc(d.title)}</h3><p>${esc(d.purpose)}</p>
        <dl class="data-fields">${inputs.slice(2).map(([k,label])=>`<dt>${label}</dt><dd>${esc(d[k]||'A confirmar')}</dd>`).join('')}</dl>
        <div class="toolbar"><button data-flow-edit="${esc(d.id)}" aria-label="Editar: ${esc(d.title)}">Editar</button><button data-flow-del="${esc(d.id)}" aria-label="Excluir: ${esc(d.title)}">Excluir</button></div></article>`).join('')||'<p>Nenhuma operação registrada.</p>';
      for(const button of $('list').querySelectorAll('[data-flow-edit]'))button.onclick=()=>{
        const d=rows.find(r=>r.id===button.dataset.flowEdit);editing=d.id;
        for(const [k] of inputs)$(k).value=d[k];
        $('heading').textContent='Editar operação';$('cancel').hidden=false;clearError();$('title').focus({preventScroll:true});
      };
      for(const button of $('list').querySelectorAll('[data-flow-del]'))button.onclick=()=>{
        if(!confirm('Excluir esta operação do mapa local?'))return;
        try{W.update(store,K,w=>({...w,flows:w.flows.filter(r=>r.id!==button.dataset.flowDel)}));if(editing===button.dataset.flowDel)reset();draw();$('title').focus({preventScroll:true});toast('Operação excluída.');}catch(e){$('error').textContent=e.message;}
      };
    }
    $('cancel').onclick=()=>{reset();$('title').focus({preventScroll:true});};
    for(const field of requiredFields)$(field).addEventListener('input',()=>{if($(field).hasAttribute('aria-invalid'))clearError();});
    $('form').onsubmit=e=>{
      e.preventDefault();
      clearError();
      const blank=requiredFields.find(k=>!$(k).value.trim());
      if(blank){
        $(blank).setAttribute('aria-invalid','true');
        $('error').textContent=blank==='title'?'Informe a atividade.':'Informe a finalidade.';
        $(blank).focus();return;
      }
      try{
        const row=W.flow({id:editing||W.allocate(),...Object.fromEntries(inputs.map(([k])=>[k,$(k).value]))});
        W.update(store,K,w=>{
          if(editing&&!w.flows.some(d=>d.id===editing))throw Error('Esta operação não existe mais. Cancele a edição para cadastrar novamente.');
          return {...w,flows:editing?w.flows.map(d=>d.id===editing?row:d):[...w.flows,row]};
        });
        reset();draw();$('title').focus({preventScroll:true});toast('Operação salva neste navegador.');
      }catch(e){$('error').textContent=e.message;}
    };
    draw();
  }
  g.RightsDataMap=Object.freeze({mount});
})(globalThis);
