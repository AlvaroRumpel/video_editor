// Conversa: no projeto, os pedidos dele em formato de chat; na biblioteca, caixa de entrada.
const CHAT_STATUS = { pending: 'na fila', executing: 'executando', waiting_reply: 'esperando você',
  done: 'feito', failed: 'falhou', cancelado: 'cancelado' };
const CLAUDE_ABRIU = /\s*\(aberto pelo claude\)\s*/i;
let chatKey = null, chatCtx = null, chatPinned = true, chatGrupos = [];

function renderActivity() {
  const a = S.activity || {};
  const box = el('activity-box');
  if (!box) return;
  const fresh = a.ts && (Date.now() - new Date(a.ts).getTime()) < 10 * 60 * 1000;
  box.hidden = !(a.atual && fresh);
  if (box.hidden) return;
  el('activity-now-text').textContent = a.atual;
  el('activity-prev').hidden = !a.anterior;
  if (a.anterior) el('activity-prev-text').textContent = a.anterior;
}

const slugChat = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ultimoSeg = pid => String(pid).split('/').pop();
// pedido global (novo-projeto, roteiro...) que pertence ao projeto `pid`
const globalDoProjeto = (e, pid) => {
  const alvo = slugChat(ultimoSeg(pid));
  return !!alvo && [e.target && e.target.nome, e.text].some(s => s && slugChat(s) === alvo);
};

function horaChat(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return '';
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? hm : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + hm;
}

function entradasChat() {
  const gq = S.globalQueue || [];
  if (S.proj) {
    return (S.proj.queue || []).map(e => ({ ...e, _scope: 'proj' }))
      .concat(gq.filter(e => globalDoProjeto(e, S.pid)).map(e => ({ ...e, _scope: 'global' })))
      .sort((a, b) => a.id - b.id);
  }
  const items = (S.lib && S.lib.items) || [];
  return items.flatMap(p => (p.fila || []).map(e => ({ ...e, _scope: p.id, _nome: p.name, _link: p.id })))
    .concat(gq.map(e => {
      const p = items.find(p => globalDoProjeto(e, p.id));
      return { ...e, _scope: 'global', _nome: 'novo', _link: p ? p.id : null };
    }))
    .sort((a, b) => a.id - b.id);
}

// anexos: imagem em grade (clique = lightbox), vídeo e áudio com controles
function anexosHtml(lista, pid, menor) {
  if (!lista || !lista.length) return '';
  const itens = lista.map(a => ({ url: mediaUrl(a.path, pid), tipo: tipoMidia(a.path), legenda: a.legenda || a.path, citado: !!a.citado }));
  const g = chatGrupos.push(itens) - 1;
  return `<div class="chat-anexos${menor ? ' menor' : ''}" data-grupo="${g}">` + itens.map((it, i) => {
    const leg = `<figcaption>${escapeHtml(it.legenda)}</figcaption>`;
    const url = escapeHtml(it.url);
    if (it.tipo === 'audio') return `<figure class="chat-anexo audio${it.citado ? ' citado' : ''}"><audio controls preload="metadata" src="${url}"></audio>${leg}</figure>`;
    if (it.tipo === 'video') return `<figure class="chat-anexo video${it.citado ? ' citado' : ''}"><video controls preload="metadata" src="${url}"></video>` +
      `<button class="chat-ampliar" data-i="${i}" title="Ampliar">⤢</button>${leg}</figure>`;
    return `<figure class="chat-anexo image${it.citado ? ' citado' : ''}"><img src="${url}" alt="${escapeHtml(it.legenda)}" loading="lazy" data-i="${i}">${leg}</figure>`;
  }).join('') + '</div>';
}

// Mídia citada no texto do Claude vira anexo sozinha: caminho de arquivo (thumbs/a.png, preview.mp4,
// Export/x.mp4, assets/music/y.mp3) e nome de trilha da biblioteca (sb-Incredulity). Arquivo que não
// existe some no evento de erro (ver listener abaixo).
const MIDIA_NO_TEXTO = /Export\/[^()\n"']+?\.(?:mp4|mov|webm)|(?:[\w\-]+\/)*[\w\-.]+\.(?:mp4|webm|mov|mp3|wav|m4a|ogg|png|jpe?g|webp|gif)\b/gi;
let chatTrilhas = null;   // [{path}] de assets/music — carregado uma vez

function carregaTrilhas() {
  if (chatTrilhas || !S.pid) return;
  chatTrilhas = [];
  getJSON('/api/midia', { id: S.pid }).then(d => {
    chatTrilhas = (d && d.trilhas) || [];
    if (chatTrilhas.length) { chatKey = null; renderQueue(); if (S.proj) renderEscolha(); }
  }).catch(() => { chatTrilhas = null; });
}

function anexosDoTexto(texto, pid, ja) {
  if (!texto || !pid) return [];
  const vistos = new Set((ja || []).map(a => a.path)), out = [];
  const add = (path, legenda, fixo) => { if (!vistos.has(path) && out.length < 8) { vistos.add(path); out.push({ path, legenda, citado: !fixo }); } };
  for (let m of texto.match(MIDIA_NO_TEXTO) || []) {
    m = m.replace(/^\.\//, '');
    if (m.startsWith(pid + '/')) m = m.slice(pid.length + 1);
    else if (/^edit\//.test(m)) continue;   // arquivo de outro projeto
    add(m, m.split('/').pop());
  }
  for (const t of chatTrilhas || []) {
    const nome = t.path.replace(/\.[^.]+$/, '');
    if (new RegExp('(^|[^\\w-])' + nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w-])', 'i').test(texto))
      add('assets/music/' + t.path, 'trilha ' + nome, true);
  }
  return out;
}

function msgHtml(de, texto, anexos, pid, menor) {
  const quem = de === 'claude' ? 'Claude' : 'você';
  if (de === 'claude') anexos = (anexos || []).concat(anexosDoTexto(texto, pid, anexos));
  return `<div class="chat-msg de-${de}"><span class="chat-quem">${quem}</span>` +
    (texto ? `<div class="chat-texto">${escapeHtml(texto)}</div>` : '') + anexosHtml(anexos, pid, menor) + '</div>';
}

function pedidoHtml(e) {
  const pid = e._scope === 'proj' ? S.pid : e._scope === 'global' ? undefined : e._scope;
  const bruto = e.text || e.type || '';
  const doClaude = CLAUDE_ABRIU.test(bruto);
  const texto = bruto.replace(CLAUDE_ABRIU, ' ').trim();
  const nome = e._nome ? (e._link
    ? `[<a href="#/p/${escapeHtml(encodeURIComponent(e._link))}">${escapeHtml(e._nome)}</a>] `
    : `[${escapeHtml(e._nome)}] `) : '';
  const hist = Array.isArray(e.historico) ? e.historico : [];
  let corpo = hist.map(h => msgHtml(h.de === 'claude' ? 'claude' : 'voce', h.texto, h.anexos, pid, true)).join('');
  const ultClaude = [...hist].reverse().find(h => h.de === 'claude');
  if ((e.resultado && !(ultClaude && ultClaude.texto === e.resultado)) || (e.anexos && e.anexos.length))
    corpo += msgHtml('claude', e.resultado && !(ultClaude && ultClaude.texto === e.resultado) ? e.resultado : '', e.anexos, pid, false);
  if (!hist.length && e.reply && e.status !== 'waiting_reply')   // pedido antigo, sem histórico
    corpo += msgHtml('voce', e.reply + (e.status === 'pending' ? ' — aguardando o Claude retomar' : ''), null, pid, false);
  else if (hist.length && e.status === 'pending' && hist[hist.length - 1].de === 'voce')
    corpo += '<div class="chat-aguarda">aguardando o Claude retomar</div>';
  let resp = '';
  if (e.status === 'waiting_reply') {
    const attrs = `data-qid="${e.id}" data-scope="${escapeHtml(e._scope)}"`;
    const ops = Array.isArray(e.opcoes) && e.opcoes.length
      ? `<div class="chat-opcoes">${e.opcoes.map(o => `<button class="chat-opcao" ${attrs} data-texto="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('')}</div>` : '';
    resp = `${ops}<div class="queue-reply">
        <textarea class="queue-reply-input" ${attrs} placeholder="responder... (Enter envia, Ctrl+Enter quebra linha)" rows="2"></textarea>
        <button class="queue-reply-send" ${attrs}>Enviar</button>
      </div>`;
  }
  const atalhos = [];
  if (e._scope === 'proj' && e.folha && e.status === 'waiting_reply') atalhos.push(['aprovacao', '', 'Abrir folha de aprovação →']);
  if (e._scope === 'proj' && !e.folha && e.status === 'waiting_reply' && ((e.anexos || []).length || (e.opcoes || []).length || anexosDoTexto(e.resultado, S.pid).length))
    atalhos.push(['board', '', 'Ver opções em tela grande →']);
  if (e._scope === 'proj' && e.target && typeof e.target === 'object' && e.target.doc) atalhos.push(['docs', e.target.doc, `Abrir ${e.target.doc} →`]);
  if (e._scope === 'proj' && typeof e.target === 'number') atalhos.push(['edicao', '', `Ver corte #${e.target} →`]);
  const nav = atalhos.length ? `<div class="chat-atalhos">${atalhos.map(([tab, doc, rot]) =>
    `<button class="chat-atalho" data-tab="${tab}" data-doc="${escapeHtml(doc)}" data-corte="${typeof e.target === 'number' ? e.target : ''}">${escapeHtml(rot)}</button>`).join('')}</div>` : '';
  return `<div class="chat-pedido st-${escapeHtml(e.status || '')}" data-qid="${e.id}">
    <div class="chat-head"><span class="chat-st">${escapeHtml(CHAT_STATUS[e.status] || e.status || '')}</span><span class="chat-hora">${horaChat(e.ts)}</span></div>
    <div class="chat-msg chat-abertura de-${doClaude ? 'claude' : 'voce'}"><span class="chat-quem">${doClaude ? 'Claude' : 'você'}</span><div class="chat-texto">${nome}${escapeHtml(texto)}</div></div>
    ${corpo}${nav}${resp}
  </div>`;
}

function renderQueue() {
  renderActivity();
  const panel = el('queue-panel');
  const entries = entradasChat();
  const esperando = entries.filter(e => e.status === 'waiting_reply').length;
  document.title = esperando ? `(${esperando}) video_editor` : 'video_editor';
  el('chat-title').textContent = S.proj ? 'Conversa' : 'Caixa de entrada';
  carregaTrilhas();
  const ctx = S.proj ? 'p:' + S.pid : 'lib';
  const key = ctx + (chatTrilhas ? chatTrilhas.length : 0) + JSON.stringify(entries);
  if (key === chatKey) return;   // nada mudou: não reinicia vídeo/áudio tocando
  chatKey = key;
  if (ctx !== chatCtx) { chatCtx = ctx; chatPinned = true; }
  // rascunhos de resposta e foco sobrevivem ao redesenho (poll da biblioteca, SSE)
  const rkey = t => t.dataset.scope + ':' + t.dataset.qid;
  const drafts = {};
  panel.querySelectorAll('.queue-reply-input').forEach(t => { if (t.value) drafts[rkey(t)] = t.value; });
  const ae = document.activeElement;
  const focused = ae && ae.classList.contains('queue-reply-input') ? rkey(ae) : null;
  const top = panel.scrollTop;
  chatGrupos = [];
  panel.innerHTML = entries.length ? entries.map(pedidoHtml).join('')
    : `<div class="queue-empty">${S.proj ? 'nenhuma conversa ainda' : 'nada esperando'}</div>`;
  panel.querySelectorAll('.queue-reply-input').forEach(t => {
    if (drafts[rkey(t)]) t.value = drafts[rkey(t)];
    if (rkey(t) === focused) t.focus({ preventScroll: true });
  });
  panel.scrollTop = chatPinned ? panel.scrollHeight : top;
}

function sendReply(qid, text, scope) {
  const pid = scope === 'global' ? '_global' : scope === 'proj' ? S.pid : scope;
  return postJSON('/api/reply', { id: pid }, { qid, text })
    .then(r => {
      if (!r.ok) throw new Error('resposta: HTTP ' + r.status);
      return S.pid ? loadProject(S.pid) : loadLibrary();
    });
}

const chatPanel = el('queue-panel');
chatPanel.addEventListener('scroll', () => {
  chatPinned = chatPanel.scrollHeight - chatPanel.scrollTop - chatPanel.clientHeight < 40;
});
// imagem/vídeo carregando depois do redesenho muda a altura: segue no fim se estava no fim
chatPanel.addEventListener('load', () => { if (chatPinned) chatPanel.scrollTop = chatPanel.scrollHeight; }, true);
chatPanel.addEventListener('loadedmetadata', () => { if (chatPinned) chatPanel.scrollTop = chatPanel.scrollHeight; }, true);

chatPanel.addEventListener('click', e => {
  const alvo = e.target.closest('.chat-anexos img, .chat-ampliar');
  if (alvo) {
    openLightbox(chatGrupos[+alvo.closest('.chat-anexos').dataset.grupo], +alvo.dataset.i);
    return;
  }
  const op = e.target.closest('.chat-opcao');
  if (op) {
    op.closest('.chat-opcoes').querySelectorAll('button').forEach(b => { b.disabled = true; });
    sendReply(+op.dataset.qid, op.dataset.texto, op.dataset.scope).catch(err => {
      console.warn(err);
      op.closest('.chat-opcoes').querySelectorAll('button').forEach(b => { b.disabled = false; });
    });
    return;
  }
  const btn = e.target.closest('.queue-reply-send');
  if (!btn) return;
  const input = btn.closest('.queue-reply').querySelector('.queue-reply-input');
  const text = input.value.trim();
  if (text) sendReply(+btn.dataset.qid, text, btn.dataset.scope).catch(e => console.warn(e));
});
chatPanel.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.classList.contains('queue-reply-input')) return;
  if (e.ctrlKey) {   // Ctrl+Enter = quebra de linha
    const ta = e.target, p = ta.selectionStart;
    ta.value = ta.value.slice(0, p) + '\n' + ta.value.slice(ta.selectionEnd);
    ta.selectionStart = ta.selectionEnd = p + 1;
    e.preventDefault();
    return;
  }
  e.preventDefault();   // Enter puro = envia
  const text = e.target.value.trim();
  if (text) sendReply(+e.target.dataset.qid, text, e.target.dataset.scope).catch(err => console.warn(err));
});

// atalho da conversa para a aba certa (folha, doc, corte)
chatPanel.addEventListener('click', e => {
  const b = e.target.closest('.chat-atalho');
  if (!b) return;
  if (b.dataset.doc) S.docsName = b.dataset.doc;
  goTab(b.dataset.tab);
  if (b.dataset.tab === 'board') el('tab-board').scrollTop = 0;
  if (b.dataset.tab === 'docs') renderDocsTab();
  if (b.dataset.corte !== '' && S.proj && S.proj.edl.ranges[+b.dataset.corte]) selectCut(+b.dataset.corte);
});

// mídia citada no texto que não existe no disco: tira o anexo (error não borbulha → captura)
chatPanel.addEventListener('error', e => {
  const f = e.target.closest && e.target.closest('.chat-anexo.citado');   // só o que foi adivinhado do texto
  if (f && ['IMG', 'VIDEO', 'AUDIO'].includes(e.target.tagName)) f.remove();
}, true);
