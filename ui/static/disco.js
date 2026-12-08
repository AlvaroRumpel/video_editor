// Aba disco: o que ocupa espaço no projeto, o que é regenerável, e mandar para a Lixeira.
// Idempotente: o SSE chama renderDisco() a cada mudança; só busca de novo em "atualizar" ou depois de apagar.
const DK = { pid: null, dados: null, sel: new Set(), carregando: false, erro: null, msg: null };
const DK_CAT = {
  manter: ['manter', 'fonte de verdade ou pago'],
  intermediario: ['intermediário', 'regenerável por script'],
  versao_antiga: ['versão antiga', 'superado'],
  desconhecido: ['desconhecido', 'sem regra: não mexer'],
};
const DK_APAGA = new Set(['intermediario', 'versao_antiga']);

const dkFmt = b => {
  const [v, u] = b >= 1e9 ? [b / 1e9, 'GB'] : b >= 1e6 ? [b / 1e6, 'MB'] : b >= 1e3 ? [b / 1e3, 'KB'] : [b, 'B'];
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 && u !== 'B' ? 1 : 0 })} ${u}`;
};

function renderDisco() {
  if (DK.pid !== S.pid) {
    Object.assign(DK, { pid: S.pid, dados: null, sel: new Set(), erro: null, msg: null });
    dkCarregar(true);
  } else if (!el('tab-disco').querySelector('.dk')) dkDesenhar();
}

async function dkCarregar(primeira) {
  const pid = DK.pid;
  DK.carregando = true; DK.erro = null;
  dkDesenhar();
  try {
    const r = await fetch(api('/api/disco', { id: pid }));
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `erro ${r.status}`);
    const d = await r.json();
    if (DK.pid !== pid) return;
    const apagaveis = new Set(d.itens.filter(i => DK_APAGA.has(i.categoria)).map(i => i.path));
    DK.sel = primeira ? new Set(d.itens.filter(i => i.sugerido).map(i => i.path))
      : new Set([...DK.sel].filter(p => apagaveis.has(p)));   // recarga: mantém a seleção que ainda existe
    DK.dados = d;
  } catch (e) {
    if (DK.pid === pid) DK.erro = String(e.message || e);
  }
  if (DK.pid !== pid) return;
  DK.carregando = false;
  dkDesenhar();
}

function dkDesenhar() {
  const box = el('tab-disco');
  const d = DK.dados;
  if (!d) {
    box.innerHTML = `<div class="dk">${DK.erro
      ? `<div class="dk-erro">não deu para ler o disco: ${escapeHtml(DK.erro)} <button id="dk-atualizar">tentar de novo</button></div>`
      : '<div class="dk-carregando">calculando o tamanho das pastas… (projeto grande leva alguns segundos)</div>'}</div>`;
    const b = el('dk-atualizar'); if (b) b.onclick = () => dkCarregar(true);
    return;
  }
  const porCat = {};
  d.itens.forEach(i => { porCat[i.categoria] = (porCat[i.categoria] || 0) + i.bytes; });
  const liberavel = (porCat.intermediario || 0) + (porCat.versao_antiga || 0);
  const total = d.total_bytes || 1;
  box.innerHTML = `<div class="dk">
    <div class="dk-top">
      <div class="dk-total"><b>${dkFmt(d.total_bytes)}</b> no projeto
        <span class="dk-livre">· dá para liberar <b>${dkFmt(liberavel)}</b></span></div>
      <button id="dk-atualizar" ${DK.carregando ? 'disabled' : ''}>${DK.carregando ? 'calculando…' : 'atualizar'}</button>
    </div>
    ${d.entregue ? '' : '<div class="dk-aviso">projeto em andamento: apagar intermediários obriga a renderizar de novo. Nada vem marcado.</div>'}
    ${DK.erro ? `<div class="dk-erro">${escapeHtml(DK.erro)}</div>` : ''}
    ${DK.msg ? `<div class="dk-msg">${DK.msg}</div>` : ''}
    <div class="dk-barra">${Object.keys(DK_CAT).filter(c => porCat[c]).map(c =>
      `<span class="dk-seg dk-c-${c}" style="width:${(porCat[c] / total * 100).toFixed(2)}%" title="${DK_CAT[c][0]}: ${dkFmt(porCat[c])}"></span>`).join('')}</div>
    <div class="dk-legenda">${Object.keys(DK_CAT).map(c =>
      `<span><i class="dk-dot dk-c-${c}"></i>${DK_CAT[c][0]} <b>${dkFmt(porCat[c] || 0)}</b></span>`).join('')}</div>
    <table class="dk-tab"><thead><tr><th></th><th>caminho</th><th class="dk-num">tamanho</th><th class="dk-num">arquivos</th><th>categoria</th><th>por quê</th></tr></thead>
    <tbody>${d.itens.map((i, k) => `<tr class="dk-row" data-path="${escapeHtml(i.path)}">
      <td>${DK_APAGA.has(i.categoria) ? `<input type="checkbox" class="dk-chk" data-k="${k}" ${DK.sel.has(i.path) ? 'checked' : ''}>` : ''}</td>
      <td class="dk-path">${escapeHtml(i.path)}</td>
      <td class="dk-num">${dkFmt(i.bytes)}</td>
      <td class="dk-num">${i.arquivos.toLocaleString('pt-BR')}</td>
      <td><span class="dk-selo dk-c-${i.categoria}">${DK_CAT[i.categoria] ? DK_CAT[i.categoria][0] : escapeHtml(i.categoria)}</span></td>
      <td class="dk-motivo">${escapeHtml(i.motivo)}</td></tr>`).join('')}</tbody></table>
    <div class="dk-rodape"><span id="dk-resumo"></span><button id="dk-apagar" class="dk-perigo">Mandar para a lixeira</button></div>
  </div>`;
  el('dk-atualizar').onclick = () => { DK.msg = null; dkCarregar(false); };
  box.querySelectorAll('.dk-chk').forEach(c => c.onchange = () => {
    const p = d.itens[+c.dataset.k].path;
    c.checked ? DK.sel.add(p) : DK.sel.delete(p);
    dkResumo();
  });
  el('dk-apagar').onclick = dkConfirmar;
  dkResumo();
}

const dkSelecionados = () => (DK.dados ? DK.dados.itens.filter(i => DK.sel.has(i.path)) : []);

function dkResumo() {
  const s = dkSelecionados();
  el('dk-resumo').textContent = `${s.length} ${s.length === 1 ? 'item' : 'itens'} · ${dkFmt(s.reduce((a, i) => a + i.bytes, 0))} selecionados`;
  el('dk-apagar').disabled = !s.length || DK.carregando;
}

function dkConfirmar() {
  const s = dkSelecionados();
  if (!s.length) return;
  const m = el('modal');
  m.innerHTML = `<div class="modal-box dk-modal"><button class="modal-close" aria-label="fechar">×</button>
    <h3>Mandar ${s.length} ${s.length === 1 ? 'item' : 'itens'} para a lixeira?</h3>
    <ul class="dk-lista">${s.map(i => `<li><span class="dk-path">${escapeHtml(i.path)}</span><span>${dkFmt(i.bytes)}</span></li>`).join('')}</ul>
    <p><b>${dkFmt(s.reduce((a, i) => a + i.bytes, 0))}</b> no total. Vai para a Lixeira do Windows; dá para restaurar de lá.</p>
    ${DK.dados.entregue ? '' : '<p class="dk-aviso">Projeto em andamento: apagar intermediários obriga a renderizar de novo.</p>'}
    <div class="dk-acoes"><button id="dk-cancelar">cancelar</button><button id="dk-confirmar" class="dk-perigo">Mandar para a lixeira</button></div>
  </div>`;
  m.hidden = false;
  el('dk-cancelar').onclick = closeModal;
  el('dk-confirmar').onclick = () => dkApagar(s.map(i => i.path));
}

async function dkApagar(paths) {
  const pid = DK.pid;
  el('dk-confirmar').disabled = true;
  el('dk-confirmar').textContent = 'mandando…';
  let msg;
  try {
    const r = await postJSON('/api/disco/apagar', { id: pid }, { paths });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.detail || `erro ${r.status}`);
    msg = `Liberado <b>${dkFmt(j.bytes)}</b> (${j.apagados.length} ${j.apagados.length === 1 ? 'item' : 'itens'} na Lixeira).`
      + (j.falhas.length ? `<ul class="dk-falhas">${j.falhas.map(f =>
        `<li><span class="dk-path">${escapeHtml(f.path)}</span>: ${escapeHtml(f.erro)}</li>`).join('')}</ul>` : '');
    j.apagados.forEach(p => DK.sel.delete(p));
  } catch (e) {
    msg = `<span class="dk-falha">Nada foi apagado: ${escapeHtml(e.message || e)}</span>`;
  }
  closeModal();
  if (DK.pid !== pid) return;
  DK.msg = msg;
  dkCarregar(false);
}
