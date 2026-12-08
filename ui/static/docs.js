// Aba Docs do projeto: ler, editar, pedir mudança ao Claude sobre um trecho.
const D = { pid: null, name: null, mode: 'ler', raw: '', dirty: false, trecho: null };

const docsAgo = mt => {
  const s = Math.max(0, Date.now() / 1000 - mt);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
};
const docsIsImg = n => n.endsWith('.png');
const docsConfirmLeave = () => !D.dirty || confirm('Há alterações não salvas neste doc. Descartar?');

async function renderDocsTab() {
  const pid = S.pid;
  if (D.pid !== pid) Object.assign(D, { pid, name: null, mode: 'ler', raw: '', dirty: false });
  const box = el('tab-docs');
  const docs = await getJSON('/api/docs', { id: pid });
  if (S.pid !== pid) return;

  // edição em andamento: nunca redesenhar o editor; só avisar se o disco mudou
  if (D.mode === 'editar' && D.dirty && el('docs-ta')) {
    try {
      const d = await getJSON('/api/doc', { id: pid, name: D.name });
      if (S.pid === pid && d.raw !== D.raw) el('docs-stale').hidden = false;
    } catch { /* arquivo sumiu: mantém o editor */ }
    return;
  }

  const scroll = el('docs-view') ? el('docs-view').scrollTop : 0;
  box.innerHTML = `<div class="docs-wrap">
    <div class="docs-list">${docs.map(d => `<div class="docs-item" data-name="${escapeHtml(d.name)}">
        <span class="docs-item-name">${escapeHtml(d.name)}</span>
        <span class="docs-item-when">editado ${docsAgo(d.mtime)}</span></div>`).join('')
      || '<div class="docs-empty">Nenhum doc neste projeto ainda.<br>Roteiro, pesquisa e conceitos aparecem aqui conforme o Claude os cria.</div>'}</div>
    <div class="docs-main">
      <div class="docs-bar" id="docs-bar"></div>
      <div class="docs-stale" id="docs-stale" hidden>o arquivo mudou no disco — <a href="#" id="docs-reload">recarregar?</a></div>
      <div class="docs-view" id="docs-view"></div>
    </div></div>`;
  box.querySelectorAll('.docs-item').forEach(it =>
    it.addEventListener('click', () => {
      if (it.dataset.name === D.name || !docsConfirmLeave()) return;
      D.mode = 'ler'; D.dirty = false; docsShow(it.dataset.name);
    }));
  el('docs-reload').addEventListener('click', e => { e.preventDefault(); D.dirty = false; docsShow(D.name); });
  const ini = docs.find(d => d.name === D.name) || docs.find(d => d.name === S.docsName) || docs[0];
  if (ini) { D.mode = D.mode === 'editar' ? 'editar' : 'ler'; await docsShow(ini.name, scroll); }
  else el('docs-bar').innerHTML = '';
}

async function docsShow(name, scroll = 0) {
  const pid = D.pid;
  D.name = S.docsName = name;
  if (docsIsImg(name)) D.mode = 'ler';
  document.querySelectorAll('.docs-item').forEach(it => it.classList.toggle('active', it.dataset.name === name));
  const view = el('docs-view');
  el('docs-stale').hidden = true;
  docsCloseAsk();
  if (docsIsImg(name)) {
    D.raw = '';
    view.innerHTML = `<img class="docs-img" src="${escapeHtml(api('/api/file', { id: pid, name }))}">`;
    docsBar();
    return;
  }
  const d = await getJSON('/api/doc', { id: pid, name });
  if (S.pid !== pid || D.name !== name) return;
  D.raw = d.raw; D.dirty = false;
  if (D.mode === 'editar') {
    view.innerHTML = '<textarea id="docs-ta" class="docs-ta" spellcheck="false"></textarea>';
    const ta = el('docs-ta');
    ta.value = d.raw;
    ta.addEventListener('input', () => { D.dirty = ta.value !== D.raw; docsBar(); });
  } else {
    view.innerHTML = `<div class="docs-md">${d.html}</div>`;   // servidor já escapou
    view.scrollTop = scroll;
  }
  docsBar();
}

function docsBar() {
  const bar = el('docs-bar');
  if (!bar || !D.name) return;
  const img = docsIsImg(D.name);
  const ed = D.mode === 'editar';
  bar.innerHTML = `<span class="docs-title">${escapeHtml(D.name)}</span>
    ${img ? '' : `<span class="docs-seg">
      <button data-m="ler" class="${ed ? '' : 'on'}">Ler</button>
      <button data-m="editar" class="${ed ? 'on' : ''}">Editar</button></span>`}
    ${ed ? `<span class="docs-dirty" ${D.dirty ? '' : 'hidden'}>alterações não salvas</span>
      <button id="docs-save" class="docs-btn primary" ${D.dirty ? '' : 'disabled'}>Salvar</button>
      <button id="docs-discard" class="docs-btn" ${D.dirty ? '' : 'disabled'}>Descartar</button>` : ''}
    ${img || ed ? '' : '<button id="docs-ask-all" class="docs-btn">Pedir mudança no doc inteiro</button>'}`;
  bar.querySelectorAll('.docs-seg button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.m === D.mode) return;
    if (!docsConfirmLeave()) return;
    D.mode = b.dataset.m; D.dirty = false; docsShow(D.name);
  }));
  const sv = el('docs-save'); if (sv) sv.addEventListener('click', docsSave);
  const dc = el('docs-discard');
  if (dc) dc.addEventListener('click', () => { if (docsConfirmLeave()) { D.dirty = false; docsShow(D.name); } });
  const all = el('docs-ask-all');
  if (all) all.addEventListener('click', () => docsOpenAsk(null, all.getBoundingClientRect()));
}

async function docsSave() {
  const ta = el('docs-ta');
  if (!ta || !D.dirty) return;
  const r = await putJSON('/api/doc', { id: D.pid, name: D.name }, { content: ta.value });
  if (!r.ok) { alert('Não consegui salvar o doc.'); return; }
  D.raw = ta.value; D.dirty = false;
  el('docs-stale').hidden = true;
  docsBar();
}

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's' && el('docs-ta') && document.activeElement === el('docs-ta')) {
    e.preventDefault(); docsSave();
  }
});

// ---- pedir mudança ----
function docsCloseAsk() {
  const a = el('docs-ask'); if (a) a.remove();
  const b = el('docs-sel-btn'); if (b) b.remove();
}

function docsOpenAsk(trecho, rect) {
  docsCloseAsk();
  const q = document.createElement('div');
  q.id = 'docs-ask'; q.className = 'docs-ask';
  q.innerHTML = `<div class="docs-ask-q">${trecho
    ? escapeHtml(trecho.length > 300 ? trecho.slice(0, 300) + '…' : trecho) : 'Doc inteiro'}</div>
    <textarea id="docs-ask-ta" rows="3" placeholder="o que mudar"></textarea>
    <div class="docs-ask-hint">Enter envia · Ctrl+Enter quebra linha · Esc fecha</div>`;
  document.body.appendChild(q);
  q.style.top = Math.min(rect.bottom + 6, innerHeight - 220) + 'px';
  q.style.left = Math.max(8, Math.min(rect.left, innerWidth - 380)) + 'px';
  const ta = el('docs-ask-ta'); ta.focus();
  ta.addEventListener('keydown', async e => {
    if (e.key === 'Escape') { docsCloseAsk(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (e.ctrlKey) { ta.setRangeText('\n', ta.selectionStart, ta.selectionEnd, 'end'); return; }
    const text = ta.value.trim();
    if (!text) return;
    await postJSON('/api/queue', { id: S.pid }, { type: 'instrucao', target: { doc: D.name, trecho }, text });
    docsCloseAsk();
    loadProject(S.pid);
  });
}

document.addEventListener('mouseup', e => {
  if (e.target.closest && e.target.closest('#docs-ask, #docs-sel-btn')) return;
  setTimeout(() => {
    const old = el('docs-sel-btn'); if (old) old.remove();
    const view = el('docs-view');
    const sel = getSelection();
    if (!view || D.mode !== 'ler' || !sel.rangeCount || sel.isCollapsed) return;
    const r = sel.getRangeAt(0);
    if (!view.contains(r.commonAncestorContainer)) return;
    const trecho = sel.toString().trim();
    if (!trecho) return;
    const rect = r.getBoundingClientRect();
    const b = document.createElement('button');
    b.id = 'docs-sel-btn'; b.className = 'docs-sel-btn'; b.textContent = 'Pedir mudança';
    b.style.top = (rect.bottom + 6) + 'px';
    b.style.left = Math.max(8, Math.min(rect.left, innerWidth - 140)) + 'px';
    b.addEventListener('mousedown', ev => ev.preventDefault());   // mantém a seleção
    b.addEventListener('click', () => docsOpenAsk(trecho, rect));
    document.body.appendChild(b);
  }, 0);
});
