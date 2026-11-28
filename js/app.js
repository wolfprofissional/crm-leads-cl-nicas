// =====================================================================
//  Lumi Leads — aplicativo
// =====================================================================
import { CONFIG, ETAPAS, ETAPAS_ABERTAS } from './config.js';
import { createStore, lsGet, lsSet } from './store.js';

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = n => (isFinite(n) ? Math.round(n * 100) : 0) + '%';
const z = n => String(n).padStart(2, '0');
const isoDia = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const hoje = () => isoDia(new Date());
const somarDias = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoDia(new Date(y, m - 1, d + n)); };
const ddmm = iso => { if (!iso) return ''; const [, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}`; };
const dataHora = ts => { const d = new Date(ts); return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`; };
const diasDesde = ts => Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 86400000));
const idade = ts => { const d = diasDesde(ts); return d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d}d`; };
const etapaNome = id => ETAPAS.find(e => e.id === id)?.nome ?? id;
const toLocalInput = ts => { if (!ts) return ''; const d = new Date(ts); return `${isoDia(d)}T${z(d.getHours())}:${z(d.getMinutes())}`; };

const ICON = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3Z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="m20 20-3.5-3.5"/></svg>',
};

// ---------- estado ----------
const state = {
  store: null,
  clinicas: [],
  clinicaId: null,
  leads: [],
  view: lsGet('lumi-view') || 'funil',
  busca: '',
  filtroOrigem: '',
  periodo: 'mes',
};
const clinicaAtual = () => state.clinicas.find(c => c.id === state.clinicaId);

function waLink(lead) {
  let d = String(lead.telefone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 11) d = '55' + d;
  const msg = CONFIG.WHATSAPP_MSG
    .replace('{nome}', (lead.nome || '').trim().split(/\s+/)[0])
    .replace('{clinica}', clinicaAtual()?.nome || '');
  return `https://wa.me/${d}?text=${encodeURIComponent(msg)}`;
}

function toast(msg, tipo = 'ok') {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.dataset.tipo = tipo; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

// =====================================================================
//  Inicialização e login
// =====================================================================
async function boot() {
  document.title = CONFIG.APP_NAME;
  state.store = await createStore();
  if (state.store.demo) return entrar();
  state.store.onRecovery(renderNovaSenha);
  try {
    const sessao = await state.store.getSession();
    if (location.hash.includes('type=recovery')) return renderNovaSenha();
    sessao ? entrar() : renderLogin();
  } catch (e) {
    renderErro('Não foi possível conectar ao banco de dados.', e.message);
  }
}

function telaCentral(html) {
  document.body.innerHTML = `<main class="auth"><div class="auth-card">
    <div class="brand brand-lg"><span class="brand-dot"></span>${esc(CONFIG.APP_NAME)}</div>${html}</div></main>
    <div id="toast" role="status" aria-live="polite"></div>`;
}

function renderLogin() {
  telaCentral(`
    <p class="muted">Entre para ver os leads da sua clínica.</p>
    <form id="f-login" class="stack">
      <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
      <label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
      <p class="erro" id="login-erro" hidden></p>
      <button class="btn btn-primary" type="submit">Entrar</button>
      <button class="link" type="button" id="esqueci">Esqueci minha senha</button>
    </form>`);
  $('#f-login').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = e.submitter;
    btn.disabled = true; btn.textContent = 'Entrando…';
    try { await state.store.signIn(f.get('email').trim(), f.get('senha')); entrar(); }
    catch (err) { const p = $('#login-erro'); p.textContent = err.message; p.hidden = false; btn.disabled = false; btn.textContent = 'Entrar'; }
  });
  $('#esqueci').addEventListener('click', async () => {
    const email = $('#f-login [name=email]').value.trim();
    if (!email) { toast('Digite seu e-mail primeiro.', 'erro'); return; }
    try { await state.store.resetPassword(email); toast('Enviamos um link para o seu e-mail.'); }
    catch (err) { toast(err.message, 'erro'); }
  });
}

function renderNovaSenha() {
  telaCentral(`
    <p class="muted">Crie uma nova senha.</p>
    <form id="f-senha" class="stack">
      <label>Nova senha<input name="senha" type="password" minlength="6" required autocomplete="new-password"></label>
      <button class="btn btn-primary" type="submit">Salvar senha</button>
    </form>`);
  $('#f-senha').addEventListener('submit', async e => {
    e.preventDefault();
    try { await state.store.updatePassword(new FormData(e.target).get('senha')); history.replaceState(null, '', location.pathname); entrar(); }
    catch (err) { toast(err.message, 'erro'); }
  });
}

function renderErro(titulo, detalhe) {
  telaCentral(`<p><strong>${esc(titulo)}</strong></p><p class="muted small">${esc(detalhe || '')}</p>
    <button class="btn" id="recarregar">Tentar de novo</button>`);
  $('#recarregar').onclick = () => location.reload();
}

async function entrar() {
  try { state.clinicas = await state.store.listClinicas(); }
  catch (e) { return renderErro('Erro ao carregar suas clínicas.', e.message); }
  if (!state.clinicas.length) {
    telaCentral(`<p>Seu acesso ainda não está ligado a nenhuma clínica.</p>
      <p class="muted small">Fale com a agência para liberar o seu usuário.</p>
      <button class="btn" id="sair">Sair</button>`);
    $('#sair').onclick = sair;
    return;
  }
  const salva = lsGet('lumi-clinica');
  state.clinicaId = state.clinicas.find(c => c.id === salva)?.id || state.clinicas[0].id;
  renderShell();
  await carregarLeads();
}

async function sair() { await state.store.signOut(); location.reload(); }

async function carregarLeads() {
  $('#view').innerHTML = '<div class="carregando">Carregando…</div>';
  try { state.leads = await state.store.listLeads(state.clinicaId); renderView(); }
  catch (e) { $('#view').innerHTML = `<div class="vazio">Erro ao carregar leads: ${esc(e.message)}</div>`; }
}

// =====================================================================
//  Estrutura da página
// =====================================================================
const ABAS = [
  { id: 'funil', nome: 'Funil' },
  { id: 'retornos', nome: 'Retornos' },
  { id: 'resultados', nome: 'Resultados' },
];

function renderShell() {
  const demo = state.store.demo;
  const seletor = state.clinicas.length > 1
    ? `<select id="sel-clinica" class="sel-clinica" aria-label="Clínica">${state.clinicas.map(c =>
        `<option value="${esc(c.id)}" ${c.id === state.clinicaId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`
    : `<span class="clinica-nome">${esc(clinicaAtual().nome)}</span>`;

  document.body.innerHTML = `
    ${demo ? `<div class="demo-bar">Modo demonstração — dados de exemplo, salvos só neste navegador.
      <button class="link" id="demo-reset">Restaurar exemplo</button></div>` : ''}
    <header class="topo">
      <div class="topo-esq">
        <div class="brand"><span class="brand-dot"></span>${esc(CONFIG.APP_NAME)}</div>
        ${seletor}
      </div>
      <nav class="abas" role="tablist">${ABAS.map(a =>
        `<button role="tab" data-aba="${a.id}" aria-selected="${state.view === a.id}">${a.nome}<span class="aba-badge" data-badge="${a.id}"></span></button>`).join('')}
      </nav>
      <div class="topo-dir">
        <button class="btn btn-primary" data-action="novo">${ICON.plus}<span>Novo lead</span></button>
        ${demo ? '' : '<button class="btn btn-ghost" id="sair">Sair</button>'}
      </div>
    </header>
    <main id="view"></main>
    <div id="drawer-wrap" hidden><div class="drawer-fundo" data-action="fechar"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Lead"></aside></div>
    <div id="toast" role="status" aria-live="polite"></div>`;

  $('#sel-clinica')?.addEventListener('change', e => {
    state.clinicaId = e.target.value; lsSet('lumi-clinica', state.clinicaId); carregarLeads();
  });
  $('#sair')?.addEventListener('click', sair);
  $('#demo-reset')?.addEventListener('click', async () => { state.store.reset(); await carregarLeads(); toast('Dados de exemplo restaurados.'); });
  document.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => {
    state.view = b.dataset.aba; lsSet('lumi-view', state.view);
    document.querySelectorAll('[data-aba]').forEach(x => x.setAttribute('aria-selected', x === b));
    renderView();
  }));

  // cliques gerais (delegação)
  document.body.addEventListener('click', e => {
    if (e.target.closest('a[href]')) return;
    const a = e.target.closest('[data-action]'); if (!a) return;
    const id = a.dataset.id, lead = state.leads.find(l => l.id === id);
    switch (a.dataset.action) {
      case 'novo': abrirLead(null); break;
      case 'abrir': if (lead) abrirLead(lead); break;
      case 'fechar': fecharDrawer(); break;
      case 'adiar': if (lead) adiar(lead, Number(a.dataset.dias)); break;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') fecharDrawer();
    if (e.key === 'Enter' && e.target.classList?.contains('card')) {
      const lead = state.leads.find(l => l.id === e.target.dataset.id); if (lead) abrirLead(lead);
    }
  });
  ligarArrastar();
}

function atualizarBadges() {
  const h = hoje();
  const n = state.leads.filter(l => ETAPAS_ABERTAS.includes(l.etapa) && l.proximo_retorno && l.proximo_retorno <= h).length;
  const b = document.querySelector('[data-badge="retornos"]');
  if (b) { b.textContent = n || ''; b.hidden = !n; }
}

function renderView() {
  atualizarBadges();
  const v = $('#view');
  if (state.view === 'retornos') v.innerHTML = viewRetornos();
  else if (state.view === 'resultados') v.innerHTML = viewResultados();
  else v.innerHTML = viewFunil();
  ligarFiltros();
}

function ligarFiltros() {
  const busca = $('#busca');
  if (busca) busca.addEventListener('input', e => {
    state.busca = e.target.value;
    const pos = e.target.selectionStart;
    renderView();
    const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos);
  });
  $('#f-origem')?.addEventListener('change', e => { state.filtroOrigem = e.target.value; renderView(); });
  $('#f-periodo')?.addEventListener('change', e => { state.periodo = e.target.value; renderView(); });
}

// =====================================================================
//  FUNIL
// =====================================================================
function filtrados() {
  const q = state.busca.trim().toLowerCase();
  return state.leads.filter(l =>
    (!state.filtroOrigem || l.origem === state.filtroOrigem) &&
    (!q || [l.nome, l.telefone, l.procedimento].join(' ').toLowerCase().includes(q)));
}

function badgeRetorno(l) {
  if (l.etapa === 'agendado' && l.data_avaliacao) return `<span class="tag tag-info">Avaliação ${dataHora(l.data_avaliacao)}</span>`;
  if (!ETAPAS_ABERTAS.includes(l.etapa) || !l.proximo_retorno) return '';
  const h = hoje();
  if (l.proximo_retorno < h) return `<span class="tag tag-alerta">Atrasado · ${ddmm(l.proximo_retorno)}</span>`;
  if (l.proximo_retorno === h) return `<span class="tag tag-hoje">Retornar hoje</span>`;
  return `<span class="tag">Retorno ${ddmm(l.proximo_retorno)}</span>`;
}

function card(l) {
  const wa = waLink(l);
  return `<article class="card" draggable="true" data-id="${esc(l.id)}" data-action="abrir" tabindex="0">
    <div class="card-top"><strong>${esc(l.nome)}</strong><span class="idade">${idade(l.criado_em)}</span></div>
    ${l.procedimento ? `<div class="card-proc">${esc(l.procedimento)}</div>` : ''}
    <div class="card-meta">
      <span class="chip">${esc(l.origem)}</span>
      ${badgeRetorno(l)}
      ${l.etapa === 'fechou' && l.valor ? `<span class="valor">${brl(l.valor)}</span>` : ''}
      ${l.etapa === 'perdido' && l.motivo_perda ? `<span class="tag">${esc(l.motivo_perda)}</span>` : ''}
    </div>
    ${wa ? `<a class="wa" href="${esc(wa)}" target="_blank" rel="noopener" title="Chamar no WhatsApp" aria-label="Chamar ${esc(l.nome)} no WhatsApp">${ICON.wa}</a>` : ''}
  </article>`;
}

function viewFunil() {
  const lista = filtrados();
  const cols = ETAPAS.map(e => {
    let itens = lista.filter(l => l.etapa === e.id);
    const final = e.id === 'fechou' || e.id === 'perdido';
    if (final) itens = itens.filter(l => diasDesde(l.atualizado_em) <= 30);
    const soma = e.id === 'fechou' ? itens.reduce((s, l) => s + (Number(l.valor) || 0), 0) : 0;
    return `<section class="col col-${e.id}" data-etapa="${e.id}">
      <header class="col-head">
        <span class="col-nome">${esc(e.nome)}</span>
        <span class="col-count">${itens.length}</span>
      </header>
      ${final ? `<div class="col-sub">${e.id === 'fechou' ? brl(soma) + ' · ' : ''}últimos 30 dias</div>` : ''}
      <div class="col-body" data-etapa="${e.id}">
        ${itens.map(card).join('') || '<div class="col-vazia">Arraste um lead para cá</div>'}
      </div>
    </section>`;
  }).join('');

  return `<div class="barra">
      <label class="busca">${ICON.search}<input id="busca" type="search" placeholder="Buscar nome, telefone ou procedimento" value="${esc(state.busca)}"></label>
      <select id="f-origem" aria-label="Filtrar por origem">
        <option value="">Todas as origens</option>
        ${CONFIG.ORIGENS.map(o => `<option ${o === state.filtroOrigem ? 'selected' : ''}>${esc(o)}</option>`).join('')}
      </select>
    </div>
    <div class="kanban">${cols}</div>`;
}

function ligarArrastar() {
  let arrastandoId = null;
  document.body.addEventListener('dragstart', e => {
    const c = e.target.closest?.('.card'); if (!c) return;
    arrastandoId = c.dataset.id; c.classList.add('arrastando');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', arrastandoId); } catch {}
  });
  document.body.addEventListener('dragend', e => {
    e.target.closest?.('.card')?.classList.remove('arrastando');
    document.querySelectorAll('.col-body.sobre').forEach(x => x.classList.remove('sobre'));
  });
  document.body.addEventListener('dragover', e => {
    const b = e.target.closest?.('.col-body'); if (!b || !arrastandoId) return;
    e.preventDefault();
    document.querySelectorAll('.col-body.sobre').forEach(x => x !== b && x.classList.remove('sobre'));
    b.classList.add('sobre');
  });
  document.body.addEventListener('drop', e => {
    const b = e.target.closest?.('.col-body'); if (!b || !arrastandoId) return;
    e.preventDefault(); b.classList.remove('sobre');
    const id = arrastandoId; arrastandoId = null;
    moverEtapa(id, b.dataset.etapa);
  });
}

async function moverEtapa(id, etapa) {
  const lead = state.leads.find(l => l.id === id);
  if (!lead || lead.etapa === etapa) return;
  if (etapa === 'fechou' && !lead.valor) return abrirLead(lead, { etapa: 'fechou', foco: 'valor' });
  if (etapa === 'perdido') return abrirLead(lead, { etapa: 'perdido', foco: 'motivo_perda' });
  if (etapa === 'agendado' && !lead.data_avaliacao) return abrirLead(lead, { etapa: 'agendado', foco: 'data_avaliacao' });
  await salvar(lead, { etapa }, `Movido para “${etapaNome(etapa)}”`);
}

async function salvar(lead, patch, msg) {
  try {
    const novo = await state.store.updateLead(lead.id, patch);
    state.leads = state.leads.map(l => l.id === lead.id ? novo : l);
    renderView(); if (msg) toast(msg);
    return novo;
  } catch (e) { toast('Erro ao salvar: ' + e.message, 'erro'); }
}

async function adiar(lead, dias) {
  const base = lead.proximo_retorno && lead.proximo_retorno > hoje() ? lead.proximo_retorno : hoje();
  const data = dias === 0 ? null : somarDias(base, dias);
  await salvar(lead, { proximo_retorno: data }, data ? `Retorno marcado para ${ddmm(data)}` : 'Retorno removido');
}

// =====================================================================
//  FICHA DO LEAD (gaveta lateral)
// =====================================================================
function abrirLead(lead, preset = {}) {
  const novo = !lead;
  const l = { origem: CONFIG.ORIGENS[0], etapa: 'novo', ...(lead || {}), ...(preset.etapa ? { etapa: preset.etapa } : {}) };
  const wa = lead ? waLink(lead) : null;
  const h = hoje();

  $('.drawer').innerHTML = `
    <header class="drawer-head">
      <h2>${novo ? 'Novo lead' : esc(l.nome)}</h2>
      <button class="icon-btn" data-action="fechar" aria-label="Fechar">${ICON.x}</button>
    </header>
    <form id="f-lead" class="drawer-body" novalidate>
      ${wa ? `<a class="btn btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}Chamar no WhatsApp</a>` : ''}

      <fieldset class="etapas">
        <legend>Etapa</legend>
        <div class="seg">${ETAPAS.map(e => `
          <label class="seg-op seg-${e.id}"><input type="radio" name="etapa" value="${e.id}" ${l.etapa === e.id ? 'checked' : ''}><span>${esc(e.nome)}</span></label>`).join('')}
        </div>
      </fieldset>

      <div class="grid2">
        <label class="span2">Nome *<input name="nome" required value="${esc(l.nome)}" autocomplete="off"></label>
        <label>WhatsApp<input name="telefone" type="tel" inputmode="tel" placeholder="(31) 99999-9999" value="${esc(l.telefone)}"></label>
        <label>Origem<select name="origem">${CONFIG.ORIGENS.map(o => `<option ${o === l.origem ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
        <label class="span2">Procedimento de interesse<input name="procedimento" list="procs" value="${esc(l.procedimento)}" autocomplete="off">
          <datalist id="procs">${CONFIG.PROCEDIMENTOS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
      </div>

      <div class="grid2">
        <label class="campo-agendado">Data da avaliação<input name="data_avaliacao" type="datetime-local" value="${toLocalInput(l.data_avaliacao)}"></label>
        <label class="campo-valor">Valor (R$)<input name="valor" type="number" min="0" step="50" inputmode="decimal" placeholder="Orçamento ou valor fechado" value="${l.valor ?? ''}"></label>
        <label class="campo-perdido span2">Motivo da perda<select name="motivo_perda"><option value="">Selecione…</option>
          ${CONFIG.MOTIVOS_PERDA.map(m => `<option ${m === l.motivo_perda ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      </div>

      <div class="retorno-box campo-aberto">
        <label>Próximo retorno<input name="proximo_retorno" type="date" value="${esc(l.proximo_retorno || '')}"></label>
        <div class="atalhos">
          <button type="button" class="chip-btn" data-ret="${h}">Hoje</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 1)}">Amanhã</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 3)}">3 dias</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 7)}">1 semana</button>
          <button type="button" class="chip-btn" data-ret="">Sem retorno</button>
        </div>
      </div>

      <label>Observações<textarea name="observacoes" rows="3" placeholder="Ex.: prefere horário à noite, quer parcelar…">${esc(l.observacoes)}</textarea></label>

      <p class="erro" id="lead-erro" hidden></p>
      <div class="acoes">
        ${novo ? '' : '<button type="button" class="btn btn-ghost perigo" id="excluir">Excluir</button>'}
        <span class="flex1"></span>
        <button type="button" class="btn" data-action="fechar">Cancelar</button>
        <button type="submit" class="btn btn-primary">${novo ? 'Cadastrar lead' : 'Salvar'}</button>
      </div>

      ${novo ? '' : `<section class="hist">
        <h3>Histórico</h3>
        <div class="nota-nova"><input id="nota-txt" placeholder="Anotar contato (ex.: mandei valores)"><button type="button" class="btn" id="nota-add">Anotar</button></div>
        <ul id="hist-lista" class="hist-lista"><li class="muted small">Carregando…</li></ul>
        <p class="muted small">Criado em ${dataHora(l.criado_em)}</p>
      </section>`}
    </form>`;

  $('#drawer-wrap').hidden = false;
  requestAnimationFrame(() => $('#drawer-wrap').classList.add('aberto'));
  const form = $('#f-lead');
  const atualizarCampos = () => {
    const etapa = form.etapa.value;
    form.dataset.etapa = etapa;
  };
  form.addEventListener('change', e => { if (e.target.name === 'etapa') atualizarCampos(); });
  atualizarCampos();
  form.querySelectorAll('[data-ret]').forEach(b => b.addEventListener('click', () => { form.proximo_retorno.value = b.dataset.ret; }));
  form.addEventListener('submit', e => { e.preventDefault(); enviarLead(form, lead); });

  const exc = $('#excluir');
  exc?.addEventListener('click', async () => {
    if (!exc.dataset.confirmar) { exc.dataset.confirmar = '1'; exc.textContent = 'Confirmar exclusão'; return; }
    try {
      await state.store.deleteLead(lead.id);
      state.leads = state.leads.filter(x => x.id !== lead.id);
      fecharDrawer(); renderView(); toast('Lead excluído.');
    } catch (err) { toast('Erro ao excluir: ' + err.message, 'erro'); }
  });

  if (lead) {
    carregarHistorico(lead);
    const addNota = async () => {
      const inp = $('#nota-txt'); const t = inp.value.trim(); if (!t) return;
      try { await state.store.addNota(lead, t); inp.value = ''; carregarHistorico(lead); }
      catch (err) { toast('Erro ao anotar: ' + err.message, 'erro'); }
    };
    $('#nota-add').addEventListener('click', addNota);
    $('#nota-txt').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addNota(); } });
  }
  setTimeout(() => (form[preset.foco || 'nome'] || form.nome).focus(), 60);
}

async function carregarHistorico(lead) {
  const ul = $('#hist-lista'); if (!ul) return;
  try {
    const itens = await state.store.listHistorico(lead.id);
    ul.innerHTML = itens.map(h => {
      let txt = h.texto;
      if (h.tipo === 'etapa') {
        const [de, para] = h.texto.split('>');
        txt = de === 'criado' ? `Lead cadastrado em “${etapaNome(para)}”` : `${etapaNome(de)} → ${etapaNome(para)}`;
      }
      return `<li class="hist-${h.tipo}"><span class="hist-data">${dataHora(h.criado_em)}</span><span>${esc(txt)}</span></li>`;
    }).join('') || '<li class="muted small">Nada por aqui ainda.</li>';
  } catch (e) { ul.innerHTML = `<li class="erro">${esc(e.message)}</li>`; }
}

async function enviarLead(form, lead) {
  const f = new FormData(form);
  const erro = $('#lead-erro'); erro.hidden = true;
  const dados = {
    nome: (f.get('nome') || '').trim(),
    telefone: (f.get('telefone') || '').trim(),
    procedimento: (f.get('procedimento') || '').trim(),
    origem: f.get('origem'),
    etapa: f.get('etapa'),
    valor: f.get('valor') === '' ? null : Number(f.get('valor')),
    motivo_perda: f.get('etapa') === 'perdido' ? f.get('motivo_perda') : null,
    proximo_retorno: ETAPAS_ABERTAS.includes(f.get('etapa')) ? f.get('proximo_retorno') : null,
    data_avaliacao: f.get('data_avaliacao') ? new Date(f.get('data_avaliacao')).toISOString() : null,
    observacoes: (f.get('observacoes') || '').trim(),
  };
  const falha = msg => { erro.textContent = msg; erro.hidden = false; };
  if (!dados.nome) return falha('Informe o nome do lead.');
  if (dados.etapa === 'fechou' && !(dados.valor > 0)) return falha('Informe o valor fechado para contar nos resultados.');
  if (dados.etapa === 'perdido' && !dados.motivo_perda) return falha('Escolha o motivo da perda.');

  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    if (lead) {
      const novo = await state.store.updateLead(lead.id, dados);
      state.leads = state.leads.map(l => l.id === lead.id ? novo : l);
      toast('Lead atualizado.');
    } else {
      const novo = await state.store.createLead({ ...dados, clinica_id: state.clinicaId });
      state.leads = [novo, ...state.leads];
      toast('Lead cadastrado.');
    }
    fecharDrawer(); renderView();
  } catch (e) { falha('Erro ao salvar: ' + e.message); btn.disabled = false; }
}

function fecharDrawer() {
  const w = $('#drawer-wrap'); if (!w || w.hidden) return;
  w.classList.remove('aberto');
  setTimeout(() => { w.hidden = true; }, 200);
}

// =====================================================================
//  RETORNOS
// =====================================================================
function linhaRetorno(l) {
  const wa = waLink(l);
  return `<li class="ret-item">
    <button class="ret-info" data-action="abrir" data-id="${esc(l.id)}">
      <strong>${esc(l.nome)}</strong>
      <span class="muted small">${esc(l.procedimento || 'Sem procedimento')} · ${esc(etapaNome(l.etapa))} · ${esc(l.origem)}</span>
    </button>
    <div class="ret-acoes">
      ${badgeRetorno(l)}
      ${wa ? `<a class="btn btn-wa btn-sm" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}<span>WhatsApp</span></a>` : ''}
      ${l.etapa === 'agendado' ? '' : `<span class="adiar" aria-label="Adiar retorno">
        <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="1">+1d</button>
        <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="3">+3d</button>
        <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="7">+7d</button>
      </span>`}
    </div>
  </li>`;
}

function viewRetornos() {
  const h = hoje(), sem = somarDias(h, 7);
  const abertos = state.leads.filter(l => ETAPAS_ABERTAS.includes(l.etapa));
  const porData = (a, b) => (a.proximo_retorno || '').localeCompare(b.proximo_retorno || '');
  const grupos = [
    { t: 'Atrasados', d: 'Passou da data combinada', itens: abertos.filter(l => l.proximo_retorno && l.proximo_retorno < h).sort(porData), cls: 'alerta' },
    { t: 'Para hoje', d: '', itens: abertos.filter(l => l.proximo_retorno === h), cls: 'hoje' },
    { t: 'Novos sem retorno marcado', d: 'Leads novos que ainda não têm data de contato', itens: abertos.filter(l => l.etapa === 'novo' && !l.proximo_retorno), cls: '' },
    { t: 'Próximos 7 dias', d: '', itens: abertos.filter(l => l.proximo_retorno > h && l.proximo_retorno <= sem).sort(porData), cls: '' },
  ];
  const agendados = abertos.filter(l => l.etapa === 'agendado' && l.data_avaliacao && l.data_avaliacao.slice(0, 10) >= h)
    .sort((a, b) => a.data_avaliacao.localeCompare(b.data_avaliacao));

  const total = grupos[0].itens.length + grupos[1].itens.length;
  return `<div class="pagina">
    <div class="pagina-head">
      <h1>Retornos</h1>
      <p class="muted">${total ? `Você tem <strong>${total}</strong> contato${total > 1 ? 's' : ''} para fazer hoje.` : 'Tudo em dia por hoje. 🎉'}</p>
    </div>
    ${grupos.map(g => g.itens.length ? `<section class="grupo grupo-${g.cls}">
        <h2>${g.t} <span class="col-count">${g.itens.length}</span></h2>
        ${g.d ? `<p class="muted small">${g.d}</p>` : ''}
        <ul class="ret-lista">${g.itens.map(linhaRetorno).join('')}</ul>
      </section>` : '').join('')}
    ${agendados.length ? `<section class="grupo"><h2>Avaliações agendadas <span class="col-count">${agendados.length}</span></h2>
      <ul class="ret-lista">${agendados.map(linhaRetorno).join('')}</ul></section>` : ''}
  </div>`;
}

// =====================================================================
//  RESULTADOS
// =====================================================================
const PERIODOS = [
  { id: 'mes', nome: 'Este mês' },
  { id: 'mes_passado', nome: 'Mês passado' },
  { id: '30', nome: 'Últimos 30 dias' },
  { id: '90', nome: 'Últimos 90 dias' },
  { id: 'tudo', nome: 'Desde o início' },
];

function intervalo(p) {
  const n = new Date(); const fim = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  if (p === 'mes') return [new Date(n.getFullYear(), n.getMonth(), 1), fim];
  if (p === 'mes_passado') return [new Date(n.getFullYear(), n.getMonth() - 1, 1), new Date(n.getFullYear(), n.getMonth(), 1)];
  if (p === '30' || p === '90') return [new Date(fim.getTime() - Number(p) * 86400000), fim];
  return [new Date(0), fim];
}

function barras(itens, sufixo = '') {
  const max = Math.max(1, ...itens.map(i => i.v));
  return `<ul class="barras">${itens.map(i => `
    <li title="${esc(i.rotulo)}: ${i.v}${sufixo ? ' ' + sufixo : ''}${i.extra ? ' · ' + esc(i.extra) : ''}">
      <span class="barra-rotulo">${esc(i.rotulo)}</span>
      <span class="barra-trilho"><span class="barra-fill" style="width:${Math.max(2, (i.v / max) * 100)}%"></span></span>
      <span class="barra-valor">${i.v}${i.extra ? `<span class="muted"> · ${esc(i.extra)}</span>` : ''}</span>
    </li>`).join('')}</ul>`;
}

function viewResultados() {
  const [ini, fim] = intervalo(state.periodo);
  const dentro = ts => { if (!ts) return false; const t = new Date(ts); return t >= ini && t < fim; };
  const doPeriodo = state.leads.filter(l => dentro(l.criado_em));
  const fechados = state.leads.filter(l => l.etapa === 'fechou' && dentro(l.fechado_em));
  const faturamento = fechados.reduce((s, l) => s + (Number(l.valor) || 0), 0);
  const avaliacoes = doPeriodo.filter(l => ['agendado', 'compareceu', 'fechou'].includes(l.etapa)).length;
  const fechadosDoPeriodo = doPeriodo.filter(l => l.etapa === 'fechou').length;
  const conv = doPeriodo.length ? fechadosDoPeriodo / doPeriodo.length : 0;
  const ticket = fechados.length ? faturamento / fechados.length : 0;

  const contar = (arr, chave) => {
    const m = new Map();
    arr.forEach(l => { const k = l[chave] || 'Não informado'; m.set(k, (m.get(k) || 0) + 1); });
    return m;
  };
  const porOrigem = contar(doPeriodo, 'origem');
  const fechPorOrigem = contar(doPeriodo.filter(l => l.etapa === 'fechou'), 'origem');
  const origens = [...porOrigem.entries()].sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ rotulo: k, v, extra: `${fechPorOrigem.get(k) || 0} fechado${(fechPorOrigem.get(k) || 0) === 1 ? '' : 's'}` }));
  const procs = [...contar(doPeriodo, 'procedimento').entries()].sort((a, b) => b[1] - a[1]).slice(0, 7)
    .map(([k, v]) => ({ rotulo: k, v }));
  const situacao = ETAPAS.map(e => ({ rotulo: e.nome, v: doPeriodo.filter(l => l.etapa === e.id).length }));
  const perdas = [...contar(doPeriodo.filter(l => l.etapa === 'perdido'), 'motivo_perda').entries()]
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ rotulo: k, v }));

  const kpi = (rot, val, sub = '') => `<div class="kpi"><span class="kpi-rot">${rot}</span><span class="kpi-val">${val}</span>${sub ? `<span class="kpi-sub">${sub}</span>` : ''}</div>`;

  return `<div class="pagina">
    <div class="pagina-head linha">
      <h1>Resultados</h1>
      <select id="f-periodo" aria-label="Período">${PERIODOS.map(p => `<option value="${p.id}" ${p.id === state.periodo ? 'selected' : ''}>${p.nome}</option>`).join('')}</select>
    </div>
    <div class="kpis">
      ${kpi('Leads recebidos', doPeriodo.length)}
      ${kpi('Avaliações', avaliacoes, 'agendadas, realizadas ou fechadas')}
      ${kpi('Vendas fechadas', fechados.length)}
      ${kpi('Faturamento', brl(faturamento))}
      ${kpi('Conversão', pct(conv), 'leads do período que fecharam')}
      ${kpi('Ticket médio', brl(ticket))}
    </div>
    ${doPeriodo.length ? `<div class="graficos">
      <section class="painel"><h2>De onde vêm os leads</h2>${barras(origens, 'leads')}</section>
      <section class="painel"><h2>Onde estão os leads agora</h2>${barras(situacao, 'leads')}</section>
      <section class="painel"><h2>Procedimentos mais procurados</h2>${barras(procs, 'leads')}</section>
      <section class="painel"><h2>Por que perdemos</h2>${perdas.length ? barras(perdas, 'leads') : '<p class="muted small">Nenhum lead perdido no período.</p>'}</section>
    </div>` : '<div class="vazio">Nenhum lead recebido neste período.</div>'}
  </div>`;
}

boot();
