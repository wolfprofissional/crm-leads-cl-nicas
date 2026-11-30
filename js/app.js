// =====================================================================
//  Isso! CRM — aplicativo (login, estrutura, ficha do contato e ações)
// =====================================================================
import { CONFIG, ETAPAS, ETAPAS_ABERTAS, T, PERFIL, PERFIS, aplicarPerfil } from './config.js';
import { createStore, lsGet, lsSet } from './store.js';
import { state, clinicaAtual } from './state.js';
import { $, $$, esc, hoje, diaDe, somarDias, diasEntre, ddmm, dataHora, toLocalInput, etapaNome, waLink, toast, logo, ICON } from './util.js';
import * as Funil from './funil.js';
import * as Retornos from './retornos.js';
import * as Resultados from './resultados.js';
import { abrirEquipe } from './equipe.js';
import { renderFicha, lerFicha, validarFicha, ligarFicha, linksRapidos } from './ficha.js';

const VIEWS = { funil: Funil, retornos: Retornos, resultados: Resultados };
const ABAS = [
  { id: 'funil', nome: 'Funil', icon: ICON.funil },
  { id: 'retornos', nome: 'Retornos', icon: ICON.sino },
  { id: 'resultados', nome: 'Resultados', icon: ICON.grafico },
];

// ---------- inicialização e login ----------
async function boot() {
  if (location.hash === '#cadastro' || location.hash === '#entrar') { location.replace('cadastro.html' + location.hash.replace('#cadastro', '')); return; }
  document.title = CONFIG.APP_NAME;
  state.store = await createStore();
  if (state.store.demo) return entrar();
  state.store.onRecovery(renderNovaSenha);
  try {
    const sessao = await state.store.getSession();
    if (location.hash.includes('type=recovery')) return renderNovaSenha();
    sessao ? entrar() : renderLogin();
  } catch (e) { renderErro('Não foi possível conectar ao banco de dados.', e.message); }
}

function telaAuth(html) {
  document.body.innerHTML = `<main class="auth">
    <section class="auth-marca">${logo('logo-grande')}
      <p class="auth-slogan">Cada contato no lugar certo.<br>Cada venda à vista. <em>É isso.</em></p></section>
    <section class="auth-form"><div class="auth-card">${html}</div></section>
  </main><div id="toast" role="status" aria-live="polite"></div>`;
}

function renderLogin() {
  telaAuth(`<h1>Entrar</h1>
    <p class="muted">Use o e-mail e a senha que a agência enviou para você.</p>
    <form id="f-login" class="stack">
      <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
      <label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
      <p class="erro" id="login-erro" hidden></p>
      <button class="btn btn-primary btn-lg" type="submit">Entrar</button>
      <button class="link" type="button" id="esqueci">Esqueci minha senha</button>
    </form>
    <p class="auth-cadastro">Ainda não usa? <a href="cadastro.html">Crie sua conta</a></p>`);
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
  telaAuth(`<h1>Nova senha</h1>
    <form id="f-senha" class="stack">
      <label>Nova senha<input name="senha" type="password" minlength="6" required autocomplete="new-password"></label>
      <button class="btn btn-primary btn-lg" type="submit">Salvar senha</button>
    </form>`);
  $('#f-senha').addEventListener('submit', async e => {
    e.preventDefault();
    try { await state.store.updatePassword(new FormData(e.target).get('senha')); history.replaceState(null, '', location.pathname); entrar(); }
    catch (err) { toast(err.message, 'erro'); }
  });
}

function renderErro(titulo, detalhe) {
  telaAuth(`<h1>Ops.</h1><p><strong>${esc(titulo)}</strong></p><p class="muted small">${esc(detalhe || '')}</p>
    <button class="btn" id="recarregar">Tentar de novo</button>`);
  $('#recarregar').onclick = () => location.reload();
}

async function entrar() {
  try { state.clinicas = await state.store.listClinicas(); }
  catch (e) { return renderErro('Erro ao carregar suas clínicas.', e.message); }
  if (!state.clinicas.length) {
    telaAuth(`<h1>Quase lá</h1><p>Seu acesso ainda não está ligado a nenhuma clínica.</p>
      <p class="muted small">Fale com a agência para liberar o seu usuário.</p><button class="btn" id="sair">Sair</button>`);
    $('#sair').onclick = sair;
    return;
  }
  const salva = lsGet('isso-clinica');
  state.clinicaId = state.clinicas.find(c => c.id === salva)?.id || state.clinicas[0].id;
  aplicarPerfil(clinicaAtual()?.especialidade);
  renderShell();
  await carregarLeads();
}

async function sair() { await state.store.signOut(); if (state.store.demo) location.href = 'cadastro.html#entrar'; else location.reload(); }

function situacao() {
  const c = clinicaAtual() || {};
  if (c.status === 'suspensa') return { bloqueada: true };
  if (c.status === 'teste' && c.teste_ate) {
    const resta = diasEntre(hoje(), c.teste_ate);
    return resta < 0 ? { bloqueada: true, fimTeste: true } : { resta };
  }
  return {};
}

async function carregarLeads() {
  const s = situacao();
  if (s.bloqueada) {
    const wa = CONFIG.WHATSAPP_AGENCIA ? `https://wa.me/${CONFIG.WHATSAPP_AGENCIA}?text=${encodeURIComponent('Olá! Quero continuar usando o Isso! CRM no ' + (clinicaAtual()?.nome || 'minha clínica') + '.')}` : null;
    $('#view').innerHTML = `<div class="vazio vazio-grande"><span class="vazio-mark">isso<span class="bang">!</span></span>
      <strong>${s.fimTeste ? 'Seu teste grátis terminou.' : `O acesso ${PERFIL.localDo} está pausado.`}</strong>
      <span>Seus ${T.pessoas} continuam guardados. Fale com a gente para continuar.</span>
      ${wa ? `<a class="btn btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}Falar no WhatsApp</a>` : ''}</div>`;
    return;
  }
  $('#view').innerHTML = '<div class="carregando">Carregando…</div>';
  try { state.leads = await state.store.listLeads(state.clinicaId); renderView(); }
  catch (e) { $('#view').innerHTML = `<div class="vazio">Erro ao carregar os ${T.pessoas}: ${esc(e.message)}</div>`; }
}

// ---------- estrutura ----------
function renderShell() {
  const demo = state.store.demo;
  const seletor = state.clinicas.length > 1
    ? `<select id="sel-clinica" class="sel-clinica" aria-label="Clínica">${state.clinicas.map(c =>
        `<option value="${esc(c.id)}" ${c.id === state.clinicaId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`
    : `<span class="clinica-nome">${esc(clinicaAtual().nome)}</span>`;

  document.body.innerHTML = `
    <header class="topo">
      <div class="topo-esq">${logo()}${seletor}<span class="selo-perfil">${esc(PERFIL.selo)}</span></div>
      <nav class="abas" role="tablist">${ABAS.map(a =>
        `<button role="tab" data-aba="${a.id}" aria-selected="${state.view === a.id}">${a.icon}<span>${a.nome}</span><b class="aba-badge" data-badge="${a.id}"></b></button>`).join('')}
      </nav>
      <div class="topo-dir">
        <button class="btn btn-ghost-escuro btn-equipe" data-action="equipe" title="Equipe">${ICON.equipe}<span>Equipe</span></button>
        <button class="btn btn-claro" data-action="novo">${ICON.plus}<span>${T.Novo}</span></button>
        ${demo && !state.store.logado ? '<a class="btn btn-ghost-escuro" href="cadastro.html#entrar">Entrar</a>' : '<button class="btn btn-ghost-escuro" id="sair">Sair</button>'}
      </div>
    </header>
    <main id="view"></main>
    <div id="drawer-wrap" hidden><div class="drawer-fundo" data-action="fechar"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Ficha"></aside></div>
    <div id="toast" role="status" aria-live="polite"></div>`;

  $('#sel-clinica')?.addEventListener('change', e => {
    state.clinicaId = e.target.value; lsSet('isso-clinica', state.clinicaId);
    aplicarPerfil(clinicaAtual()?.especialidade); renderShell(); carregarLeads();
  });
  $('#sair')?.addEventListener('click', sair);
  $$('[data-aba]').forEach(b => b.addEventListener('click', () => {
    state.view = b.dataset.aba; lsSet('isso-view', state.view);
    $$('[data-aba]').forEach(x => x.setAttribute('aria-selected', x === b));
    renderView(); window.scrollTo(0, 0);
  }));

  if (renderShell.ligado) return;
  renderShell.ligado = true;
  document.body.addEventListener('click', e => {
    if (e.target.closest('a[href]')) return;
    const a = e.target.closest('[data-action]'); if (!a) return;
    const id = a.dataset.id, lead = state.leads.find(l => l.id === id);
    switch (a.dataset.action) {
      case 'novo': abrirLead(null); break;
      case 'equipe': abrirEquipe(mostrarGaveta); break;
      case 'abrir': if (lead) abrirLead(lead); break;
      case 'fechar': fecharDrawer(); break;
      case 'adiar': if (lead) adiar(lead, Number(a.dataset.dias)); break;
      case 'avancar': if (lead) moverEtapa(lead.id, Funil.PROXIMA[lead.etapa]); break;
      case 'etapa': if (lead) moverEtapa(lead.id, a.dataset.etapa); break;
      case 'agendar': if (lead) abrirLead(lead, { etapa: 'agendado', foco: 'data_avaliacao' }); break;
      case 'faltou': if (lead) salvar(lead, { etapa: 'contato', proximo_retorno: hoje(), data_avaliacao: null }, `Voltou para “Em conversa”. Remarque a ${T.aval} hoje.`); break;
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
  const n = state.leads.filter(l => ETAPAS_ABERTAS.includes(l.etapa) && l.etapa !== 'agendado' && l.proximo_retorno && l.proximo_retorno <= h).length;
  const b = $('[data-badge="retornos"]');
  if (b) b.textContent = n || '';
}

function renderView() {
  if (situacao().bloqueada) return;
  atualizarBadges();
  const v = VIEWS[state.view] || Funil;
  const el = $('#view');
  el.innerHTML = v.render();
  el.dataset.view = state.view;
  v.bind(renderView, { criar });
}

// ---------- arrastar e soltar ----------
function ligarArrastar() {
  let id = null;
  document.body.addEventListener('dragstart', e => {
    const c = e.target.closest?.('.card'); if (!c) return;
    id = c.dataset.id; c.classList.add('arrastando');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', id); } catch {}
  });
  document.body.addEventListener('dragend', e => {
    e.target.closest?.('.card')?.classList.remove('arrastando');
    $$('.col-body.sobre').forEach(x => x.classList.remove('sobre'));
  });
  document.body.addEventListener('dragover', e => {
    const b = e.target.closest?.('.col-body'); if (!b || !id) return;
    e.preventDefault();
    $$('.col-body.sobre').forEach(x => x !== b && x.classList.remove('sobre'));
    b.classList.add('sobre');
  });
  document.body.addEventListener('drop', e => {
    const b = e.target.closest?.('.col-body'); if (!b || !id) return;
    e.preventDefault(); b.classList.remove('sobre');
    const x = id; id = null;
    moverEtapa(x, b.dataset.etapa);
  });
}

// ---------- ações ----------
async function moverEtapa(id, etapa) {
  const lead = state.leads.find(l => l.id === id);
  if (!lead || !etapa || lead.etapa === etapa) return;
  if (etapa === 'fechou' && !lead.valor) return abrirLead(lead, { etapa: 'fechou', foco: 'valor' });
  if (etapa === 'perdido') return abrirLead(lead, { etapa: 'perdido', foco: 'motivo_perda' });
  if (etapa === 'agendado' && !lead.data_avaliacao) return abrirLead(lead, { etapa: 'agendado', foco: 'data_avaliacao' });
  const patch = { etapa };
  if (!ETAPAS_ABERTAS.includes(etapa) || etapa === 'agendado') patch.proximo_retorno = null;
  if (etapa === 'compareceu' && !lead.proximo_retorno) patch.proximo_retorno = somarDias(hoje(), 2);
  await salvar(lead, patch, etapa === 'fechou' ? `${T.Trat} ${T.fechado}. Isso!` : `Movido para “${etapaNome(etapa)}”`);
}

async function salvar(lead, patch, msg) {
  try {
    const novo = await state.store.updateLead(lead.id, patch);
    state.leads = state.leads.map(l => l.id === lead.id ? novo : l);
    renderView(); if (msg) toast(msg);
    return novo;
  } catch (e) { toast('Erro ao salvar: ' + e.message, 'erro'); }
}

async function criar(dados) {
  try {
    const novo = await state.store.createLead({ ...dados, clinica_id: state.clinicaId });
    state.leads = [novo, ...state.leads];
    renderView(); toast(`${T.Pessoa} adicionado.`);
    return true;
  } catch (e) { toast('Erro ao salvar: ' + e.message, 'erro'); return false; }
}

async function adiar(lead, dias) {
  const data = somarDias(hoje(), dias);
  await salvar(lead, { proximo_retorno: data }, `Lembrete para ${dias === 1 ? 'amanhã' : ddmm(data)}.`);
}

// ---------- ficha do contato ----------
function abrirLead(lead, preset = {}) {
  const novo = !lead;
  const l = { origem: CONFIG.ORIGENS[0], etapa: 'novo', ...(lead || {}), ...(preset.etapa ? { etapa: preset.etapa } : {}) };
  const nomeClin = clinicaAtual()?.nome;
  const wa = lead ? waLink(lead, nomeClin) : null;
  const waConf = lead && lead.data_avaliacao && lead.etapa === 'agendado' ? waLink(lead, nomeClin, 'confirma') : null;
  const h = hoje();
  const origens = [...new Set([...CONFIG.ORIGENS, l.origem].filter(Boolean))];

  $('.drawer').innerHTML = `
    <header class="drawer-head">
      <div><p class="sobre">${novo ? T.Novo : esc(etapaNome(lead.etapa))}</p>
      <h2>${novo ? 'Quem chegou?' : esc(l.nome)}</h2></div>
      <button class="icon-btn" data-action="fechar" aria-label="Fechar">${ICON.x}</button>
    </header>
    <form id="f-lead" class="drawer-body" novalidate>
      ${wa ? `<div class="wa-linha">
        <a class="btn btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}Chamar no WhatsApp</a>
        ${waConf ? `<a class="btn btn-wa-claro" href="${esc(waConf)}" target="_blank" rel="noopener">Confirmar ${T.aval}</a>` : ''}
      </div>` : ''}
      ${linksRapidos(lead)}

      <fieldset class="etapas"><legend>Etapa</legend>
        <div class="seg">${ETAPAS.map(e => `<label class="seg-op seg-${e.id}"><input type="radio" name="etapa" value="${e.id}" ${l.etapa === e.id ? 'checked' : ''}><span>${esc(e.nome)}</span></label>`).join('')}</div>
      </fieldset>

      <div class="grid2">
        <label class="span2">Nome *<input name="nome" required value="${esc(l.nome)}" autocomplete="off"></label>
        <label>WhatsApp<input name="telefone" type="tel" inputmode="tel" placeholder="(31) 99999-9999" value="${esc(l.telefone)}"></label>
        <label>Chegou em<input name="chegou" type="date" max="${h}" value="${esc(lead ? diaDe(lead.criado_em) : h)}"></label>
        <label class="span2">De onde veio<select name="origem">${origens.map(o => `<option ${o === l.origem ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
        <label class="span2">${T.Trat} de interesse<input name="procedimento" list="procs" value="${esc(l.procedimento)}" autocomplete="off" placeholder="${esc(PERFIL.exProc)}">
          <datalist id="procs">${CONFIG.PROCEDIMENTOS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
      </div>

      <div class="grid2">
        <label>Data da ${T.aval}<input name="data_avaliacao" type="datetime-local" value="${toLocalInput(l.data_avaliacao)}"></label>
        <label class="campo-fechou">Data do fechamento *<input name="fechou_em" type="date" max="${h}" value="${esc(lead?.fechado_em ? diaDe(lead.fechado_em) : h)}"></label>
        <label class="campo-valor">Valor do ${T.trat} (R$)<input name="valor" type="number" min="0" step="50" inputmode="decimal" placeholder="Orçamento ou valor fechado" value="${l.valor ?? ''}"></label>
        <label class="campo-perdido span2">Por que não fechou?<select name="motivo_perda"><option value="">Selecione…</option>
          ${CONFIG.MOTIVOS_PERDA.map(m => `<option ${m === l.motivo_perda ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      </div>

      <div class="retorno-box campo-aberto">
        <label>Lembrar de retornar em<input name="proximo_retorno" type="date" value="${esc(l.proximo_retorno || '')}"></label>
        <div class="atalhos">
          <button type="button" class="chip-btn" data-ret="${h}">Hoje</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 1)}">Amanhã</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 3)}">3 dias</button>
          <button type="button" class="chip-btn" data-ret="${somarDias(h, 7)}">1 semana</button>
          <button type="button" class="chip-btn" data-ret="">Sem lembrete</button>
        </div>
      </div>

      ${renderFicha(lead)}

      <label>Observações<textarea name="observacoes" rows="3" placeholder="${esc(PERFIL.exObs)}">${esc(l.observacoes)}</textarea></label>

      <p class="erro" id="lead-erro" hidden></p>
      <div class="acoes">
        ${novo ? '' : '<button type="button" class="btn btn-ghost perigo" id="excluir">Excluir</button>'}
        <span class="flex1"></span>
        <button type="button" class="btn" data-action="fechar">Cancelar</button>
        <button type="submit" class="btn btn-primary">${novo ? `Adicionar ${T.pessoa}` : 'Salvar'}</button>
      </div>

      ${novo ? '' : `<section class="hist"><h3>Histórico</h3>
        <div class="nota-nova"><input id="nota-txt" placeholder="${esc(PERFIL.exNota)}"><button type="button" class="btn" id="nota-add">Anotar</button></div>
        <ul id="hist-lista" class="hist-lista"><li class="muted small">Carregando…</li></ul></section>`}
    </form>`;

  const wrap = $('#drawer-wrap');
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('aberto'));
  const form = $('#f-lead');
  const sync = () => { form.dataset.etapa = form.etapa.value; };
  form.addEventListener('change', e => { if (e.target.name === 'etapa') sync(); });
  sync();
  ligarFicha(form);
  $$('[data-ret]', form).forEach(b => b.addEventListener('click', () => { form.proximo_retorno.value = b.dataset.ret; }));
  form.addEventListener('submit', e => { e.preventDefault(); enviarLead(form, lead); });

  const exc = $('#excluir');
  exc?.addEventListener('click', async () => {
    if (!exc.dataset.confirmar) { exc.dataset.confirmar = '1'; exc.textContent = 'Confirmar exclusão'; return; }
    try {
      await state.store.deleteLead(lead.id);
      state.leads = state.leads.filter(x => x.id !== lead.id);
      fecharDrawer(); renderView(); toast(`${T.Pessoa} excluído.`);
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
  setTimeout(() => (form[preset.foco || 'nome'] || form.nome).focus(), 80);
}

async function carregarHistorico(lead) {
  const ul = $('#hist-lista'); if (!ul) return;
  try {
    const itens = await state.store.listHistorico(lead.id);
    ul.innerHTML = itens.map(h => {
      let txt = h.texto;
      if (h.tipo === 'etapa') {
        const [de, para] = h.texto.split('>');
        txt = de === 'criado' ? `Chegou como “${etapaNome(para)}”` : `${etapaNome(de)} → ${etapaNome(para)}`;
      }
      return `<li class="hist-${h.tipo}"><span class="hist-data">${dataHora(h.criado_em)}</span><span>${esc(txt)}</span></li>`;
    }).join('') || '<li class="muted small">Nada por aqui ainda.</li>';
  } catch (e) { ul.innerHTML = `<li class="erro">${esc(e.message)}</li>`; }
}

async function enviarLead(form, lead) {
  const f = new FormData(form);
  const erro = $('#lead-erro'); erro.hidden = true;
  const etapa = f.get('etapa');
  const dados = {
    nome: (f.get('nome') || '').trim(),
    telefone: (f.get('telefone') || '').trim(),
    procedimento: (f.get('procedimento') || '').trim(),
    origem: f.get('origem'),
    etapa,
    valor: f.get('valor') === '' ? null : Number(f.get('valor')),
    motivo_perda: etapa === 'perdido' ? f.get('motivo_perda') : null,
    proximo_retorno: ETAPAS_ABERTAS.includes(etapa) && etapa !== 'agendado' ? f.get('proximo_retorno') : null,
    data_avaliacao: f.get('data_avaliacao') ? new Date(f.get('data_avaliacao')).toISOString() : null,
    observacoes: (f.get('observacoes') || '').trim(),
    extras: lerFicha(form, lead?.extras),
  };
  const falha = msg => { erro.textContent = msg; erro.hidden = false; };
  if (!dados.nome) return falha('Informe o nome.');
  const erroFicha = validarFicha(form);
  if (erroFicha) return falha(erroFicha);

  // datas: guarda ao meio-dia para não "virar" o dia por fuso; mantém o horário original se o dia não mudou
  const meioDia = d => new Date(`${d}T12:00:00`).toISOString();
  const chegou = f.get('chegou') || hoje();
  const fechouEm = f.get('fechou_em') || hoje();
  if (chegou > hoje()) return falha('A data de chegada não pode ser no futuro.');
  if (!lead || diaDe(lead.criado_em) !== chegou) dados.criado_em = lead || chegou !== hoje() ? meioDia(chegou) : new Date().toISOString();
  if (etapa === 'fechou') {
    if (fechouEm > hoje()) return falha('A data do fechamento não pode ser no futuro.');
    if (fechouEm < chegou) return falha('A data do fechamento não pode ser antes da chegada.');
    const mesmoDia = lead?.fechado_em && lead.etapa === 'fechou' && diaDe(lead.fechado_em) === fechouEm;
    if (!mesmoDia) dados.fechado_em = fechouEm === hoje() ? new Date().toISOString() : meioDia(fechouEm);
  }
  if (etapa === 'fechou' && !(dados.valor > 0)) return falha(`Informe o valor do ${T.trat} ${T.fechado} para entrar no faturamento.`);
  if (etapa === 'perdido' && !dados.motivo_perda) return falha('Escolha o motivo.');
  if (etapa === 'agendado' && !dados.data_avaliacao) return falha(`Informe a data da ${T.aval}.`);

  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    if (lead) {
      const novo = await state.store.updateLead(lead.id, dados);
      state.leads = state.leads.map(l => l.id === lead.id ? novo : l);
      toast(etapa === 'fechou' && lead.etapa !== 'fechou' ? `${T.Trat} ${T.fechado}. Isso!` : `${T.Pessoa} atualizado.`);
    } else {
      const novo = await state.store.createLead({ ...dados, clinica_id: state.clinicaId });
      state.leads = [novo, ...state.leads];
      toast(`${T.Pessoa} adicionado.`);
    }
    fecharDrawer(); renderView();
  } catch (e) { falha('Erro ao salvar: ' + e.message); btn.disabled = false; }
}

function mostrarGaveta() {
  const w = $('#drawer-wrap');
  w.hidden = false;
  requestAnimationFrame(() => w.classList.add('aberto'));
}

function fecharDrawer() {
  const w = $('#drawer-wrap'); if (!w || w.hidden) return;
  w.classList.remove('aberto');
  setTimeout(() => { w.hidden = true; }, 220);
}

boot();
