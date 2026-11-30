// =====================================================================
//  RETORNOS — a agenda de contatos do dia
// =====================================================================
import { ETAPAS_ABERTAS, T } from './config.js';
import { state, clinicaAtual } from './state.js';
import { $$, esc, hoje, somarDias, diaDe, ddmm, hora, ha, diaLongo, semanaCurta, waLink, etapaNome, ICON, plural, brlCurto } from './util.js';
import { badgeRetorno } from './funil.js';

function grupos() {
  const h = hoje();
  const abertos = state.leads.filter(l => ETAPAS_ABERTAS.includes(l.etapa));
  const porRet = (a, b) => (a.proximo_retorno || '').localeCompare(b.proximo_retorno || '') || a.criado_em.localeCompare(b.criado_em);
  const porAval = (a, b) => a.data_avaliacao.localeCompare(b.data_avaliacao);
  const comAval = abertos.filter(l => l.etapa === 'agendado' && l.data_avaliacao);
  return {
    abertos, comAval,
    atrasados: abertos.filter(l => l.etapa !== 'agendado' && l.proximo_retorno && l.proximo_retorno < h).sort(porRet),
    hoje: abertos.filter(l => l.etapa !== 'agendado' && l.proximo_retorno === h).sort(porRet),
    novos: abertos.filter(l => l.etapa === 'novo' && !l.proximo_retorno).sort((a, b) => a.criado_em.localeCompare(b.criado_em)),
    avalHoje: comAval.filter(l => diaDe(l.data_avaliacao) === h).sort(porAval),
    avalPassadas: comAval.filter(l => diaDe(l.data_avaliacao) < h).sort(porAval),
    porDia: k => ({
      ret: abertos.filter(l => l.etapa !== 'agendado' && l.proximo_retorno === k).sort(porRet),
      aval: comAval.filter(l => diaDe(l.data_avaliacao) === k).sort(porAval),
    }),
  };
}

function item(l, modo) {
  const nome = clinicaAtual()?.nome;
  const agendado = l.etapa === 'agendado';
  const wa = waLink(l, nome, agendado ? 'confirma' : 'msg');
  const acoes = agendado
    ? `<button class="btn btn-sm" data-action="etapa" data-etapa="compareceu" data-id="${esc(l.id)}">${ICON.check}Compareceu</button>
       <button class="btn btn-sm btn-ghost" data-action="faltou" data-id="${esc(l.id)}">Faltou</button>`
    : `<button class="btn btn-sm" data-action="agendar" data-id="${esc(l.id)}">Marcou ${T.aval}</button>
       <span class="adiar" role="group" aria-label="Lembrar de novo">
         <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="1">Amanhã</button>
         <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="3">+3 dias</button>
         <button class="chip-btn" data-action="adiar" data-id="${esc(l.id)}" data-dias="7">+7 dias</button>
       </span>`;
  return `<li class="ret-item ${modo || ''}">
    ${agendado ? `<span class="ret-hora">${hora(l.data_avaliacao)}${diaDe(l.data_avaliacao) !== hoje() ? `<small>${ddmm(diaDe(l.data_avaliacao))}</small>` : ''}</span>` : ''}
    <button class="ret-info" data-action="abrir" data-id="${esc(l.id)}">
      <strong>${esc(l.nome)}</strong>
      <span class="ret-linha">${esc(l.procedimento || `${T.Trat} não informado`)} · ${esc(etapaNome(l.etapa))}${l.valor ? ' · orçamento ' + brlCurto(l.valor) : ''}</span>
      <span class="ret-linha muted">${esc(l.origem)} · chegou ${ha(l.criado_em)}</span>
      ${l.observacoes ? `<span class="ret-obs">“${esc(l.observacoes)}”</span>` : ''}
    </button>
    <div class="ret-lado">
      ${agendado ? '' : badgeRetorno(l)}
      <div class="ret-acoes">
        ${wa ? `<a class="btn btn-wa btn-sm" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}<span>${agendado ? 'Confirmar' : 'WhatsApp'}</span></a>` : ''}
        ${acoes}
      </div>
    </div>
  </li>`;
}

function secao(titulo, desc, itens, cls = '', modo = '') {
  if (!itens.length) return '';
  return `<section class="grupo ${cls}">
    <header class="grupo-head"><h2>${titulo}</h2><span class="col-count">${itens.length}</span></header>
    ${desc ? `<p class="grupo-desc">${desc}</p>` : ''}
    <ul class="ret-lista">${itens.map(l => item(l, modo)).join('')}</ul>
  </section>`;
}

export function render() {
  const g = grupos();
  const h = hoje();
  const f = state.retFiltro;
  const pend = g.atrasados.length + g.hoje.length + g.novos.length;

  const resumo = [
    { id: 'atrasados', n: g.atrasados.length, t: 'Atrasados', d: 'passou do dia combinado', cls: 'r-alerta' },
    { id: 'hojeret', n: g.hoje.length, t: 'Retornar hoje', d: 'combinados para hoje', cls: '' },
    { id: 'novos', n: g.novos.length, t: 'Sem resposta', d: `${T.pessoas} novos sem data`, cls: '' },
    { id: 'aval', n: g.avalHoje.length, t: `${T.Avals} hoje`, d: 'confirme pelo WhatsApp', cls: 'r-info' },
  ];

  const dias = Array.from({ length: 7 }, (_, i) => somarDias(h, i));
  const faixa = dias.map(k => {
    const d = g.porDia(k);
    const n = d.ret.length + d.aval.length + (k === h ? g.atrasados.length + g.novos.length : 0);
    return `<button class="dia ${f === 'dia:' + k || (f === 'hoje' && k === h) ? 'on' : ''}" data-filtro="${k === h ? 'hoje' : 'dia:' + k}">
      <span class="dia-sem">${k === h ? 'hoje' : semanaCurta(k)}</span>
      <span class="dia-num">${Number(k.slice(8))}</span>
      <span class="dia-info">${n ? plural(n, T.pessoa, T.pessoas) : '—'}</span>
      ${d.aval.length ? `<span class="dia-aval">${plural(d.aval.length, T.aval, T.avals)}</span>` : ''}
    </button>`;
  }).join('');

  let corpo;
  if (f.startsWith('dia:')) {
    const k = f.slice(4), d = g.porDia(k);
    corpo = secao(`${T.Avals} · ${diaLongo(k)}`, '', d.aval, 'grupo-info', 'agenda')
      + secao(`Retornos · ${diaLongo(k)}`, '', d.ret)
      || `<div class="vazio">Nada marcado para ${diaLongo(k)}.</div>`;
  } else {
    const so = id => f === 'hoje' || f === id;
    corpo = (so('aval') ? secao(`${T.Avals} de hoje`, 'Confirme pelo WhatsApp e, depois do atendimento, marque quem veio.', g.avalHoje, 'grupo-info', 'agenda') : '')
      + (so('aval') ? secao(`${T.Avals} que já passaram`, `Ainda estão como “marcada”. O ${T.pessoa} veio?`, g.avalPassadas, 'grupo-alerta', 'agenda') : '')
      + (so('atrasados') ? secao('Atrasados', 'O retorno combinado já passou. Comece por aqui.', g.atrasados, 'grupo-alerta') : '')
      + (so('hojeret') ? secao('Retornar hoje', '', g.hoje, 'grupo-hoje') : '')
      + (so('novos') ? secao(`${T.Pessoas} novos sem resposta`, `Chamaram e ainda não têm data de retorno. Responder rápido aumenta muito a chance de marcar a ${T.aval}.`, g.novos) : '');
    if (!corpo) corpo = `<div class="vazio vazio-grande"><span class="vazio-mark">isso<span class="bang">!</span></span>Todos os retornos em dia.</div>`;
  }

  return `<div class="pagina">
    <header class="pagina-head">
      <div>
        <p class="sobre">${diaLongo(h)}</p>
        <h1>${pend ? `${plural(pend, `${T.pessoa} esperando`, `${T.pessoas} esperando`)} seu retorno` : 'Tudo em dia por aqui'}</h1>
      </div>
    </header>

    <div class="resumo">${resumo.map(r => `
      <button class="resumo-card ${r.cls} ${f === r.id ? 'on' : ''}" data-filtro="${f === r.id ? 'hoje' : r.id}">
        <span class="resumo-n">${r.n}</span><span class="resumo-t">${r.t}</span><span class="resumo-d">${r.d}</span>
      </button>`).join('')}
    </div>

    <div class="semana" role="group" aria-label="Próximos 7 dias">${faixa}</div>

    ${corpo}
  </div>`;
}

export function bind(rerender) {
  $$('[data-filtro]').forEach(b => b.addEventListener('click', () => { state.retFiltro = b.dataset.filtro; rerender(); }));
}
