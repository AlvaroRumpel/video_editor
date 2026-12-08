// Modal "Novo vídeo": passo 1 = intenção, passo 2 = só os campos dela.
const INTENCOES = [
  { id: 'roteiro', titulo: 'Começar pelo roteiro', desc: 'Tema, duração e público: o Claude pesquisa e escreve o roteiro antes de você gravar.' },
  { id: 'gravado', titulo: 'Tenho o vídeo gravado', desc: 'Escolha o bruto e o formato de edição; o Claude transcreve e edita.' },
  { id: 'ads', titulo: 'Ad/Reel sem gravação', desc: 'Só briefing e fontes: o Claude monta o vídeo a partir de texto, imagens e motion.' },
  { id: 'pauta', titulo: 'Pauta do mês', desc: 'Ideias de posts do mês para uma marca, com dados.' },
  { id: 'referencia', titulo: 'A partir de uma referência', desc: 'Um Reel/Short que você curtiu vira conceitos de ad (A/B/C).' },
];

const campo = (id, rotulo, ctl, dica = '') =>
  `<label class="novo-campo">${rotulo}${ctl}${dica ? `<small class="dim">${dica}</small>` : ''}<small class="novo-erro" data-erro="${id}" hidden></small></label>`;
const txt = (id, ph = '', tipo = 'text', extra = '') => `<input type="${tipo}" id="new-${id}" placeholder="${escapeHtml(ph)}" ${extra}>`;
const area = (id, ph) => `<textarea id="new-${id}" placeholder="${escapeHtml(ph)}"></textarea>`;
const opts = (arr, vazio) => (vazio ? `<option value="">${vazio}</option>` : '') +
  arr.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');

function novoToast(msg) {
  document.querySelector('.novo-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'novo-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}

function novoPasso1() {
  el('modal').innerHTML = `<div class="modal-box novo-box">
    <button class="modal-close">×</button>
    <h3>Novo vídeo</h3>
    <p class="dim">Por onde você quer começar?</p>
    <div class="novo-cards">${INTENCOES.map(i =>
      `<button class="novo-card" data-intencao="${i.id}"><b>${i.titulo}</b><span>${i.desc}</span></button>`).join('')}</div>
  </div>`;
  el('modal').hidden = false;
  el('modal').querySelectorAll('.novo-card').forEach(b =>
    b.addEventListener('click', () => novoPasso2(b.dataset.intencao)));
}

async function novoPasso2(id) {
  const I = INTENCOES.find(x => x.id === id);
  const [brutos, formats, refs] = await Promise.all([getJSON('/api/brutos'), loadFormats(), getJSON('/api/brutos-ref')]);
  const campos = {
    roteiro: [campo('descricao', 'Tema', area('descricao', 'sobre o que é o vídeo')),
      campo('nome', 'Nome do projeto', txt('nome', 'ex.: prazos-processuais')),
      campo('duracao', 'Duração alvo (min)', txt('duracao', '', 'number', 'min="1" value="8"')),
      campo('publico', 'Público', txt('publico', 'ex.: estudantes de Direito, 1º ano'))],
    gravado: [campo('bruto', 'Vídeo bruto', `<select id="new-bruto">${opts(brutos, brutos.length ? '' : 'nenhum arquivo em bruto/')}</select>`),
      campo('formato', 'Formato de edição', `<select id="new-formato">${opts(formats.map(f => f.name))}</select>`),
      campo('nome', 'Nome do projeto', txt('nome', 'nome do vídeo')),
      campo('descricao', 'Descrição (opcional)', area('descricao', 'o que você quer no vídeo...')),
      campo('fontes', 'Fontes (opcional)', txt('fontes', 'projeto, links, docs de onde tirar as informações'))],
    ads: [campo('nome', 'Nome do projeto', txt('nome', 'nome do ad')),
      campo('descricao', 'Briefing', area('descricao', 'o que o vídeo precisa dizer')),
      campo('fontes', 'Fontes', txt('fontes', 'projeto, links, docs de onde tirar as informações'))],
    pauta: [campo('marca', 'Marca', txt('marca', 'anotus')),
      campo('mes', 'Mês', txt('mes', '', 'month'))],
    referencia: [campo('url', 'URL da referência', txt('url', 'https://www.instagram.com/reel/...')),
      campo('arquivo', 'ou arquivo em bruto/ref', `<select id="new-arquivo">${opts(refs, '—')}</select>`),
      campo('marca', 'Marca', txt('marca', 'anotus')),
      campo('nome', 'Nome do projeto', txt('nome', 'nome do ad')),
      campo('descricao', 'Briefing (opcional)', area('descricao', 'o que o ad precisa dizer'))],
  }[id];
  el('modal').innerHTML = `<div class="modal-box novo-box">
    <button class="modal-close">×</button>
    <h3>${I.titulo}</h3><p class="dim">${I.desc}</p>
    ${campos.join('')}
    <div class="novo-erro novo-erro-geral" id="new-erro" hidden></div>
    <div class="novo-acoes"><button id="new-voltar">Voltar</button>
      <button id="new-send" class="primary" title="Envia o pedido pra fila do Claude">Enviar pedido</button></div>
  </div>`;
  const v = x => (el('new-' + x)?.value || '').trim();
  el('new-voltar').addEventListener('click', novoPasso1);
  el('new-send').addEventListener('click', async () => {
    const body = { formato: id === 'gravado' ? v('formato') : id === 'ads' ? 'padrao-ads' : id,
                   nome: v('nome'), descricao: v('descricao'), fontes: v('fontes') };
    const falta = {};
    if (id === 'roteiro') { body.duracao_min = +v('duracao') || null; body.publico = v('publico');
      if (!body.descricao) falta.descricao = 'informe o tema'; if (!body.nome) falta.nome = 'informe um nome'; }
    else if (id === 'gravado') { body.bruto = v('bruto') || null;
      if (!body.bruto) falta.bruto = 'escolha um bruto'; if (!body.nome) falta.nome = 'informe um nome'; }
    else if (id === 'ads') { body.bruto = null;
      if (!body.nome) falta.nome = 'informe um nome'; if (!body.descricao) falta.descricao = 'escreva o briefing'; }
    else if (id === 'pauta') { body.marca = v('marca'); body.mes = v('mes');
      if (!body.marca) falta.marca = 'informe a marca'; if (!body.mes) falta.mes = 'escolha o mês'; }
    else { body.origem = v('url') || (v('arquivo') ? 'bruto/ref/' + v('arquivo') : ''); body.marca = v('marca');
      if (!body.origem) falta.url = 'informe a URL ou escolha um arquivo'; if (!body.nome) falta.nome = 'informe um nome'; }
    el('modal').querySelectorAll('[data-erro]').forEach(s => {
      s.textContent = falta[s.dataset.erro] || ''; s.hidden = !falta[s.dataset.erro]; });
    el('new-erro').hidden = true;
    if (Object.keys(falta).length) return;
    try {
      const r = await postJSON('/api/new-project', {}, body);
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))).detail) || 'erro ' + r.status);
    } catch (e) {
      el('new-erro').textContent = e.message || String(e); el('new-erro').hidden = false;
      return;
    }
    closeModal();
    novoToast('Pedido enviado — acompanhe na caixa de entrada à direita');
    loadLibrary();
  });
}

el('btn-new').addEventListener('click', novoPasso1);
