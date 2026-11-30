// =====================================================================
//  RESULTADOS — calendário diário, semanal, mensal e filtro de datas
// =====================================================================
import { ETAPAS, T } from './config.js';
import { state } from './state.js';
import {
  $, $$, esc, brl, brlCurto, pct, plural, hoje, kDate, somarDias, diaDe, diasEntre, inicioSemana, inicioMes, fimMes,
  somarMeses, mesAno, diaCurto, diaLongo, ddmm, hora, etapaNome, ICON,
} from './util.js';

const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const ORDEM = { novo: 0, contato: 1, agendado: 2, compareceu: 3, fechou: 4, perdido: -1 };

// ---------- agregação por dia ----------
let cache = { leads: null, dias: null };
function porDia() {
  if (cache.leads === state.leads) return cache.dias;
  const dias = new Map();
  const g = k => { let d = dias.get(k); if (!d) { d = { at: 0, av: 0, vd: 0, fat: 0 }; dias.set(k, d); } return d; };
  for (const l of state.leads) {
    g(diaDe(l.criado_em)).at++;
    if (l.data_avaliacao) g(diaDe(l.data_avaliacao)).av++;
    if (l.etapa === 'fechou' && l.fechado_em) { const d = g(diaDe(l.fechado_em)); d.vd++; d.fat += Number(l.valor) || 0; }
  }
  cache = { leads: state.leads, dias };
  return dias;
}

function soma(ini, fim) {
  const dias = porDia(), t = { at: 0, av: 0, vd: 0, fat: 0 };
  for (let k = ini; k <= fim; k = somarDias(k, 1)) {
    const d = dias.get(k); if (d) { t.at += d.at; t.av += d.av; t.vd += d.vd; t.fat += d.fat; }
  }
  t.dias = diasEntre(ini, fim) + 1;
  t.conv = t.at ? t.vd / t.at : 0;
  t.ticket = t.vd ? t.fat / t.vd : 0;
  t.fatDia = t.fat / t.dias;
  return t;
}

// ---------- período ----------
const limitar = k => (k > hoje() ? hoje() : k);
export function definirPreset(p, base = hoje()) {
  const r = state.res;
  r.preset = p;
  if (p === 'dia') { r.ini = base; r.fim = base; }
  else if (p === 'semana') { r.ini = inicioSemana(base); r.fim = somarDias(r.ini, 6); }
  else if (p === 'mes') { r.ini = inicioMes(base); r.fim = fimMes(base); }
  else if (p === 'ano') { r.ini = base.slice(0, 4) + '-01-01'; r.fim = base.slice(0, 4) + '-12-31'; }
  if (r.ini <= hoje()) r.fim = limitar(r.fim);
}

function deslocar(dir) {
  const r = state.res;
  if (r.preset === 'dia') definirPreset('dia', somarDias(r.ini, dir));
  else if (r.preset === 'semana') definirPreset('semana', somarDias(r.ini, 7 * dir));
  else if (r.preset === 'mes') definirPreset('mes', somarMeses(r.ini, dir));
  else if (r.preset === 'ano') definirPreset('ano', `${Number(r.ini.slice(0, 4)) + dir}-01-01`);
  else { const n = diasEntre(r.ini, r.fim) + 1; r.ini = somarDias(r.ini, n * dir); r.fim = somarDias(r.fim, n * dir); }
}

function titulo() {
  const { preset, ini, fim } = state.res;
  if (ini === fim) return diaLongo(ini).replace(/^./, c => c.toUpperCase());
  if (preset === 'mes' || (ini === inicioMes(ini) && (fim === fimMes(ini) || (fim === hoje() && ini === inicioMes(fim))))) return mesAno(ini);
  if (preset === 'ano') return 'Ano de ' + ini.slice(0, 4);
  if (preset === 'semana') return `Semana de ${ddmm(ini)} a ${ddmm(fim)}`;
  return `${ddmm(ini)}${ini.slice(0, 4) !== fim.slice(0, 4) ? '/' + ini.slice(2, 4) : ''} a ${ddmm(fim)}/${fim.slice(2, 4)}`;
}

// ---------- pedaços ----------
function delta(atual, antes, inverter = false) {
  if (!antes && !atual) return '<span class="delta">sem movimento no período anterior</span>';
  if (!antes) return '<span class="delta d-up">novo no período</span>';
  const v = (atual - antes) / antes;
  const bom = inverter ? v < 0 : v > 0;
  if (Math.abs(v) < 0.005) return '<span class="delta">igual ao período anterior</span>';
  return `<span class="delta ${bom ? 'd-up' : 'd-down'}">${v > 0 ? '▲' : '▼'} ${Math.abs(Math.round(v * 100))}% <span>vs. período anterior</span></span>`;
}

const k3 = v => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: v >= 10000 ? 0 : 1 }) + 'k' : String(Math.round(v));
function intensidade(v, max) { return max && v ? Math.round(10 + (v / max) * 40) : 0; }

function celulaDia(k, d, max, dentro, mes) {
  if (k.slice(0, 7) !== mes) return '<div class="cal-vazio"></div>';
  const h = hoje(), sel = state.res.ini === k && state.res.fim === k;
  const cls = ['cal-dia', dentro ? '' : 'fora', k === h ? 'hoje' : '', sel ? 'sel' : '', k > h ? 'futuro' : ''].join(' ');
  const a = dentro && d ? intensidade(d.fat, max) : 0;
  const tip = d ? `${diaCurto(k)}: ${plural(d.at, 'atendimento')}, ${plural(d.vd, 'fechamento')}, ${brl(d.fat)}` : diaCurto(k);
  return `<button class="${cls}" style="--a:${a}%" data-dia="${k}" title="${esc(tip)}">
    <span class="cal-n">${Number(k.slice(8))}</span>
    ${d && (d.fat || d.at) ? `<span class="cal-fat">${d.fat ? `<span class="lg">${brlCurto(d.fat)}</span><span class="sm">${k3(d.fat)}</span>` : ''}</span>
    <span class="cal-at">${d.at ? plural(d.at, 'atend.', 'atend.') : ''}${d.vd ? ` · ${plural(d.vd, 'fechamento')}` : ''}</span>` : ''}
  </button>`;
}

function calendarioMes(mesIni) {
  const { ini, fim } = state.res;
  const dias = porDia(), mes = mesIni.slice(0, 7), ultimo = fimMes(mesIni);
  let max = 0;
  for (let k = mesIni; k <= ultimo; k = somarDias(k, 1)) if (k >= ini && k <= fim) max = Math.max(max, dias.get(k)?.fat || 0);
  let h = SEM.map(s => `<div class="cal-h">${s}</div>`).join('') + '<div class="cal-h cal-hs">Semana</div>';
  for (let s = inicioSemana(mesIni); s <= ultimo; s = somarDias(s, 7)) {
    const t = { at: 0, vd: 0, fat: 0 };
    for (let i = 0; i < 7; i++) {
      const k = somarDias(s, i), d = dias.get(k), dentro = k >= ini && k <= fim && k.slice(0, 7) === mes;
      h += celulaDia(k, d, max, dentro, mes);
      if (dentro && d) { t.at += d.at; t.vd += d.vd; t.fat += d.fat; }
    }
    h += `<button class="cal-sem" data-semana="${s}" title="Ver a semana">
      <span class="cal-n">Total</span>
      <span class="cal-fat">${t.fat ? brlCurto(t.fat) : '—'}</span>
      <span class="cal-at">${t.at ? plural(t.at, 'atend.', 'atend.') : ''}</span></button>`;
  }
  const tm = soma(mesIni < ini ? ini : mesIni, ultimo > fim ? fim : ultimo);
  return `<div class="cal-mes">
    <div class="cal-tit"><h3>${mesAno(mesIni)}</h3><span>${brl(tm.fat)} · ${plural(tm.at, 'atendimento')} · ${plural(tm.vd, 'fechamento')}</span></div>
    <div class="cal">${h}</div>
  </div>`;
}

function cartoesMeses() {
  const { ini, fim } = state.res;
  const meses = [];
  for (let m = inicioMes(ini); m <= fim; m = somarMeses(m, 1)) {
    const a = m < ini ? ini : m, b = fimMes(m) > fim ? fim : fimMes(m);
    meses.push({ m, t: soma(a, b) });
  }
  const max = Math.max(1, ...meses.map(x => x.t.fat));
  return `<div class="meses">${meses.map(({ m, t }) => `
    <button class="mes-card" data-mes="${m}" style="--a:${intensidade(t.fat, max)}%">
      <span class="mes-nome">${mesAno(m)}</span>
      <span class="mes-fat">${brl(t.fat)}</span>
      <span class="mes-info">${plural(t.at, 'atendimento')} · ${plural(t.vd, 'fechamento')} · ${pct(t.conv)}</span>
    </button>`).join('')}</div>`;
}

function buckets(ini, fim, tipo) {
  const out = [];
  if (tipo === 'dia') for (let k = ini; k <= fim; k = somarDias(k, 1)) out.push({ a: k, b: k, rot: ddmm(k), longo: diaCurto(k) });
  else if (tipo === 'semana') for (let s = inicioSemana(ini); s <= fim; s = somarDias(s, 7)) {
    const a = s < ini ? ini : s, b = somarDias(s, 6) > fim ? fim : somarDias(s, 6);
    out.push({ a, b, rot: ddmm(s), longo: `Semana de ${ddmm(a)} a ${ddmm(b)}` });
  } else for (let m = inicioMes(ini); m <= fim; m = somarMeses(m, 1)) {
    const a = m < ini ? ini : m, b = fimMes(m) > fim ? fim : fimMes(m);
    out.push({ a, b, rot: mesAno(m).slice(0, 3), longo: mesAno(m) });
  }
  return out.map(x => ({ ...x, t: soma(x.a, x.b) }));
}

function colunas(bs, campo, fmt, titulo, total) {
  const max = Math.max(1, ...bs.map(b => b.t[campo]));
  const passo = Math.ceil(bs.length / 10);
  return `<section class="painel">
    <header class="painel-head"><h2>${titulo}</h2><span class="painel-total">${total}</span></header>
    <div class="colunas" style="--n:${bs.length}">
      ${bs.map((b, i) => `<div class="coluna" data-tip="${esc(b.longo)}: ${esc(fmt(b.t[campo]))}">
        <span class="coluna-barra" style="height:${b.t[campo] ? Math.max(2, (b.t[campo] / max) * 100) : 0}%"></span>
        <span class="coluna-rot">${i % passo === 0 ? esc(b.rot) : ''}</span>
      </div>`).join('')}
    </div>
  </section>`;
}

function tabelaGrupos(ini, fim) {
  const g = state.res.grupo;
  const bs = buckets(ini, fim, g).reverse();
  const tot = soma(ini, fim);
  return `<section class="painel painel-tabela">
    <header class="painel-head">
      <h2>Detalhamento</h2>
      <div class="seg-mini" role="group" aria-label="Agrupar por">
        ${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([id, n]) => `<button data-grupo="${id}" aria-pressed="${g === id}">${n}</button>`).join('')}
      </div>
    </header>
    <div class="scroll"><table class="tabela">
      <thead><tr><th>Período</th><th>Atendimentos</th><th>${T.Avals}</th><th>Fechados</th><th>Faturamento</th><th>Conversão</th></tr></thead>
      <tbody>${bs.map(b => `<tr class="${b.t.at || b.t.fat ? '' : 'zero'}" data-ir-a="${b.a}" data-ir-b="${b.b}">
        <td>${esc(b.longo)}</td><td>${b.t.at}</td><td>${b.t.av}</td><td>${b.t.vd}</td><td>${brl(b.t.fat)}</td><td>${b.t.at ? pct(b.t.conv) : '—'}</td></tr>`).join('')}
      </tbody>
      <tfoot><tr><td>Total</td><td>${tot.at}</td><td>${tot.av}</td><td>${tot.vd}</td><td>${brl(tot.fat)}</td><td>${pct(tot.conv)}</td></tr></tfoot>
    </table></div>
  </section>`;
}

function tabelaDimensao(titulo, chave, leadsAt, fechados, limite = 8) {
  const m = new Map();
  const g = k => { k = k || 'Não informado'; let x = m.get(k); if (!x) { x = { at: 0, vd: 0, fat: 0 }; m.set(k, x); } return x; };
  leadsAt.forEach(l => g(l[chave]).at++);
  fechados.forEach(l => { const x = g(l[chave]); x.vd++; x.fat += Number(l.valor) || 0; });
  const linhas = [...m.entries()].sort((a, b) => b[1].fat - a[1].fat || b[1].at - a[1].at).slice(0, limite);
  const max = Math.max(1, ...linhas.map(([, x]) => x.fat));
  return `<section class="painel">
    <header class="painel-head"><h2>${titulo}</h2></header>
    ${linhas.length ? `<div class="scroll"><table class="tabela tabela-dim">
      <thead><tr><th>${chave === 'origem' ? 'Origem' : T.Trat}</th><th>Atend.</th><th>Fechados</th><th class="th-fat">Faturamento</th></tr></thead>
      <tbody>${linhas.map(([k, x]) => `<tr><td>${esc(k)}</td><td>${x.at}</td><td>${x.vd}</td>
        <td class="td-fat"><span class="mini-barra" style="width:${(x.fat / max) * 100}%"></span><span>${brl(x.fat)}</span></td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted small">Sem dados no período.</p>'}
  </section>`;
}

function funilConversao(leadsAt) {
  const alcancou = (l, etapa) => {
    if (l.etapa === 'perdido') {
      if (etapa === 'contato') return l.motivo_perda !== 'Não respondeu';
      if (etapa === 'agendado') return !!l.data_avaliacao;
      return false;
    }
    return ORDEM[l.etapa] >= ORDEM[etapa];
  };
  const passos = ['contato', 'agendado', 'compareceu', 'fechou'];
  const n = leadsAt.length || 1;
  const linhas = [{ rot: 'Chegaram', v: leadsAt.length }, ...passos.map(e => ({ rot: ETAPAS.find(x => x.id === e).nome, v: leadsAt.filter(l => alcancou(l, e)).length }))];
  return `<section class="painel">
    <header class="painel-head"><h2>Do primeiro contato ao ${T.trat}</h2><span class="painel-total">quem chegou no período</span></header>
    <ul class="funil-conv">${linhas.map(x => `<li>
      <span class="fc-rot">${esc(x.rot)}</span>
      <span class="fc-trilho"><span class="fc-barra" style="width:${Math.max(1, (x.v / n) * 100)}%"></span></span>
      <span class="fc-v">${x.v}<small>${pct(x.v / n)}</small></span></li>`).join('')}
    </ul>
  </section>`;
}

function perdas(leadsAt) {
  const m = new Map();
  leadsAt.filter(l => l.etapa === 'perdido').forEach(l => m.set(l.motivo_perda || 'Não informado', (m.get(l.motivo_perda || 'Não informado') || 0) + 1));
  const linhas = [...m.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...linhas.map(x => x[1]));
  return `<section class="painel">
    <header class="painel-head"><h2>Por que não fechou</h2></header>
    ${linhas.length ? `<ul class="funil-conv">${linhas.map(([k, v]) => `<li>
      <span class="fc-rot">${esc(k)}</span>
      <span class="fc-trilho"><span class="fc-barra fc-pedra" style="width:${(v / max) * 100}%"></span></span>
      <span class="fc-v">${v}</span></li>`).join('')}</ul>` : '<p class="muted small">Nenhuma perda no período. Isso!</p>'}
  </section>`;
}

function listaDia(k) {
  const at = state.leads.filter(l => diaDe(l.criado_em) === k).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const vd = state.leads.filter(l => l.etapa === 'fechou' && diaDe(l.fechado_em) === k);
  const av = state.leads.filter(l => l.data_avaliacao && diaDe(l.data_avaliacao) === k).sort((a, b) => a.data_avaliacao.localeCompare(b.data_avaliacao));
  const li = (l, extra) => `<li><button data-action="abrir" data-id="${esc(l.id)}"><strong>${esc(l.nome)}</strong><span>${esc(l.procedimento || '—')} · ${esc(extra)}</span></button></li>`;
  return `<div class="dia-listas">
    <section class="painel"><header class="painel-head"><h2>${T.Trats} ${T.fechados}</h2><span class="painel-total">${brl(vd.reduce((s, l) => s + (Number(l.valor) || 0), 0))}</span></header>
      ${vd.length ? `<ul class="mini-lista">${vd.map(l => li(l, brl(l.valor))).join('')}</ul>` : `<p class="muted small">Nenhum ${T.trat} ${T.fechado} neste dia.</p>`}</section>
    <section class="painel"><header class="painel-head"><h2>${T.Avals} do dia</h2><span class="painel-total">${av.length}</span></header>
      ${av.length ? `<ul class="mini-lista">${av.map(l => li(l, hora(l.data_avaliacao) + ' · ' + etapaNome(l.etapa))).join('')}</ul>` : `<p class="muted small">Nenhuma ${T.aval} neste dia.</p>`}</section>
    <section class="painel"><header class="painel-head"><h2>Atendimentos do dia</h2><span class="painel-total">${at.length}</span></header>
      ${at.length ? `<ul class="mini-lista">${at.map(l => li(l, l.origem + ' · ' + etapaNome(l.etapa))).join('')}</ul>` : `<p class="muted small">Nenhum ${T.pessoa} novo neste dia.</p>`}</section>
  </div>`;
}

// ---------- página ----------
export function render() {
  const { ini, fim, preset } = state.res;
  const n = diasEntre(ini, fim) + 1;
  const t = soma(ini, fim);
  const p = soma(somarDias(ini, -n), somarDias(ini, -1));
  const leadsAt = state.leads.filter(l => { const k = diaDe(l.criado_em); return k >= ini && k <= fim; });
  const fechados = state.leads.filter(l => l.etapa === 'fechou' && l.fechado_em && diaDe(l.fechado_em) >= ini && diaDe(l.fechado_em) <= fim);

  let cal;
  if (n > 62) cal = cartoesMeses();
  else { cal = ''; for (let m = inicioMes(ini); m <= fim; m = somarMeses(m, 1)) cal += calendarioMes(m); }

  const tipoBucket = n <= 62 ? 'dia' : n <= 210 ? 'semana' : 'mes';
  const bs = buckets(ini, fim, tipoBucket);
  const porQue = tipoBucket === 'dia' ? 'por dia' : tipoBucket === 'semana' ? 'por semana' : 'por mês';

  const kpi = (rot, val, d, sub = '') => `<div class="kpi"><span class="kpi-rot">${rot}</span><span class="kpi-val">${val}</span>${sub ? `<span class="kpi-sub">${sub}</span>` : ''}${d}</div>`;

  return `<div class="pagina pagina-larga">
    <header class="res-head">
      <div>
        <p class="sobre">Resultados</p>
        <h1>${esc(titulo())}</h1>
      </div>
      <div class="periodo">
        <div class="seg-mini seg-preset" role="group" aria-label="Período">
          ${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']].map(([id, nm]) => `<button data-preset="${id}" aria-pressed="${preset === id}">${nm}</button>`).join('')}
        </div>
        <div class="navega">
          <button class="icon-btn borda" data-desloca="-1" aria-label="Período anterior">${ICON.esq}</button>
          <label class="data-campo"><span>De</span><input type="date" id="r-ini" value="${ini}"></label>
          <label class="data-campo"><span>até</span><input type="date" id="r-fim" value="${fim}"></label>
          <button class="icon-btn borda" data-desloca="1" aria-label="Próximo período">${ICON.dir}</button>
        </div>
      </div>
    </header>

    <section class="hero">
      <div class="hero-fat">
        <span class="kpi-rot">Faturamento</span>
        <span class="hero-val">${brl(t.fat)}</span>
        ${delta(t.fat, p.fat)}
      </div>
      <div class="kpis">
        ${kpi('Atendimentos', t.at, delta(t.at, p.at), n > 1 ? `${(t.at / n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por dia` : '')}
        ${kpi(T.Avals, t.av, delta(t.av, p.av))}
        ${kpi(`${T.Trats} ${T.fechados}`, t.vd, delta(t.vd, p.vd))}
        ${kpi('Conversão', pct(t.conv), delta(t.conv, p.conv), `atendimentos que viraram ${T.trat}`)}
        ${kpi('Ticket médio', brl(t.ticket), delta(t.ticket, p.ticket))}
        ${kpi('Faturamento por dia', brl(t.fatDia), delta(t.fatDia, p.fatDia), 'média do período')}
      </div>
    </section>

    <section class="calendarios ${n > 62 ? '' : 'tem-cal'}">${cal}</section>
    ${ini === fim ? listaDia(ini) : ''}

    ${n > 1 ? `<div class="duas">
      ${colunas(bs, 'fat', brl, `Faturamento ${porQue}`, brl(t.fat))}
      ${colunas(bs, 'at', v => plural(v, 'atendimento'), `Atendimentos ${porQue}`, plural(t.at, 'atendimento'))}
    </div>
    ${tabelaGrupos(ini, fim)}` : ''}

    <div class="duas">
      ${tabelaDimensao(`De onde vêm os ${T.pessoas}`, 'origem', leadsAt, fechados)}
      ${tabelaDimensao(T.Trats, 'procedimento', leadsAt, fechados)}
    </div>
    <div class="duas">
      ${funilConversao(leadsAt)}
      ${perdas(leadsAt)}
    </div>
  </div>`;
}

export function bind(rerender) {
  const r = state.res;
  $$('[data-preset]').forEach(b => b.addEventListener('click', () => { definirPreset(b.dataset.preset); if (r.grupo === 'dia' && b.dataset.preset === 'ano') r.grupo = 'mes'; rerender(); }));
  $$('[data-desloca]').forEach(b => b.addEventListener('click', () => { deslocar(Number(b.dataset.desloca)); rerender(); }));
  const ini = $('#r-ini'), fim = $('#r-fim');
  const aplicar = () => {
    if (!ini.value || !fim.value) return;
    r.ini = ini.value; r.fim = fim.value;
    if (r.ini > r.fim) [r.ini, r.fim] = [r.fim, r.ini];
    r.preset = 'custom'; rerender();
  };
  ini?.addEventListener('change', aplicar);
  fim?.addEventListener('change', aplicar);
  $$('[data-dia]').forEach(b => b.addEventListener('click', () => { definirPreset('dia', b.dataset.dia); rerender(); }));
  $$('[data-semana]').forEach(b => b.addEventListener('click', () => { definirPreset('semana', b.dataset.semana); rerender(); }));
  $$('[data-mes]').forEach(b => b.addEventListener('click', () => { definirPreset('mes', b.dataset.mes); rerender(); }));
  $$('[data-grupo]').forEach(b => b.addEventListener('click', () => { r.grupo = b.dataset.grupo; rerender(); }));
  $$('tr[data-ir-a]').forEach(tr => tr.addEventListener('click', () => {
    const a = tr.dataset.irA, b = tr.dataset.irB;
    if (a === b) definirPreset('dia', a);
    else if (r.grupo === 'mes') definirPreset('mes', a);
    else { r.ini = a; r.fim = b; r.preset = 'custom'; }
    rerender(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
}
