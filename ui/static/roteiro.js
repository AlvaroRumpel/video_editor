// Aba Roteiro: criar, ler, editar e pedir mudança no roteiro.md do projeto.
const R = { pid: null, mode: 'ler', ver: null, raw: '', dirty: false, key: null, pesq: false, sent: false, seq: 0 };

const rotConfirmLeave = () => !R.dirty || confirm('Há alterações não salvas no roteiro. Descartar?');
const rotNum = n => +((n.match(/\d+/) || [0])[0]);

// "## Pacote" do markdown bruto -> {titulo, thumb, alternativas[], espectador} ou null
function rotPacote(raw) {
  const m = raw.match(/^##\s+Pacote\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!m) return null;
  const p = {};
  for (const l of m[1].split('\n')) {
    const r = l.match(/^\s*[-*]\s+\*\*([^*:]+):\*\*\s*(.+?)\s*$/);
    if (r) p[r[1].trim().toLowerCase()] = r[2];
  }
  if (!Object.keys(p).length) return null;
  return { titulo: p['título'] || p['titulo'] || '', thumb: p.thumb || '', espectador: p.espectador || '',
    alternativas: (p.alternativas || '').split(/\s·\s/).map(s => s.trim().replace(/^["“”]+|["“”.]+$/g, '')).filter(Boolean) };
}
const rotInline = s => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

function rotCardHtml(p) {
  return `<div class="rot-pacote">
    <div class="rot-pacote-label">Pacote</div>
    <div class="rot-titulo">${rotInline(p.titulo)}</div>
    ${p.alternativas.length ? `<div class="rot-chips">${p.alternativas.map(a => `<span class="rot-chip">${escapeHtml(a)}</span>`).join('')}</div>` : ''}
    <div class="rot-pacote-grid">
      ${p.thumb ? `<div><span class="rot-k">Thumb</span>${rotInline(p.thumb)}</div>` : ''}
      ${p.espectador ? `<div><span class="rot-k">Espectador</span>${rotInline(p.espectador)}</div>` : ''}
    </div></div>`;
}

// ---- sem roteiro: formulário ----
function rotCriar(box) {
  const nome = S.pid.split('/').pop();
  box.innerHTML = R.sent
    ? `<div class="rot-criar"><h3>Roteiro</h3><div class="rot-ok">Pedido enviado — acompanhe na conversa.</div></div>`
    : `<div class="rot-criar" id="rot-form"><h3>Criar roteiro</h3>
      <p class="rot-dim">Ainda não há roteiro neste projeto. O Claude pesquisa, escreve e pede sua aprovação.</p>
      <label>Tema<input id="rot-tema" type="text" placeholder="sobre o que é o vídeo"></label>
      <label>Duração alvo (min)<input id="rot-dur" type="number" min="1" max="60" value="10"></label>
      <label>Público<input id="rot-pub" type="text" placeholder="quem vai assistir"></label>
      <div class="rot-erro" id="rot-erro" hidden></div>
      <button id="rot-pedir" class="rot-btn primary">Pedir roteiro ao Claude</button></div>`;
  const b = el('rot-pedir');
  if (!b) return;
  b.addEventListener('click', async () => {
    const tema = el('rot-tema').value.trim(), dur = +el('rot-dur').value, publico = el('rot-pub').value.trim();
    const erro = !tema ? 'Diga o tema do vídeo.' : !(dur > 0) ? 'Duração precisa ser maior que zero.' : '';
    el('rot-erro').hidden = !erro; el('rot-erro').textContent = erro;
    if (erro) return;
    b.disabled = true;
    const r = await postJSON('/api/new-project', {}, { formato: 'roteiro', nome, descricao: tema, duracao_min: dur, publico });
    if (!r.ok) { b.disabled = false; el('rot-erro').hidden = false; el('rot-erro').textContent = 'Não consegui enviar o pedido.'; return; }
    R.sent = true; R.key = null;
    rotCriar(box);
    loadProject(S.pid);
  });
}

// ---- render principal (idempotente) ----
async function renderRoteiro() {
  const pid = S.pid, seq = ++R.seq, box = el('tab-roteiro');
  if (!pid) return;
  if (R.pid !== pid) Object.assign(R, { pid, mode: 'ler', ver: null, raw: '', dirty: false, key: null, pesq: false, sent: false });

  // edição em andamento: nunca tocar no editor; só avisar se o disco mudou
  if (R.mode === 'editar' && R.dirty && el('rot-ta')) {
    try {
      const d = await getJSON('/api/doc', { id: pid, name: 'roteiro.md' });
      if (S.pid === pid && d.raw !== R.raw && el('rot-stale')) el('rot-stale').hidden = false;
    } catch { /* arquivo sumiu: mantém o editor */ }
    return;
  }
  const docs = await getJSON('/api/docs', { id: pid });
  if (seq !== R.seq || S.pid !== pid) return;
  const names = docs.map(d => d.name);
  if (!names.includes('roteiro.md')) {
    const key = `criar:${pid}:${R.sent}`;
    if (R.key === key && (el('rot-form') || R.sent)) return;
    R.key = key; rotCriar(box); return;
  }
  const versoes = names.filter(n => /^roteiro\.v\d+\.md$/.test(n)).sort((a, b) => rotNum(a) - rotNum(b));
  if (R.ver && !versoes.includes(R.ver)) R.ver = null;
  const cur = R.ver || 'roteiro.md';
  const [d, pq] = await Promise.all([getJSON('/api/doc', { id: pid, name: cur }),
    names.includes('pesquisa.md') ? getJSON('/api/doc', { id: pid, name: 'pesquisa.md' }) : null]);
  if (seq !== R.seq || S.pid !== pid) return;
  const apr = ((S.proj && S.proj.queue) || []).find(q => q.status === 'waiting_reply' && !q.folha
    && /roteiro/i.test(`${q.text || ''} ${q.resultado || ''}`));
  const key = JSON.stringify([pid, cur, R.mode, d.raw, pq && pq.raw, apr && apr.id, versoes]);
  if (key === R.key && (el('rot-md') || el('rot-ta'))) return;
  R.key = key; R.raw = d.raw; R.dirty = false;

  const scroll = el('rot-body') ? el('rot-body').scrollTop : 0;
  const ed = R.mode === 'editar' && !R.ver;
  const pac = rotPacote(d.raw);
  box.innerHTML = `<div class="rot-wrap">
    ${apr ? `<div class="rot-aprova"><span>O Claude espera sua aprovação do roteiro</span>
      <button id="rot-aprovar" class="rot-btn primary">Aprovar</button>
      <button id="rot-ajustes" class="rot-btn">Pedir ajustes</button></div>` : ''}
    ${pac ? rotCardHtml(pac) : ''}
    <div class="rot-bar">
      <span class="rot-seg">
        <button data-m="ler" class="${ed ? '' : 'on'}">Ler</button>
        <button data-m="editar" class="${ed ? 'on' : ''}" ${R.ver ? 'disabled' : ''}>Editar</button></span>
      ${versoes.length ? `<label class="rot-ver">versão <select id="rot-ver">
        <option value="">atual</option>${versoes.map(v => `<option value="${escapeHtml(v)}" ${v === R.ver ? 'selected' : ''}>${escapeHtml(v.replace(/^roteiro\.|\.md$/g, ''))}</option>`).join('')}
        </select></label>` : ''}
      <span class="rot-sp"></span>
      ${ed ? `<span class="rot-dirty" id="rot-dirty" hidden>alterações não salvas</span>
        <button id="rot-save" class="rot-btn primary" disabled>Salvar</button>
        <button id="rot-discard" class="rot-btn" disabled>Descartar</button>`
        : (R.ver ? '<span class="rot-dim">versão antiga, só leitura</span>'
          : '<button id="rot-ask-all" class="rot-btn">Pedir mudança no roteiro inteiro</button>')}
      ${pq ? '<button id="rot-pesq-btn" class="rot-btn">Pesquisa</button>' : ''}
    </div>
    <div class="rot-stale" id="rot-stale" hidden>o arquivo mudou no disco — <a href="#" id="rot-reload">recarregar?</a></div>
    <div class="rot-main ${R.pesq ? 'pesq' : ''}" id="rot-main">
      <nav class="rot-toc" id="rot-toc" ${ed ? 'hidden' : ''}></nav>
      <div class="rot-body" id="rot-body">${ed ? '<textarea id="rot-ta" class="rot-ta" spellcheck="false"></textarea>'
        : `<div class="rot-md" id="rot-md">${d.html}</div>`}</div>
      ${pq ? `<aside class="rot-pesq" id="rot-pesq"><div class="rot-md">${pq.html}</div></aside>` : ''}
    </div></div>`;   // d.html / pq.html: servidor já escapou

  if (ed) {
    const ta = el('rot-ta'); ta.value = d.raw;
    ta.addEventListener('input', () => { R.dirty = ta.value !== R.raw; rotBarSync(); });
    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); rotSave(); }
    });
    el('rot-save').addEventListener('click', rotSave);
    el('rot-discard').addEventListener('click', () => { if (rotConfirmLeave()) { R.dirty = false; R.key = null; renderRoteiro(); } });
  } else {
    rotPosprocessa();
    el('rot-body').scrollTop = scroll;
  }
  box.querySelectorAll('.rot-seg button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.m === R.mode || !rotConfirmLeave()) return;
    R.mode = b.dataset.m; R.dirty = false; R.key = null; renderRoteiro();
  }));
  const sv = el('rot-ver');
  if (sv) sv.addEventListener('change', () => {
    if (!rotConfirmLeave()) { sv.value = R.ver || ''; return; }
    R.ver = sv.value || null; R.mode = 'ler'; R.dirty = false; R.key = null; renderRoteiro();
  });
  el('rot-reload').addEventListener('click', e => { e.preventDefault(); R.dirty = false; R.key = null; renderRoteiro(); });
  const all = el('rot-ask-all');
  if (all) all.addEventListener('click', () => rotOpenAsk(null, all.getBoundingClientRect()));
  const pb = el('rot-pesq-btn');
  if (pb) pb.addEventListener('click', () => rotPesq(!R.pesq));
  if (apr) {
    el('rot-aprovar').addEventListener('click', e => { e.target.disabled = true; sendReply(apr.id, 'ok', 'proj'); });
    el('rot-ajustes').addEventListener('click', e => rotOpenAsk(null, e.target.getBoundingClientRect()));
  }
}

function rotBarSync() {
  const d = el('rot-dirty'); if (!d) return;
  d.hidden = !R.dirty; el('rot-save').disabled = !R.dirty; el('rot-discard').disabled = !R.dirty;
}

async function rotSave() {
  const ta = el('rot-ta');
  if (!ta || !R.dirty) return;
  const r = await putJSON('/api/doc', { id: R.pid, name: 'roteiro.md' }, { content: ta.value });
  if (!r.ok) { alert('Não consegui salvar o roteiro.'); return; }
  R.raw = ta.value; R.dirty = false;
  el('rot-stale').hidden = true;
  rotBarSync();
}

window.addEventListener('beforeunload', e => { if (R.dirty && el('rot-ta')) e.preventDefault(); });

// ---- leitura: índice, etiquetas [F#], tempos ----
function rotPosprocessa() {
  const md = el('rot-md'), toc = el('rot-toc');
  // [F12] discretas: só nós de texto, sem innerHTML
  const w = document.createTreeWalker(md, NodeFilter.SHOW_TEXT), nodes = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (/\[F\d+\]/.test(n.nodeValue)) nodes.push(n);
  for (const n of nodes) {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(/(\[F\d+\])/).forEach(part => {
      if (/^\[F\d+\]$/.test(part)) {
        const s = document.createElement('span');
        s.className = 'rot-tag'; s.textContent = part; s.title = 'ver na pesquisa';
        frag.appendChild(s);
      } else if (part) frag.appendChild(document.createTextNode(part));
    });
    n.replaceWith(frag);
  }
  md.querySelectorAll('.rot-tag').forEach(t => t.addEventListener('click', () => rotAchaFato(t.textContent)));
  // índice
  const hs = md.querySelectorAll('h2, h3');
  toc.innerHTML = '';
  hs.forEach((h, i) => {
    h.id = `rot-h-${i}`;
    const a = document.createElement('a');
    a.className = h.tagName === 'H3' ? 'sub' : '';
    const m = h.textContent.match(/\((\d+:\d{2})\s*[-–]\s*(\d+:\d{2})\)/);
    a.textContent = h.textContent.replace(/\s*\(\d+:\d{2}\s*[-–]\s*\d+:\d{2}\)/, '');
    if (m) { const t = document.createElement('small'); t.textContent = `${m[1]}–${m[2]}`; a.appendChild(t); }
    a.addEventListener('click', () => h.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    toc.appendChild(a);
  });
}

function rotPesq(open) {
  R.pesq = open;
  const m = el('rot-main'); if (m) m.classList.toggle('pesq', open);
}

function rotAchaFato(tag) {   // melhor esforço: 1ª ocorrência de [F#] na pesquisa
  const p = el('rot-pesq'); if (!p) return;
  rotPesq(true);
  const re = new RegExp(`\\[${tag.slice(1, -1)}\\]|\\b${tag.slice(1, -1)}\\b(?!\\d)`);
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!re.test(n.nodeValue)) continue;
    const t = n.parentElement.closest('li, p, tr, h1, h2, h3, h4') || n.parentElement;
    t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    t.classList.add('rot-flash'); setTimeout(() => t.classList.remove('rot-flash'), 1800);
    return;
  }
}

// ---- pedir mudança ----
function rotCloseAsk() {
  const a = el('rot-ask'); if (a) a.remove();
  const b = el('rot-sel-btn'); if (b) b.remove();
}

function rotOpenAsk(trecho, rect) {
  rotCloseAsk();
  const q = document.createElement('div');
  q.id = 'rot-ask'; q.className = 'rot-ask';
  q.innerHTML = `<div class="rot-ask-q">${trecho
    ? escapeHtml(trecho.length > 300 ? trecho.slice(0, 300) + '…' : trecho) : 'Roteiro inteiro'}</div>
    <textarea id="rot-ask-ta" rows="3" placeholder="o que mudar"></textarea>
    <div class="rot-ask-hint">Enter envia · Ctrl+Enter quebra linha · Esc fecha</div>`;
  document.body.appendChild(q);
  q.style.top = Math.min(rect.bottom + 6, innerHeight - 220) + 'px';
  q.style.left = Math.max(8, Math.min(rect.left, innerWidth - 400)) + 'px';
  const ta = el('rot-ask-ta'); ta.focus();
  ta.addEventListener('keydown', async e => {
    if (e.key === 'Escape') { rotCloseAsk(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (e.ctrlKey) { ta.setRangeText('\n', ta.selectionStart, ta.selectionEnd, 'end'); return; }
    const text = ta.value.trim();
    if (!text) return;
    await postJSON('/api/queue', { id: S.pid }, { type: 'instrucao', target: { doc: 'roteiro.md', trecho }, text });
    rotCloseAsk();
    loadProject(S.pid);
  });
}

document.addEventListener('mouseup', e => {
  if (e.target.closest && e.target.closest('#rot-ask, #rot-sel-btn')) return;
  setTimeout(() => {
    const old = el('rot-sel-btn'); if (old) old.remove();
    const md = el('rot-md');
    const sel = getSelection();
    if (!md || R.mode !== 'ler' || R.ver || !sel.rangeCount || sel.isCollapsed) return;
    const r = sel.getRangeAt(0);
    if (!md.contains(r.commonAncestorContainer)) return;
    const trecho = sel.toString().trim();
    if (!trecho) return;
    const rect = r.getBoundingClientRect();
    const b = document.createElement('button');
    b.id = 'rot-sel-btn'; b.className = 'rot-sel-btn'; b.textContent = 'Pedir mudança';
    b.style.top = (rect.bottom + 6) + 'px';
    b.style.left = Math.max(8, Math.min(rect.left, innerWidth - 140)) + 'px';
    b.addEventListener('mousedown', ev => ev.preventDefault());   // mantém a seleção
    b.addEventListener('click', () => rotOpenAsk(trecho, rect));
    document.body.appendChild(b);
  }, 0);
});
