// Visão (hero no topo do board) + aba Mídia + lightbox. Dados: GET /api/midia?id= e /api/media?id=&path=.

// URL de uma mídia. `path` relativo ao projeto; "assets/..." e "Export/..." saem da raiz do repo.
function mediaUrl(path, id) {
  if (path.startsWith('assets/')) return api('/api/media', { id: '_assets', path: path.slice(7) }).href;
  if (path.startsWith('Export/')) return api('/api/media', { id: '_export', path: path.slice(7) }).href;
  return api('/api/media', { id: id || S.pid, path }).href;
}

function tipoMidia(path) {
  const ext = (path.split('.').pop() || '').toLowerCase();
  return ['mp4', 'webm', 'mov'].includes(ext) ? 'video' : ['mp3', 'wav', 'm4a', 'ogg'].includes(ext) ? 'audio' : 'image';
}

const fmtBytes = b => b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;
const fmtData = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const nomeArq = p => p.split('/').pop();

// Tocar um áudio/vídeo pausa todos os outros.
document.addEventListener('play', ev => {
  document.querySelectorAll('audio, video').forEach(m => { if (m !== ev.target) m.pause(); });
}, true);

// ---- Lightbox ----
const LB = { itens: [], i: 0 };

// itens: [{url, tipo: 'image'|'video'|'audio', legenda}] — abre o item i em tela cheia
function openLightbox(itens, i) {
  LB.itens = itens; LB.i = Math.max(0, Math.min(i || 0, itens.length - 1));
  paintLightbox();
  el('lightbox').hidden = false;
}

function paintLightbox() {
  const box = el('lightbox'), it = LB.itens[LB.i];
  if (!it) return;
  const media = it.tipo === 'video' ? `<video src="${escapeHtml(it.url)}" controls autoplay></video>`
    : it.tipo === 'audio' ? `<audio src="${escapeHtml(it.url)}" controls autoplay></audio>`
    : `<img src="${escapeHtml(it.url)}" alt="">`;
  const nav = LB.itens.length > 1;
  box.innerHTML = `<button class="lb-close" aria-label="fechar">×</button>` +
    (nav ? `<button class="lb-nav lb-prev" aria-label="anterior">‹</button><button class="lb-nav lb-next" aria-label="próximo">›</button>` : '') +
    `<div class="lb-stage">${media}</div>` +
    `<div class="lb-cap">${escapeHtml(it.legenda || '')}${nav ? ` <span class="dim">${LB.i + 1}/${LB.itens.length}</span>` : ''}</div>`;
}

function closeLightbox() {
  const box = el('lightbox');
  box.querySelectorAll('video, audio').forEach(m => { m.pause(); m.removeAttribute('src'); m.load(); });
  box.innerHTML = ''; box.hidden = true; LB.itens = [];
}

function stepLightbox(d) {
  if (LB.itens.length < 2) return;
  el('lightbox').querySelectorAll('video, audio').forEach(m => m.pause());
  LB.i = (LB.i + d + LB.itens.length) % LB.itens.length;
  paintLightbox();
}

document.addEventListener('keydown', ev => {
  if (el('lightbox').hidden) return;
  if (ev.key === 'Escape') { ev.stopPropagation(); closeLightbox(); }
  else if (ev.key === 'ArrowLeft') stepLightbox(-1);
  else if (ev.key === 'ArrowRight') stepLightbox(1);
}, true);

el('lightbox').addEventListener('click', ev => {
  const t = ev.target;
  if (t.closest('.lb-prev')) stepLightbox(-1);
  else if (t.closest('.lb-next')) stepLightbox(1);
  else if (t.id === 'lightbox' || t.classList.contains('lb-stage') || t.closest('.lb-close')) closeLightbox();
});

// ---- Dados de /api/midia (cache por projeto, descarta resposta atrasada) ----
const M = { hero: { key: null, data: null }, aba: { sig: null, data: null, pid: null }, filtro: 'tudo', fechadas: new Set() };

const SERVIDOR_VELHO = 'servidor da UI desatualizado — feche e rode de novo: python ui/server.py';

async function fetchMidia(pid) {
  const r = await fetch(api('/api/midia', { id: pid }));
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

// ---- Hero ----
const HERO_HTML = `<div class="hero">
  <div class="hero-main"><div class="hero-vid"></div><div class="hero-meta dim"></div><div class="hero-outros"></div></div>
  <button class="hero-thumb" hidden title="thumbnail escolhida"><img alt="thumbnail"><span>thumbnail</span></button>
  <div class="hero-render" hidden>
    <div class="hr-top"><b class="hr-fase"></b><span class="hr-seg dim"></span><span class="hr-eta dim"></span></div>
    <div class="hr-bar"><i></i></div>
    <div class="hr-log"></div>
  </div></div>`;

function renderHero() {
  const box = el('visao-hero');
  if (!S.proj || !S.pid) { box.innerHTML = ''; M.hero.key = null; return; }
  if (!box.querySelector('.hero')) { box.innerHTML = HERO_HTML; M.hero.key = null; }
  const pid = S.pid, st = S.proj.state || {};
  const key = [pid, S.proj.has_final, S.proj.has_preview, st.thumbnail || ''].join('|');
  if (key !== M.hero.key) {
    M.hero.key = key;
    if (M.hero.pid !== pid) M.hero.data = null;
    M.hero.pid = pid;
    fetchMidia(pid).then(d => {
      if (M.hero.key !== key || S.pid !== pid) return;   // resposta atrasada
      M.hero.data = d; paintHero();
      if (!document.querySelector('#card-thumbnail .thumb-ops')) renderThumbs();
    }).catch(() => {   // rota nova ausente = servidor antigo no ar
      const v = box.querySelector('.hero-vid');
      if (v && !v.querySelector('video')) v.innerHTML = `<div class="hero-empty dim">${SERVIDOR_VELHO}</div>`;
    });
  }
  paintHero();
}

function paintHero() {
  const box = el('visao-hero');
  if (!box.querySelector('.hero') || !S.proj) return;
  const d = M.hero.data, pid = S.pid;
  // vídeo principal
  const vid = box.querySelector('.hero-vid'), meta = box.querySelector('.hero-meta');
  if (d && d.principal) {
    const url = mediaUrl(d.principal, pid);
    let v = vid.querySelector('video');
    if (!v) { vid.innerHTML = '<video controls preload="metadata"></video>'; v = vid.querySelector('video'); }
    if (v.dataset.url !== url) { v.dataset.url = url; v.src = url; }   // só troca se a URL mudou
    const a = d.arquivos.find(x => x.path === d.principal);
    meta.textContent = `${d.principal.startsWith('final') ? 'final' : 'preview'}${a ? ' · ' + fmtData(a.mtime) : ''}`;
  } else if (d || !vid.querySelector('video')) {
    vid.innerHTML = '<div class="hero-empty dim">ainda sem render</div>'; meta.textContent = '';
  }
  // amostras, rascunhos e versões anteriores: os outros vídeos do projeto, mais recentes primeiro
  const outros = d ? d.arquivos.filter(x => x.tipo === 'video' && x.path !== d.principal && (x.pasta === '' || /^amostras?(\/|$)/.test(x.pasta))).sort((x, y) => y.mtime - x.mtime).slice(0, 8) : [];
  const ob = box.querySelector('.hero-outros'), okey = outros.map(x => x.path + x.mtime).join('|');
  if (ob.dataset.k !== okey) {
    ob.dataset.k = okey;
    ob.innerHTML = outros.length ? '<span class="dim">amostras e versões:</span> ' + outros.map((x, i) =>
      `<button class="hero-outro" data-i="${i}" title="${escapeHtml(x.path)} · ${fmtData(x.mtime)}">▶ ${escapeHtml(x.path)}</button>`).join('') : '';
    ob.onclick = ev => {
      const b = ev.target.closest('.hero-outro');
      if (b) openLightbox(outros.map(x => ({ url: mediaUrl(x.path, pid), tipo: 'video', legenda: `${x.path} · ${fmtData(x.mtime)}` })), +b.dataset.i);
    };
  }
  // thumbnail
  const tb = box.querySelector('.hero-thumb');
  if (d && d.thumbnail) {
    const url = mediaUrl(d.thumbnail, pid), img = tb.querySelector('img');
    if (img.dataset.url !== url) { img.dataset.url = url; img.src = url; }
    tb.onclick = () => openLightbox([{ url, tipo: 'image', legenda: 'thumbnail · ' + nomeArq(d.thumbnail) }], 0);
    tb.hidden = false;
  } else tb.hidden = true;
  // render em andamento
  const r = (S.proj.state || {}).render, rb = box.querySelector('.hero-render');
  if (!r || !(r.pct < 100)) { rb.hidden = true; return; }
  rb.hidden = false;
  rb.querySelector('.hr-fase').textContent = `${r.fase || 'render'} · ${Math.round(r.pct || 0)}%`;
  rb.querySelector('.hr-seg').textContent = r.seg != null && r.total ? `seg ${r.seg}/${r.total}` : '';
  rb.querySelector('.hr-eta').textContent = r.eta != null ? `ETA ${fmtMSS(r.eta)}` : '';
  rb.querySelector('.hr-bar i').style.width = `${Math.max(0, Math.min(100, r.pct || 0))}%`;
  const lg = rb.querySelector('.hr-log');
  lg.textContent = r.log || ''; lg.hidden = !r.log;
}

// ---- Aba Mídia ----
const TIPOS = [['tudo', 'tudo'], ['video', 'vídeo'], ['image', 'imagem'], ['audio', 'áudio']];

function renderMidia() {
  const pid = S.pid;
  if (!pid) return;
  fetchMidia(pid).then(d => {
    if (S.pid !== pid) return;
    const trilha = ((S.proj.state || {}).audio || {}).trilha || '';
    const sig = JSON.stringify([pid, d, trilha]);
    if (sig === M.aba.sig) return;
    M.aba = { sig, data: d, pid };
    paintMidia();
  }).catch(() => { if (!M.aba.data || M.aba.pid !== pid) el('tab-midia').innerHTML = `<div class="dim" style="padding:16px">${SERVIDOR_VELHO}</div>`; });
}

function cartao(a, pid, idx) {
  const url = mediaUrl(a.path, pid), nome = escapeHtml(nomeArq(a.path));
  const info = `<div class="m-info"><span class="m-nome" title="${escapeHtml(a.path)}">${nome}</span><span class="dim">${fmtBytes(a.bytes)}</span></div>`;
  if (a.tipo === 'image')
    return `<figure class="m-card m-img" data-i="${idx}"><img src="${escapeHtml(url)}" loading="lazy" alt="${nome}">${info}</figure>`;
  if (a.tipo === 'video')
    return `<figure class="m-card m-vid"><video src="${escapeHtml(url)}" preload="none" controls></video>${info}</figure>`;
  return `<figure class="m-card m-aud"><audio src="${escapeHtml(url)}" preload="none" controls></audio>${info}</figure>`;
}

function paintMidia() {
  const box = el('tab-midia'), { data: d, pid } = M.aba;
  if (!d) return;
  const filtro = M.filtro, ok = t => filtro === 'tudo' || t === filtro;
  const grupos = new Map();
  // entregas: o que saiu para Export/ com o nome do vídeo (MP4 final, thumbnails compostas)
  const entregas = (d.entregas || []).filter(a => a.tipo !== 'arquivo').map(a => ({ ...a, path: 'Export/' + a.path, pasta: 'Export (entrega)' }));
  d.arquivos.concat(entregas).filter(a => ok(a.tipo)).forEach(a => {
    if (!grupos.has(a.pasta)) grupos.set(a.pasta, []);
    grupos.get(a.pasta).push(a);
  });
  const pastas = [...grupos.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)));
  const imgs = [];
  const secoes = pastas.map(p => {
    const itens = grupos.get(p);
    const cards = itens.map(a => {
      if (a.tipo === 'image') { imgs.push({ url: mediaUrl(a.path, pid), tipo: 'image', legenda: a.path }); return cartao(a, pid, imgs.length - 1); }
      return cartao(a, pid, -1);
    }).join('');
    return `<details class="m-sec" data-pasta="${escapeHtml(p)}"${M.fechadas.has(p) ? '' : ' open'}>
      <summary>${escapeHtml(p || 'raiz')} <span class="dim">${itens.length}${filtro === 'tudo' && (d.cortadas || {})[p] ? ' de ' + d.cortadas[p] + ' · só os primeiros aparecem' : ''}</span></summary><div class="m-grid">${cards}</div></details>`;
  }).join('');
  const usada = (((S.proj || {}).state || {}).audio || {}).trilha || '';
  const trilhas = ok('audio') && d.trilhas.length ? `<details class="m-sec" data-pasta="\0trilhas"${M.fechadas.has('\0trilhas') ? '' : ' open'}>
    <summary>Trilhas da biblioteca <span class="dim">${d.trilhas.length}</span></summary><div class="m-trilhas">${d.trilhas.map(t => {
      const nome = nomeArq(t.path), emUso = usada && nome.replace(/\.[^.]+$/, '') === usada;
      return `<div class="m-trilha${emUso ? ' em-uso' : ''}"><span class="m-nome" title="${escapeHtml(t.path)}">${escapeHtml(nome)}</span>${emUso ? '<span class="m-tag">em uso</span>' : ''}<span class="dim">${fmtBytes(t.bytes)}</span><audio src="${escapeHtml(mediaUrl('assets/music/' + t.path))}" preload="none" controls></audio></div>`;
    }).join('')}</div></details>` : '';
  const chips = TIPOS.map(([k, n]) => `<button class="m-chip${k === filtro ? ' on' : ''}" data-tipo="${k}">${n}</button>`).join('');
  box.innerHTML = `<div class="m-wrap"><div class="m-filtro">${chips}</div>${secoes || (trilhas ? '' : '<div class="dim m-vazio">nenhuma mídia no projeto</div>')}${trilhas}</div>`;
  box.querySelectorAll('.m-sec').forEach(s => s.addEventListener('toggle', () => {
    s.open ? M.fechadas.delete(s.dataset.pasta) : M.fechadas.add(s.dataset.pasta);
  }));
  box.querySelectorAll('.m-chip').forEach(b => b.onclick = () => { M.filtro = b.dataset.tipo; paintMidia(); });
  box.querySelectorAll('.m-img').forEach(f => f.onclick = () => openLightbox(imgs, +f.dataset.i));
}

// ---- Opções de thumbnail no cartão da etapa (Visão) ----
// thumbs/*.png|jpg do projeto; a escolhida (state.thumbnail) fica marcada; "usar esta" grava no state.
function renderThumbs() {
  const card = document.getElementById('card-thumbnail'), d = M.hero.data;
  if (!card || !d || M.hero.pid !== S.pid) return;
  // thumbnail composta (com texto) fica em Export/; thumbs/ do projeto são só os quadros de origem
  const prontas = (d.entregas || []).filter(a => a.tipo === 'image' && /thumb/i.test(a.path)).map(a => ({ ...a, path: 'Export/' + a.path }));
  const ops = prontas.length ? prontas
    : d.arquivos.filter(a => a.tipo === 'image' && a.pasta === 'thumbs' && !/^previa|^frame/i.test(nomeArq(a.path)));
  if (!ops.length) return;
  const pid = S.pid, atual = (S.proj.state || {}).thumbnail || '';
  const itens = ops.map(a => ({ url: mediaUrl(a.path, pid), tipo: 'image', legenda: a.path }));
  const box = document.createElement('div');
  box.className = 'thumb-ops';
  box.innerHTML = ops.map((a, i) => `<figure class="thumb-op${a.path === atual ? ' on' : ''}">
      <img src="${escapeHtml(itens[i].url)}" alt="" data-i="${i}" loading="lazy" title="clique para ampliar">
      <figcaption>${escapeHtml(nomeArq(a.path).replace(/^.* - (thumb \d+)\.\w+$/i, '$1'))}${a.path === atual ? ' · <b>escolhida</b>' : ` <button class="thumb-usar" data-path="${escapeHtml(a.path)}">usar esta</button>`}</figcaption>
    </figure>`).join('');
  box.onclick = ev => {
    const img = ev.target.closest('img'), b = ev.target.closest('.thumb-usar');
    if (img) openLightbox(itens, +img.dataset.i);
    if (b) postJSON('/api/state', { id: pid }, { thumbnail: b.dataset.path }).then(() => loadProject(pid));
  };
  card.appendChild(box);
}
