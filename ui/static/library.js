// Biblioteca (#/): grade de projetos, filtros, poll de 5s enquanto visível (também em #/decisoes, pela Fila).
S.lib = { items: [], formato: null, soEsperando: false, busca: '', key: null,
  vazios: localStorage.getItem('lib.vazios') === '1' };
let libTimer = null;

const SIGLA = { 'padrao-youtube-longo': 'YT', 'padrao-youtube-shorts': 'SH', 'padrao-ads': 'AD',
  pauta: 'PA', referencia: 'RF', thumbnail: 'TH' };
const sigla = f => SIGLA[f] || (f || '?').slice(0, 2).toUpperCase();

function startLibrary() {
  S.lib.key = null;   // força redesenho ao voltar
  loadLibrary();
  if (!libTimer) libTimer = setInterval(loadLibrary, 5000);
  getJSON('/api/budget').then(b => { S.budget = b; if (!S.proj) renderBudget(); }).catch(() => {});
}

function stopLibrary() {
  clearInterval(libTimer);
  libTimer = null;
}

async function loadLibrary() {
  try {
    const [items, gq, act] = await Promise.all([
      getJSON('/api/library'), getJSON('/api/global-queue'), getJSON('/api/activity')]);
    const rota = document.body.dataset.route;
    if (rota !== 'library' && rota !== 'decisoes') return;   // decisões também mostra a Fila
    S.lib.items = items; S.globalQueue = gq; S.activity = act;
    const online = items.some(p => p.claude_online);   // aqui (não em renderLibrary): vale também em #/decisoes
    el('claude-status').className = online ? 'online' : 'offline';
    el('claude-status').textContent = online ? 'Claude escutando' : 'Claude offline';
    if (rota === 'library') renderLibrary();
    renderQueue();
  } catch (e) {
    console.warn('biblioteca falhou', e);
  }
}

const vazio = p => !p.formato && !p.etapas.length && !p.pendencias && !(p.fila || []).length;
const marca = p => p.name.includes('/') ? p.name.split('/')[0] : 'vídeos';

function haQuanto(iso) {
  const m = Math.max(0, (Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${Math.floor(m)} min`;
  if (m < 1440) return `há ${Math.floor(m / 60)} h`;
  return `há ${Math.floor(m / 1440)} d`;
}

function libCard(p) {
  const href = '#/p/' + encodeURIComponent(p.id);
  const capa = `/api/capa?id=${encodeURIComponent(p.id)}&v=${p.capa_v || 0}`;
  const dots = p.etapas.map(e =>
    `<i class="st-${e.status}" title="${escapeHtml(e.rotulo)} · ${STATUS_LABEL[e.status] || e.status}"></i>`).join('');
  const atual = p.atual ? `${escapeHtml(p.atual.rotulo)} · ${STATUS_LABEL[p.atual.status] || p.atual.status}`
    : !p.etapas.length ? 'sem etapas' : p.sem_historico ? 'sem histórico' : 'parado';
  return `<a class="lib-card${p.pendencias ? ' espera' : ''}" href="${href}">
      <div class="lib-capa"><span class="lib-sigla">${escapeHtml(sigla(p.formato))}</span>
        <img src="${capa}" alt="" loading="lazy" onerror="this.remove()">
        ${p.pendencias ? `<span class="lib-pend">${p.pendencias} esperando você</span>` : ''}</div>
      <div class="lib-info">
        <div class="lib-nome">${escapeHtml(p.name)}</div>
        <div class="lib-meta"><span class="tag">${escapeHtml(p.formato || 'sem formato')}</span>
          <span class="spacer"></span>
          ${p.custo_usd > 0 ? `<span class="mono dim">${fmtUSD(p.custo_usd)}</span>` : ''}</div>
        <div class="lib-dots">${dots}</div>
        <div class="lib-atual">${atual}</div>
        ${p.atividade ? `<div class="lib-quando dim" data-ts="${escapeHtml(p.atividade)}">${haQuanto(p.atividade)}</div>` : ''}
      </div>
    </a>`;
}

function libSecao(titulo, ps, cls = '') {
  return ps.length ? `<h3 class="lib-sec ${cls}">${escapeHtml(titulo)} <span class="dim">${ps.length}</span></h3>` + ps.map(libCard).join('') : '';
}

function renderLibrary() {
  const L = S.lib;
  const formatos = [...new Set(L.items.map(p => p.formato).filter(Boolean))].sort();
  const busca = L.busca.toLowerCase();
  const nVazios = L.items.filter(vazio).length;
  const vis = L.items.filter(p => (!L.formato || p.formato === L.formato)
    && (!L.soEsperando || p.pendencias > 0)
    && (busca ? p.name.toLowerCase().includes(busca) : (L.vazios || !vazio(p))));
  const key = JSON.stringify([formatos, L.formato, L.soEsperando, L.vazios, nVazios, vis]);
  if (key === L.key) {   // nada mudou: não redesenha (sem piscar capa); só atualiza o "há X"
    document.querySelectorAll('.lib-quando').forEach(n => { n.textContent = haQuanto(n.dataset.ts); });
    return;
  }
  L.key = key;
  el('lib-chips').innerHTML =
    `<button class="lib-chip${!L.formato ? ' on' : ''}" data-formato="">todos</button>` +
    formatos.map(f => `<button class="lib-chip${L.formato === f ? ' on' : ''}" data-formato="${escapeHtml(f)}">${escapeHtml(f)}</button>`).join('') +
    `<button class="lib-chip espera${L.soEsperando ? ' on' : ''}" data-esperando="1">esperando você</button>` +
    `<button class="lib-chip${L.vazios ? ' on' : ''}" data-vazios="1">mostrar vazios (${nVazios})</button>`;
  const esp = vis.filter(p => p.pendencias > 0);
  const and = vis.filter(p => !(p.pendencias > 0) && (p.fila || []).length + (p.atual && p.atual.status === 'andamento' ? 1 : 0) > 0);
  const resto = vis.filter(p => !esp.includes(p) && !and.includes(p));
  const grupos = new Map();
  resto.forEach(p => { const m = marca(p); if (!grupos.has(m)) grupos.set(m, []); grupos.get(m).push(p); });
  el('lib-grid').innerHTML = vis.length
    ? libSecao('Esperando você', esp, 'espera') + libSecao('Em andamento', and)
      + [...grupos].map(([m, ps]) => libSecao(m, ps)).join('')
    : '<div class="lib-vazio dim">nenhum projeto</div>';
}


el('lib-chips').addEventListener('click', e => {
  const b = e.target.closest('.lib-chip');
  if (!b) return;
  if (b.dataset.vazios) { S.lib.vazios = !S.lib.vazios; localStorage.setItem('lib.vazios', S.lib.vazios ? '1' : '0'); }
  else if (b.dataset.esperando) S.lib.soEsperando = !S.lib.soEsperando;
  else S.lib.formato = b.dataset.formato || null;
  renderLibrary();
});

el('lib-busca').addEventListener('input', e => {
  S.lib.busca = e.target.value.trim();
  renderLibrary();
});
