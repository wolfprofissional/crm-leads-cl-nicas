// =====================================================================
//  FUNIL
// =====================================================================
import { CONFIG, ETAPAS, ETAPAS_ABERTAS, T } from './config.js';
import { state, clinicaAtual } from './state.js';
import { $, $$, esc, brl, brlCurto, hoje, ddmm, hora, diaDe, somarDias, diasDesde, ha, waLink, ICON, plural } from './util.js';

import { textoFicha } from './ficha.js';

const PROXIMA = { novo: 'contato', contato: 'agendado', agendado: 'compareceu', compareceu: 'fechou' };

export function filtrados() {
  const q = state.busca.trim().toLowerCase();
  const h = hoje();
  return state.leads.filter(l =>
    (!state.filtroOrigem || l.origem === state.filtroOrigem) &&
    (!state.soAtrasados || (ETAPAS_ABERTAS.includes(l.etapa) && l.proximo_retorno && l.proximo_retorno <= h)) &&
    (!q || [l.nome, l.telefone, l.procedimento, textoFicha(l)].join(' ').toLowerCase().includes(q)));
}

export function badgeRetorno(l) {
  if (l.etapa === 'agendado' && l.data_avaliacao) {
    const k = diaDe(l.data_avaliacao), h = hoje();
    const passou = new Date(l.data_avaliacao) < new Date();
    const quando = k === h ? 'hoje' : k === somarDias(h, 1) ? 'amanhã' : ddmm(k);
    return `<span class="tag ${passou ? 'tag-alerta' : k === h ? 'tag-hoje' : 'tag-info'}">${passou ? `${T.Aval} passou` : T.Aval} ${quando} ${hora(l.data_avaliacao)}</span>`;
  }
  if (!ETAPAS_ABERTAS.includes(l.etapa) || !l.proximo_retorno) return '';
  const h = hoje();
  if (l.proximo_retorno < h) return `<span class="tag tag-alerta">Atrasado desde ${ddmm(l.proximo_retorno)}</span>`;
  if (l.proximo_retorno === h) return `<span class="tag tag-hoje">Retornar hoje</span>`;
  return `<span class="tag">Retorno ${ddmm(l.proximo_retorno)}</span>`;
}

function urgencia(l) {
  const h = hoje();
  if (l.etapa === 'agendado' && l.data_avaliacao) return 1 + new Date(l.data_avaliacao).getTime() / 1e13;
  if (!l.proximo_retorno) return 3;
  if (l.proximo_retorno < h) return 0;
  if (l.proximo_retorno === h) return 1;
  return 2;
}

function card(l) {
  const wa = waLink(l, clinicaAtual()?.nome, l.etapa === 'agendado' ? 'confirma' : 'msg');
  const parado = ETAPAS_ABERTAS.includes(l.etapa) && ['novo', 'contato'].includes(l.etapa) && diasDesde(l.atualizado_em) >= 3;
  const prox = PROXIMA[l.etapa];
  return `<article class="card" draggable="true" data-id="${esc(l.id)}" data-action="abrir" tabindex="0" aria-label="${esc(l.nome)}">
    <div class="card-top">
      <strong class="card-nome">${esc(l.nome)}</strong>
      ${wa ? `<a class="wa" href="${esc(wa)}" target="_blank" rel="noopener" title="${l.etapa === 'agendado' ? `Confirmar ${T.aval}` : 'Chamar'} no WhatsApp" aria-label="WhatsApp de ${esc(l.nome)}">${ICON.wa}</a>` : ''}
    </div>
    <div class="card-proc">${esc(l.procedimento || `${T.Trat} não informado`)}</div>
    <div class="card-meta">
      ${badgeRetorno(l)}
      ${l.etapa === 'fechou' && l.valor ? `<span class="valor">${brl(l.valor)}</span>` : ''}
      ${ETAPAS_ABERTAS.includes(l.etapa) && l.valor ? `<span class="orc">Orçamento ${brlCurto(l.valor)}</span>` : ''}
      ${l.etapa === 'perdido' && l.motivo_perda ? `<span class="tag">${esc(l.motivo_perda)}</span>` : ''}
    </div>
    <div class="card-pe">
      <span class="pe-txt"><span class="origem">${esc(l.origem)}</span>
      <span class="${parado ? 'parado' : ''}">${parado ? `parado há ${diasDesde(l.atualizado_em)} dias` : 'chegou ' + ha(l.criado_em)}</span></span>
      ${prox ? `<button class="avancar" data-action="avancar" data-id="${esc(l.id)}" title="Mover para “${esc(ETAPAS.find(e => e.id === prox).nome)}”" aria-label="Avançar etapa">${ICON.seta}</button>` : ''}
    </div>
  </article>`;
}

export function render() {
  const lista = filtrados();
  const h = hoje();
  const atrasados = state.leads.filter(l => ETAPAS_ABERTAS.includes(l.etapa) && l.proximo_retorno && l.proximo_retorno <= h).length;
  const hojeNovos = state.leads.filter(l => diaDe(l.criado_em) === h).length;

  const cols = ETAPAS.map(e => {
    let itens = lista.filter(l => l.etapa === e.id);
    const final = e.id === 'fechou' || e.id === 'perdido';
    if (final) itens = itens.filter(l => diasDesde(l.atualizado_em) <= 30).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em));
    else itens.sort((a, b) => urgencia(a) - urgencia(b) || b.criado_em.localeCompare(a.criado_em));
    const soma = itens.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const sub = e.id === 'fechou' ? `${brl(soma)} nos últimos 30 dias`
      : e.id === 'perdido' ? 'últimos 30 dias'
      : soma ? `${brlCurto(soma)} em orçamentos` : '';
    return `<section class="col col-${e.id}" data-etapa="${e.id}" id="col-${e.id}">
      <header class="col-head">
        <span class="col-nome">${esc(e.nome)}</span>
        <span class="col-count">${itens.length}</span>
      </header>
      <div class="col-sub">${sub || '&nbsp;'}</div>
      <div class="col-body" data-etapa="${e.id}">
        ${itens.map(card).join('') || `<div class="col-vazia">${e.id === 'novo' ? `Nenhum ${T.pessoa} novo. Hora de anunciar?` : 'Arraste um card para cá'}</div>`}
      </div>
    </section>`;
  }).join('');

  return `<div class="funil">
    <form class="captura" id="f-captura" autocomplete="off">
      <div class="captura-tit">
        <strong>${T.Pessoa} chamou?</strong>
        <span>Anote em 5 segundos e responda no WhatsApp.</span>
      </div>
      <input name="nome" placeholder="Nome" required aria-label="Nome">
      <input name="telefone" type="tel" inputmode="tel" placeholder="WhatsApp" aria-label="WhatsApp">
      <select name="origem" aria-label="De onde veio">${CONFIG.ORIGENS.map(o => `<option>${esc(o)}</option>`).join('')}</select>
      <input name="procedimento" list="procs-cap" placeholder="${T.Trat} de interesse" aria-label="${T.Trat} de interesse">
      <datalist id="procs-cap">${CONFIG.PROCEDIMENTOS.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <button class="btn btn-primary" type="submit">${ICON.plus}<span>Adicionar</span></button>
    </form>

    <div class="barra">
      <label class="busca">${ICON.search}<input id="busca" type="search" placeholder="Buscar ${T.pessoa}, telefone, ${T.trat} ou dado da ficha" value="${esc(state.busca)}" aria-label="Buscar"></label>
      <select id="f-origem" aria-label="Filtrar por origem">
        <option value="">Todas as origens</option>
        ${CONFIG.ORIGENS.map(o => `<option ${o === state.filtroOrigem ? 'selected' : ''}>${esc(o)}</option>`).join('')}
      </select>
      <button class="filtro-chip ${state.soAtrasados ? 'on' : ''}" id="f-atrasados" type="button" aria-pressed="${state.soAtrasados}">
        Retornos pendentes ${atrasados ? `<b>${atrasados}</b>` : ''}
      </button>
      <span class="barra-info">${plural(hojeNovos, `${T.pessoa} novo`, `${T.pessoas} novos`)} hoje</span>
    </div>

    <nav class="pilulas" aria-label="Ir para etapa">${ETAPAS.map(e =>
      `<button type="button" data-ir="${e.id}">${esc(e.curto)} <b>${lista.filter(l => l.etapa === e.id && (!['fechou', 'perdido'].includes(e.id) || diasDesde(l.atualizado_em) <= 30)).length}</b></button>`).join('')}
    </nav>

    <div class="kanban" id="kanban">${cols}</div>
  </div>`;
}

export function bind(rerender, acoes) {
  const busca = $('#busca');
  busca?.addEventListener('input', e => {
    state.busca = e.target.value;
    const pos = e.target.selectionStart;
    rerender();
    const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos);
  });
  $('#f-origem')?.addEventListener('change', e => { state.filtroOrigem = e.target.value; rerender(); });
  $('#f-atrasados')?.addEventListener('click', () => { state.soAtrasados = !state.soAtrasados; rerender(); });
  $$('[data-ir]').forEach(b => b.addEventListener('click', () => {
    $('#col-' + b.dataset.ir)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  }));
  $('#f-captura')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nome = (f.get('nome') || '').trim();
    if (!nome) return;
    const ok = await acoes.criar({
      nome, telefone: (f.get('telefone') || '').trim(), origem: f.get('origem'),
      procedimento: (f.get('procedimento') || '').trim(), etapa: 'novo', proximo_retorno: hoje(),
    });
    if (ok) { e.target.reset(); e.target.origem.value = f.get('origem'); e.target.nome.focus(); }
  });
}

export { PROXIMA };
