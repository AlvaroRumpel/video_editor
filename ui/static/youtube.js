// Aba YouTube: títulos, descrição, capítulos, tags, thumbnail. Dado: publicacao.md (escrito pelo Claude).
const Y = { pid: null, raw: null, pacote: null, mode: 'ver', dirty: false, sig: null, copias: [], askOpen: false };

const YT_DOC = 'publicacao.md';
const YT_INSTRUCAO = `Crie o arquivo ${YT_DOC} na pasta do projeto, neste formato markdown (qualquer seção pode faltar):
# Publicação: <nome>
## Títulos  (lista "- ")
## Descrição  (texto livre)
## Capítulos  (uma linha por capítulo: "0:00 Nome")
## Tags  (separadas por vírgula)
## Comentário fixado

Regras:
- 5 títulos, ≤ 60 caracteres quando possível, usando a skill titles-and-thumbnails e o "## Pacote" do roteiro.md. O primeiro é o principal.
- Descrição: gancho nas 2 primeiras linhas, resumo, capítulos e créditos do creditos.md (trilha, b-roll, IA) quando existir.
- Capítulos com os tempos do vídeo FINAL (a partir de master.srt/edl.json): o primeiro em 0:00, mínimo de 10 s entre eles.
- 10 a 15 tags e um comentário fixado.
- Todo número ou fato continua verdadeiro conforme o [F#] de pesquisa.md, mas a etiqueta [F#] NÃO entra no texto publicado.`;

const ytNorm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

function ytParse(raw) {
  const secs = []; let cur = null;
  for (const ln of raw.split(/\r?\n/)) {
    const m = ln.match(/^##\s+(.+?)\s*$/);
    if (m) { cur = { nome: m[1], chave: ytNorm(m[1]), linhas: [] }; secs.push(cur); }
    else if (cur) cur.linhas.push(ln);
  }
  secs.forEach(s => { s.texto = s.linhas.join('\n').trim(); });
  return secs;
}

const ytItens = t => t.split('\n').map(l => l.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
const ytSec = (secs, ...chaves) => secs.find(s => chaves.includes(s.chave));
const ytSeg = t => t.split(':').reduce((a, n) => a * 60 + +n, 0);

function ytCapitulos(t) {
  return t.split('\n').map(l => l.match(/^\s*(?:[-*]\s*)?(\d+(?::\d{2}){1,2})\s+(.+?)\s*$/))
    .filter(Boolean).map(m => ({ t: m[1], nome: m[2], s: ytSeg(m[1]) }));
}

function ytAvisosCap(caps) {
  const av = [];
  if (caps.length < 3) av.push('o YouTube só cria capítulos com 3 ou mais');
  if (caps.length && caps[0].s !== 0) av.push('o primeiro capítulo precisa ser 0:00');
  if (caps.some((c, i) => i && c.s - caps[i - 1].s < 10)) av.push('capítulos com menos de 10 s entre si');
  return av;
}

// Título + alternativas do "## Pacote" do roteiro.md
function ytPacote(raw) {
  const sec = ytSec(ytParse(raw || ''), 'pacote');
  if (!sec) return null;
  const campo = n => { const m = sec.texto.match(new RegExp(`\\*\\*${n}:\\*\\*\\s*(.+)`, 'i')); return m ? m[1].trim() : ''; };
  const t = campo('T[ií]tulo'), alt = campo('Alternativas');
  const alts = (alt.match(/"([^"]+)"|“([^”]+)”/g) || []).map(a => a.slice(1, -1));
  return t || alts.length ? { titulo: t, alts } : null;
}

function ytCopiar(texto, btn) {
  const ok = () => { const o = btn.dataset.rot || btn.textContent; btn.dataset.rot = o; btn.textContent = 'copiado'; setTimeout(() => { btn.textContent = o; }, 1500); };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = texto; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* sem clipboard */ }
    ta.remove(); ok();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, fallback);
  else fallback();
}

const ytAtivo = () => (S.proj.queue || []).some(e => e.target && e.target.doc === YT_DOC &&
  ['pending', 'executing', 'waiting_reply'].includes(e.status));

async function ytFetch(pid, name) {
  const r = await fetch(api('/api/doc', { id: pid, name }));
  return r.ok ? (await r.json()).raw : null;
}

async function renderYoutube() {
  const pid = S.pid, box = el('tab-youtube');
  if (!pid || !S.proj) return;
  if (Y.pid !== pid) Object.assign(Y, { pid, raw: null, pacote: null, mode: 'ver', dirty: false, sig: null, askOpen: false });
  const [raw, rot] = await Promise.all([ytFetch(pid, YT_DOC), ytFetch(pid, 'roteiro.md')]);
  if (S.pid !== pid) return;

  const ask = el('yt-ask-ta');
  if (Y.dirty && el('yt-ta')) {                       // edição em andamento: só avisa se o disco mudou
    if (raw !== Y.raw) el('yt-stale').hidden = false;
    return;
  }
  if (ask && ask.value) return;                       // pedido em digitação: não redesenha
  const st = S.proj.state || {};
  const pacote = rot ? ytPacote(rot) : null;
  const sig = JSON.stringify([raw, pacote, st.titulo, st.thumbnail, ytAtivo(), Y.mode, Y.askOpen]);
  if (sig === Y.sig && box.firstChild) return;
  Y.sig = sig; Y.raw = raw; Y.pacote = pacote; Y.dirty = false;
  Y.copias = [];
  box.innerHTML = raw === null ? ytVazio() : ytConteudo(raw, st, pid);
  if (Y.mode === 'editar' && el('yt-ta')) el('yt-ta').value = raw || '';
  ytLigar(box);
}

const ytBtnCopiar = texto => `<button class="yt-btn" data-c="${Y.copias.push(texto) - 1}">copiar</button>`;

function ytVazio() {
  const p = Y.pacote;
  const ativo = ytAtivo();
  return `<div class="yt-wrap"><div class="yt-empty">
    <h3>Publicação no YouTube</h3>
    <p>Aqui ficam títulos, descrição, capítulos, tags e comentário fixado, prontos para copiar. O Claude escreve o arquivo <code>${YT_DOC}</code> a partir do roteiro, da pesquisa e das legendas do vídeo final.</p>
    ${ativo ? '<div class="yt-gerando">gerando… acompanhe na conversa</div>'
      : '<button class="yt-btn primary" id="yt-gerar">Gerar com o Claude</button>'}</div>
    ${p ? `<div class="yt-card"><div class="yt-card-h"><span>Título do roteiro</span><span class="dim">do roteiro</span></div>
      ${[p.titulo, ...p.alts].filter(Boolean).map(t => `<div class="yt-item"><span class="yt-txt">${escapeHtml(t)}</span>
        <span class="yt-n ${t.length > 60 ? 'warn' : ''}">${t.length}</span>${ytBtnCopiar(t)}</div>`).join('')}</div>` : ''}</div>`;
}

function ytCard(titulo, corpo, extra = '') {
  return `<section class="yt-card"><div class="yt-card-h"><span>${titulo}</span><span class="yt-card-x">${extra}</span></div>${corpo}</section>`;
}

function ytConteudo(raw, st, pid) {
  const secs = ytParse(raw);
  const conhecidas = new Set(['titulos', 'descricao', 'capitulos', 'tags', 'comentario fixado']);
  const sT = ytSec(secs, 'titulos'), sD = ytSec(secs, 'descricao'), sC = ytSec(secs, 'capitulos');
  const sG = ytSec(secs, 'tags'), sF = ytSec(secs, 'comentario fixado');
  const titulos = sT ? ytItens(sT.texto) : [];
  const escolhido = st.titulo || '';
  const caps = sC ? ytCapitulos(sC.texto) : [];
  const capTxt = caps.map(c => `${c.t} ${c.nome}`).join('\n');
  const tags = sG ? sG.texto.split(/,|\n/).map(t => t.trim()).filter(Boolean) : [];
  const tagsTxt = tags.join(', ');
  const principal = escolhido || titulos[0] || '';
  const tudo = [principal, sD ? sD.texto : '', capTxt].filter(Boolean).join('\n\n');
  const ed = Y.mode === 'editar';
  let h = `<div class="yt-wrap"><div class="yt-bar">
    <span class="yt-title">${YT_DOC}</span>
    ${ed ? `<span class="yt-dirty" id="yt-dirty" hidden>alterações não salvas</span>
      <button class="yt-btn primary" id="yt-save" disabled>Salvar</button>
      <button class="yt-btn" id="yt-cancel">Fechar editor</button>`
      : `<button class="yt-btn primary" data-c="${Y.copias.push(tudo) - 1}">Copiar tudo</button>
      <button class="yt-btn" id="yt-edit">Editar</button>
      <button class="yt-btn" id="yt-ask-btn">Pedir ajuste ao Claude</button>`}
    ${ytAtivo() ? '<span class="yt-gerando">Claude ajustando… acompanhe na conversa</span>' : ''}</div>
    <div class="yt-stale" id="yt-stale" hidden>o arquivo mudou no disco — <a href="#" id="yt-reload">recarregar?</a></div>`;
  if (Y.askOpen && !ed) h += `<div class="yt-ask"><textarea id="yt-ask-ta" rows="3" placeholder="o que ajustar (ex.: títulos mais curtos)"></textarea>
    <button class="yt-btn primary" id="yt-ask-send">Enviar</button><button class="yt-btn" id="yt-ask-x">Cancelar</button></div>`;
  if (ed) return h + '<textarea id="yt-ta" class="yt-ta" spellcheck="false"></textarea></div>';

  if (sT) h += ytCard('Títulos', titulos.map(t => `<div class="yt-item${t === escolhido ? ' on' : ''}">
      <span class="yt-txt">${escapeHtml(t)}</span>
      <span class="yt-n ${t.length > 100 ? 'bad' : t.length > 60 ? 'warn' : ''}" title="ideal até 60, limite 100">${t.length}</span>
      ${ytBtnCopiar(t)}
      ${t === escolhido ? '<span class="yt-escolhido">escolhido</span>' : `<button class="yt-btn" data-titulo="${escapeHtml(t)}">escolher</button>`}</div>`).join(''));
  if (sD) h += ytCard('Descrição', `<div class="yt-desc">${escapeHtml(sD.texto)}</div>`,
    `<span class="yt-n ${sD.texto.length > 5000 ? 'bad' : ''}">${sD.texto.length}/5000</span>${ytBtnCopiar(sD.texto)}`);
  if (sC) {
    const av = ytAvisosCap(caps);
    h += ytCard('Capítulos', (av.length ? `<div class="yt-aviso">${av.map(escapeHtml).join(' · ')}</div>` : '') +
      caps.map(c => `<div class="yt-cap"><span class="yt-t">${escapeHtml(c.t)}</span>${escapeHtml(c.nome)}</div>`).join(''),
      ytBtnCopiar(capTxt).replace('>copiar<', '>copiar todos<'));
  }
  if (sG) h += ytCard('Tags', `<div class="yt-tags">${tags.map(t => `<span class="yt-tag">${escapeHtml(t)}</span>`).join('')}</div>`,
    `<span class="yt-n ${tagsTxt.length > 500 ? 'bad' : ''}">${tagsTxt.length}/500</span>${ytBtnCopiar(tagsTxt)}`);
  if (sF) h += ytCard('Comentário fixado', `<div class="yt-desc">${escapeHtml(sF.texto)}</div>`, ytBtnCopiar(sF.texto));
  secs.filter(s => !conhecidas.has(s.chave) && s.texto).forEach(s => {
    h += ytCard(escapeHtml(s.nome), `<div class="yt-desc">${escapeHtml(s.texto)}</div>`, ytBtnCopiar(s.texto));
  });
  const th = st.thumbnail;
  h += ytCard('Thumbnail', th ? `<img class="yt-thumb" src="${escapeHtml(mediaUrl(th, pid))}" alt="thumbnail" title="clique para ampliar">`
    : '<div class="dim">escolha na Visão, no cartão thumbnail</div>');
  return h + '</div>';
}

async function ytSalvar() {
  const ta = el('yt-ta');
  if (!ta || !Y.dirty) return;
  const r = await putJSON('/api/doc', { id: Y.pid, name: YT_DOC }, { content: ta.value });
  if (!r.ok) { alert('Não consegui salvar o arquivo.'); return; }
  Y.raw = ta.value; Y.dirty = false; Y.sig = null;
  renderYoutube();
}

function ytLigar(box) {
  const ta = el('yt-ta');
  if (ta) ta.addEventListener('input', () => {
    Y.dirty = ta.value !== Y.raw;
    el('yt-dirty').hidden = !Y.dirty; el('yt-save').disabled = !Y.dirty;
  });
  const ask = el('yt-ask-ta'); if (ask) ask.focus();
}

// Um único listener delegado (box é fixo; o conteúdo é redesenhado).
el('tab-youtube').addEventListener('click', async ev => {
  const t = ev.target, b = t.closest('button');
  if (t.id === 'yt-reload') { ev.preventDefault(); Y.dirty = false; Y.sig = null; renderYoutube(); return; }
  if (t.closest('.yt-thumb')) {
    const th = (S.proj.state || {}).thumbnail;
    openLightbox([{ url: mediaUrl(th, S.pid), tipo: 'image', legenda: 'thumbnail · ' + th.split('/').pop() }], 0);
    return;
  }
  if (!b) return;
  const pid = S.pid;
  const pede = async (text, aux) => {
    await postJSON('/api/queue', { id: pid }, { type: 'instrucao', target: { doc: YT_DOC, trecho: null }, text });
    Y.askOpen = false; Y.sig = null; if (aux) aux();
    await loadProject(pid); renderYoutube();
  };
  if (b.dataset.c !== undefined) ytCopiar(Y.copias[+b.dataset.c], b);
  else if (b.dataset.titulo !== undefined) {
    await postJSON('/api/state', { id: pid }, { titulo: b.dataset.titulo });
    await loadProject(pid); Y.sig = null; renderYoutube();
  }
  else if (b.id === 'yt-gerar') pede(YT_INSTRUCAO);
  else if (b.id === 'yt-edit') { Y.mode = 'editar'; Y.sig = null; renderYoutube(); }
  else if (b.id === 'yt-cancel') {
    if (Y.dirty && !confirm('Há alterações não salvas. Descartar?')) return;
    Y.dirty = false; Y.mode = 'ver'; Y.sig = null; renderYoutube();
  }
  else if (b.id === 'yt-save') ytSalvar();
  else if (b.id === 'yt-ask-btn') { Y.askOpen = true; Y.sig = null; renderYoutube(); }
  else if (b.id === 'yt-ask-x') { Y.askOpen = false; Y.sig = null; renderYoutube(); }
  else if (b.id === 'yt-ask-send') { const v = el('yt-ask-ta').value.trim(); if (v) pede(v); }
});

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's' && el('yt-ta') && document.activeElement === el('yt-ta')) {
    e.preventDefault(); ytSalvar();
  }
});
