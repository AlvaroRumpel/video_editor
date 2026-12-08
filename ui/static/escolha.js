// Tela de escolha: pedido esperando resposta com mídia e/ou opções vira um painel grande no topo da Visão
// (comparar lado a lado e responder ali). Dados: S.proj.queue; mídia via anexos do pedido + citada no texto.
let escolhaKey = null;

function pedidoEscolha() {
  const fila = ((S.proj && S.proj.queue) || []).filter(e => e.status === 'waiting_reply' && !e.folha).sort((a, b) => a.id - b.id);
  for (const e of fila) {
    const anexos = (e.anexos || []).concat(anexosDoTexto(e.resultado, S.pid, e.anexos));
    const opcoes = Array.isArray(e.opcoes) ? e.opcoes : [];
    if (anexos.length || opcoes.length) return { e, anexos, opcoes };
  }
  return null;
}

function renderEscolha() {
  const box = el('visao-escolha');
  const p = pedidoEscolha();
  const key = p ? JSON.stringify([S.pid, p.e.id, p.e.resultado, p.anexos, p.opcoes]) : null;
  if (key === escolhaKey) return;   // nada mudou: não reinicia mídia tocando nem apaga rascunho
  escolhaKey = key;
  if (!p) { box.innerHTML = ''; box.hidden = true; return; }
  const { e, anexos, opcoes } = p;
  const itens = anexos.map(a => ({ url: mediaUrl(a.path, S.pid), tipo: tipoMidia(a.path), legenda: a.legenda || a.path, citado: !!a.citado }));
  const casada = opcoes.length === itens.length && itens.length > 0;   // uma opção por anexo: botão embaixo de cada um
  const btn = o => `<button class="esc-opcao" data-texto="${escapeHtml(o)}">${escapeHtml(o)}</button>`;
  const cards = itens.map((it, i) => {
    const url = escapeHtml(it.url);
    const m = it.tipo === 'video' ? `<video controls preload="metadata" src="${url}"></video>`
      : it.tipo === 'audio' ? `<audio controls preload="metadata" src="${url}"></audio>`
      : `<img src="${url}" alt="" data-i="${i}" title="clique para ampliar">`;
    return `<figure class="esc-card esc-${it.tipo}${it.citado ? ' citado' : ''}">${m}<figcaption>${escapeHtml(it.legenda)}</figcaption>${casada ? btn(opcoes[i]) : ''}</figure>`;
  }).join('');
  box.hidden = false;
  box.innerHTML = `<div class="esc" data-qid="${e.id}">
      <div class="esc-head"><span class="esc-tag">sua escolha</span><span class="esc-titulo">${escapeHtml((e.text || '').replace(/\s*\(aberto pelo claude\)\s*/i, ' ').trim())}</span></div>
      ${e.resultado ? `<div class="esc-pergunta">${escapeHtml(e.resultado)}</div>` : ''}
      ${cards ? `<div class="esc-grade n${Math.min(itens.length, 4)}">${cards}</div>` : ''}
      ${!casada && opcoes.length ? `<div class="esc-opcoes">${opcoes.map(btn).join('')}</div>` : ''}
      <div class="esc-livre"><textarea class="esc-input" rows="1" placeholder="ou escreva outra resposta... (Enter envia)"></textarea><button class="esc-send">Enviar</button></div>
    </div>`;
  box._itens = itens;
}

function enviaEscolha(texto) {
  const box = el('visao-escolha'), esc = box.querySelector('.esc');
  if (!esc || !texto) return;
  box.querySelectorAll('button').forEach(b => { b.disabled = true; });
  sendReply(+esc.dataset.qid, texto, 'proj').catch(err => {
    console.warn(err);
    box.querySelectorAll('button').forEach(b => { b.disabled = false; });
  });
}

el('visao-escolha').addEventListener('click', ev => {
  const box = el('visao-escolha');
  const o = ev.target.closest('.esc-opcao');
  if (o) return enviaEscolha(o.dataset.texto);
  if (ev.target.closest('.esc-send')) return enviaEscolha(box.querySelector('.esc-input').value.trim());
  const img = ev.target.closest('.esc-card img');
  if (img) openLightbox(box._itens, +img.dataset.i);
});
el('visao-escolha').addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && !ev.ctrlKey && !ev.shiftKey && ev.target.classList.contains('esc-input')) {
    ev.preventDefault(); enviaEscolha(ev.target.value.trim());
  }
});
el('visao-escolha').addEventListener('error', ev => {   // arquivo citado que não existe: tira o cartão
  const f = ev.target.closest && ev.target.closest('.esc-card.citado');
  if (f && ['IMG', 'VIDEO', 'AUDIO'].includes(ev.target.tagName)) f.remove();
}, true);
