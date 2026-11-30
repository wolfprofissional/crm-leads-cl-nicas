// =====================================================================
//  RESULTADOS — calendário diário, semanal, mensal e filtro de datas
// =====================================================================
import { CONFIG, ETAPAS, T, PERFIL } from './config.js';
import { state, clinicaAtual } from './state.js';
import { lsGet, lsSet } from './store.js';
import {
  $, $$, esc, brl, brlCurto, pct, plural, hoje, kDate, somarDias, diaDe, diasEntre, inicioSemana, inicioMes, fimMes,
  somarMeses, mesAno, diaCurto, diaLongo, ddmm, hora, etapaNome, ICON, toast,
} from './util.js';

const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const ORDEM = { novo: 0, contato: 1, agendado: 2, compareceu: 3, fechou: 4, perdido: -1 };

// ---------- filtros (valem para todas as métricas) ----------
function base() {
  const { fOrigem, fTrat } = state.res;
  if (!fOrigem && !fTrat) return state.leads;
  return state.leads.filter(l => (!fOrigem || l.origem === fOrigem) && (!fTrat || (l.procedimento || 'Não informado') === fTrat));
}

// ---------- agregação por dia ----------
let cache = { leads: null, chave: '', dias: null };
function porDia() {
  const chave = (state.res.fOrigem || '') + '|' + (state.res.fTrat || '');
  if (cache.leads === state.leads && cache.chave === chave) return cache.dias;
  const dias = new Map();
  const g = k => { let d = dias.get(k); if (!d) { d = { at: 0, av: 0, vd: 0, fat: 0 }; dias.set(k, d); } return d; };
  for (const l of base()) {
    g(diaDe(l.criado_em)).at++;
    if (l.data_avaliacao) g(diaDe(l.data_avaliacao)).av++;
    if (l.etapa === 'fechou' && l.fechado_em) { const d = g(diaDe(l.fechado_em)); d.vd++; d.fat += Number(l.valor) || 0; }
  }
  cache = { leads: state.leads, chave, dias };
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


// =====================================================================
//  ANÁLISE COMPLETA
// =====================================================================
const PASSOS = ['contato', 'agendado', 'compareceu', 'fechou'];
const nomeEtapa = id => ETAPAS.find(e => e.id === id)?.nome || id;
const dias = (a, b) => (new Date(b) - new Date(a)) / 86400000;
const media = arr => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
const fmtDias = v => v == null ? '—' : v < 1 ? 'mesmo dia' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${v < 1.5 ? 'dia' : 'dias'}`;
const pctTxt = (n, d) => d ? pct(n / d) : '—';

export function alcancou(l, etapa) {
  if (l.etapa === 'perdido') {
    if (etapa === 'contato') return l.motivo_perda !== 'Não respondeu';
    if (etapa === 'agendado' || etapa === 'compareceu') return etapa === 'agendado' ? !!l.data_avaliacao : (!!l.data_avaliacao && Number(l.valor) > 0);
    return false;
  }
  return ORDEM[l.etapa] >= ORDEM[etapa];
}

function resumoGrupo(ls) {
  const r = { at: ls.length, contato: 0, agendado: 0, compareceu: 0, fechou: 0, perdido: 0, fat: 0, ciclo: [] };
  for (const l of ls) {
    PASSOS.forEach(e => { if (alcancou(l, e)) r[e]++; });
    if (l.etapa === 'perdido') r.perdido++;
    if (l.etapa === 'fechou') { r.fat += Number(l.valor) || 0; if (l.fechado_em) r.ciclo.push(Math.max(0, dias(l.criado_em, l.fechado_em))); }
  }
  r.ticket = r.fechou ? r.fat / r.fechou : 0;
  r.dias = media(r.ciclo);
  return r;
}

// ---------- funil etapa a etapa ----------
function funilCompleto(leadsAt) {
  const r = resumoGrupo(leadsAt);
  const etapas = [{ id: 'chegou', nome: 'Chegaram', v: r.at }, ...PASSOS.map(id => ({ id, nome: nomeEtapa(id), v: r[id] }))];
  const n = r.at || 1;
  return `<section class="painel painel-funil">
    <header class="painel-head"><div><h2>Funil do início ao fim</h2><p class="painel-sub">Quem chegou no período e até onde avançou</p></div>
      <span class="painel-total">${brl(r.fat)} em ${plural(r.fechou, T.trat + ' ' + T.fechado, T.trats + ' ' + T.fechados)}</span></header>
    <ol class="funil-etapas">${etapas.map((e, i) => {
      const ant = i ? etapas[i - 1].v : e.v;
      return `<li>
        <div class="fe-barra" style="--w:${Math.max(4, (e.v / n) * 100)}%"><span class="fe-n">${e.v}</span></div>
        <div class="fe-info"><strong>${esc(e.nome)}</strong>
          <span>${pctTxt(e.v, r.at)} do total${i ? ` · <b>${pctTxt(e.v, ant)}</b> da etapa anterior` : ''}</span>
          ${i && ant - e.v > 0 ? `<span class="fe-perda">${ant - e.v} ficaram na etapa anterior</span>` : ''}
        </div></li>`;
    }).join('')}</ol>
    <div class="funil-rodape">
      <div><span>Conversão final</span><b>${pctTxt(r.fechou, r.at)}</b></div>
      <div><span>Comparecimento</span><b>${pctTxt(r.compareceu, r.agendado)}</b><small>de quem marcou ${T.aval}</small></div>
      <div><span>Fechamento pós-${T.aval}</span><b>${pctTxt(r.fechou, r.compareceu)}</b><small>de quem compareceu</small></div>
      <div><span>Não fecharam</span><b>${r.perdido}</b><small>${pctTxt(r.perdido, r.at)} do total</small></div>
    </div>
  </section>`;
}

// ---------- matriz: origem / tratamento do início ao fim ----------
function matriz(leadsAt, chave, titulo, sub) {
  const grupos = new Map();
  for (const l of leadsAt) {
    const k = l[chave] || 'Não informado';
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(l);
  }
  const linhas = [...grupos.entries()].map(([k, ls]) => [k, resumoGrupo(ls)]).sort((a, b) => b[1].fat - a[1].fat || b[1].at - a[1].at);
  const tot = resumoGrupo(leadsAt);
  const maxFat = Math.max(1, ...linhas.map(([, r]) => r.fat));
  const melhorConv = Math.max(0, ...linhas.filter(([, r]) => r.at >= 3).map(([, r]) => r.fechou / r.at));
  const cel = (v, d) => `<td><b>${v}</b><small>${pctTxt(v, d)}</small></td>`;
  const linha = (k, r, total = false) => `<tr class="${total ? 'linha-total' : ''}">
      <td class="col-nome-m">${esc(k)}${!total && r.at >= 3 && melhorConv > 0 && r.fechou / r.at === melhorConv ? ' <span class="tag tag-ganho">melhor conversão</span>' : ''}</td>
      <td><b>${r.at}</b><small>${pctTxt(r.at, tot.at)}</small></td>
      ${cel(r.contato, r.at)}${cel(r.agendado, r.at)}${cel(r.compareceu, r.at)}${cel(r.fechou, r.at)}
      <td class="td-fat">${total ? '' : `<span class="mini-barra" style="width:${(r.fat / maxFat) * 100}%"></span>`}<span><b>${brl(r.fat)}</b><small>${pctTxt(r.fat, tot.fat)}</small></span></td>
      <td>${r.ticket ? brl(r.ticket) : '—'}</td>
      <td>${fmtDias(r.dias)}</td>
    </tr>`;
  return `<section class="painel painel-matriz">
    <header class="painel-head"><div><h2>${titulo}</h2><p class="painel-sub">${sub}</p></div></header>
    ${linhas.length ? `<div class="scroll"><table class="tabela tabela-matriz">
      <thead><tr><th>${chave === 'origem' ? 'Origem' : T.Trat}</th><th>Chegaram</th><th>Em conversa</th><th>${esc(nomeEtapa('agendado'))}</th>
        <th>${esc(nomeEtapa('compareceu'))}</th><th>${esc(nomeEtapa('fechou'))}</th><th>Faturamento</th><th>Ticket médio</th><th>Tempo até fechar</th></tr></thead>
      <tbody>${linhas.map(([k, r]) => linha(k, r)).join('')}</tbody>
      <tfoot>${linha('Total', tot, true)}</tfoot>
    </table></div>` : '<p class="muted small">Sem dados no período.</p>'}
  </section>`;
}

// ---------- tempo de ciclo ----------
function ciclo(leadsAt) {
  const a = [], b = [], c = [];
  for (const l of leadsAt) {
    if (l.data_avaliacao) a.push(Math.max(0, dias(l.criado_em, l.data_avaliacao)));
    if (l.etapa === 'fechou' && l.fechado_em) {
      c.push(Math.max(0, dias(l.criado_em, l.fechado_em)));
      if (l.data_avaliacao) b.push(Math.max(0, dias(l.data_avaliacao, l.fechado_em)));
    }
  }
  const box = (rot, v, n) => `<div class="ciclo-box"><span>${rot}</span><b>${fmtDias(media(v))}</b><small>média de ${plural(v.length, T.pessoa, T.pessoas)}</small></div>`;
  return `<section class="painel">
    <header class="painel-head"><div><h2>Tempo de cada etapa</h2><p class="painel-sub">Quanto tempo leva, em média</p></div></header>
    <div class="ciclo">
      ${box(`Do primeiro contato à ${T.aval}`, a)}
      ${box(`Da ${T.aval} ao fechamento`, b)}
      ${box('Do primeiro contato ao fechamento', c)}
    </div>
  </section>`;
}

// ---------- quando os contatos chegam ----------
const FAIXAS = [['Madrugada', 0, 6], ['Manhã', 6, 12], ['Almoço', 12, 14], ['Tarde', 14, 18], ['Noite', 18, 24]];
function horarios(leadsAt) {
  const m = Array.from({ length: 7 }, () => FAIXAS.map(() => 0));
  for (const l of leadsAt) {
    const d = new Date(l.criado_em), dia = (d.getDay() + 6) % 7, h = d.getHours();
    const f = FAIXAS.findIndex(([, a, b]) => h >= a && h < b);
    m[dia][f]++;
  }
  const max = Math.max(1, ...m.flat());
  const totDia = m.map(r => r.reduce((s, v) => s + v, 0));
  const totFaixa = FAIXAS.map((_, j) => m.reduce((s, r) => s + r[j], 0));
  const iMax = totDia.indexOf(Math.max(...totDia)), jMax = totFaixa.indexOf(Math.max(...totFaixa));
  return `<section class="painel">
    <header class="painel-head"><div><h2>Quando os contatos chegam</h2>
      <p class="painel-sub">${leadsAt.length ? `Pico: <b>${SEM[iMax]}</b>, no período da <b>${FAIXAS[jMax][0].toLowerCase()}</b>. Bom horário para anúncios e para a recepção estar atenta.` : 'Sem dados no período.'}</p></div></header>
    <div class="scroll"><table class="mapa-calor">
      <thead><tr><th></th>${FAIXAS.map(([n, a, b]) => `<th>${n}<small>${a}h–${b}h</small></th>`).join('')}<th>Total</th></tr></thead>
      <tbody>${m.map((r, i) => `<tr><th>${SEM[i]}</th>${r.map((v, j) => `<td style="--a:${v ? Math.round(8 + (v / max) * 52) : 0}%" title="${SEM[i]} · ${FAIXAS[j][0]}: ${plural(v, 'contato')}">${v || ''}</td>`).join('')}<td class="mc-tot">${totDia[i]}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>`;
}

// ---------- perdas ----------
function perdasDetalhe(leadsAt) {
  const perdidos = leadsAt.filter(l => l.etapa === 'perdido');
  const m = new Map();
  for (const l of perdidos) {
    const k = l.motivo_perda || 'Não informado';
    const x = m.get(k) || { n: 0, antes: 0, depois: 0, valor: 0 };
    x.n++; l.data_avaliacao ? x.depois++ : x.antes++; x.valor += Number(l.valor) || 0;
    m.set(k, x);
  }
  const linhas = [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  const valorTot = linhas.reduce((s, [, x]) => s + x.valor, 0);
  return `<section class="painel">
    <header class="painel-head"><div><h2>Por que não fecharam</h2><p class="painel-sub">${perdidos.length ? `${plural(perdidos.length, T.pessoa, T.pessoas)} perdidos${valorTot ? ` · ${brl(valorTot)} em orçamentos que não fecharam` : ''}` : 'Nenhuma perda no período. Isso!'}</p></div></header>
    ${linhas.length ? `<div class="scroll"><table class="tabela tabela-perdas">
      <thead><tr><th>Motivo</th><th>Qtd.</th><th>% das perdas</th><th>Antes da ${T.aval}</th><th>Depois da ${T.aval}</th><th>Orçamentos</th></tr></thead>
      <tbody>${linhas.map(([k, x]) => `<tr><td>${esc(k)}</td><td><b>${x.n}</b></td><td>${pct(x.n / perdidos.length)}</td><td>${x.antes}</td><td>${x.depois}</td><td>${x.valor ? brl(x.valor) : '—'}</td></tr>`).join('')}</tbody>
    </table></div>` : ''}
  </section>`;
}

// ---------- pipeline em aberto (hoje) ----------
function pipeline() {
  const abertos = base().filter(l => ['novo', 'contato', 'agendado', 'compareceu'].includes(l.etapa));
  const linhas = ['novo', 'contato', 'agendado', 'compareceu'].map(id => {
    const ls = abertos.filter(l => l.etapa === id);
    return { id, n: ls.length, valor: ls.reduce((s, l) => s + (Number(l.valor) || 0), 0), parados: ls.filter(l => diasEntre(diaDe(l.atualizado_em), hoje()) >= 7).length };
  });
  const totValor = linhas.reduce((s, x) => s + x.valor, 0);
  const max = Math.max(1, ...linhas.map(x => x.n));
  return `<section class="painel">
    <header class="painel-head"><div><h2>Em andamento agora</h2><p class="painel-sub">Quem ainda pode fechar, independente do período</p></div>
      <span class="painel-total">${brl(totValor)} em orçamentos</span></header>
    <ul class="funil-conv">${linhas.map(x => `<li>
      <span class="fc-rot">${esc(nomeEtapa(x.id))}</span>
      <span class="fc-trilho"><span class="fc-barra" style="width:${Math.max(1, (x.n / max) * 100)}%"></span></span>
      <span class="fc-v">${x.n}<small>${x.valor ? brlCurto(x.valor) : ''}${x.parados ? ` · ${x.parados} parados` : ''}</small></span></li>`).join('')}
    </ul>
    <p class="painel-nota">“Parados” = sem nenhuma atualização há 7 dias ou mais.</p>
  </section>`;
}

// ---------- retorno do investimento em anúncios ----------
const chaveInvest = () => `isso-invest-${state.clinicaId}-${state.res.ini}-${state.res.fim}`;
function investimento(t, leadsAt) {
  const inv = Number(lsGet(chaveInvest())) || 0;
  const pagos = leadsAt.filter(l => /anúncio|instagram|google/i.test(l.origem || '')).length;
  const item = (rot, v, sub) => `<div class="inv-item"><span>${rot}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  return `<section class="painel painel-invest">
    <header class="painel-head"><div><h2>Retorno do investimento em anúncios</h2>
      <p class="painel-sub">Informe quanto foi investido no período e veja o custo de cada etapa e o retorno.</p></div>
      <label class="inv-campo"><span>Investido no período</span><span class="inv-input"><i>R$</i><input id="r-invest" type="number" min="0" step="10" inputmode="decimal" value="${inv || ''}" placeholder="0"></span></label>
    </header>
    ${inv ? `<div class="inv-grade">
      ${item('Custo por atendimento', t.at ? brl(inv / t.at) : '—', `${t.at} atendimentos`)}
      ${item(`Custo por ${T.aval}`, t.av ? brl(inv / t.av) : '—', `${t.av} ${T.avals}`)}
      ${item(`Custo por ${T.trat} ${T.fechado}`, t.vd ? brl(inv / t.vd) : '—', `${t.vd} ${T.fechados}`)}
      ${item('Retorno (ROAS)', `${(t.fat / inv).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x`, `cada R$ 1 virou ${brl(t.fat / inv)}`)}
      ${item('Lucro sobre o anúncio', brl(t.fat - inv), 'faturamento − investimento')}
    </div>
    <p class="painel-nota">Conta com todos os atendimentos do período. ${pagos} deles vieram de Instagram, Google ou anúncios. O valor fica salvo neste navegador para este período.</p>` : ''}
  </section>`;
}

function listaDia(k) {
  const ls = base();
  const at = ls.filter(l => diaDe(l.criado_em) === k).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const vd = ls.filter(l => l.etapa === 'fechou' && diaDe(l.fechado_em) === k);
  const av = ls.filter(l => l.data_avaliacao && diaDe(l.data_avaliacao) === k).sort((a, b) => a.data_avaliacao.localeCompare(b.data_avaliacao));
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

// ---------- resumo em texto (para WhatsApp) ----------
function resumoTexto(t, leadsAt) {
  const r = resumoGrupo(leadsAt);
  const porOrigem = [...new Set(leadsAt.map(l => l.origem || 'Não informado'))]
    .map(o => [o, resumoGrupo(leadsAt.filter(l => (l.origem || 'Não informado') === o))])
    .sort((a, b) => b[1].fat - a[1].fat || b[1].at - a[1].at).slice(0, 5);
  const f = filtrosTexto();
  const inv = Number(lsGet(chaveInvest())) || 0;
  return [
    `📊 *${clinicaAtual()?.nome || ''}* · Resultados ${titulo()}${f ? ` (${f})` : ''}`,
    '',
    `💰 Faturamento: *${brl(t.fat)}*`,
    `📥 Atendimentos: ${t.at}`,
    `📅 ${T.Avals}: ${t.av}`,
    `✅ ${T.Trats} ${T.fechados}: ${t.vd} · ticket médio ${brl(t.ticket)}`,
    `🎯 Conversão: ${pct(t.conv)}`,
    inv ? `📣 Investido em anúncios: ${brl(inv)} · custo por atendimento ${t.at ? brl(inv / t.at) : '—'} · ROAS ${(t.fat / inv).toFixed(1)}x` : '',
    '',
    '*Funil de quem chegou no período*',
    `Chegaram ${r.at} → Conversa ${r.contato} → ${nomeEtapa('agendado')} ${r.agendado} → ${nomeEtapa('compareceu')} ${r.compareceu} → ${nomeEtapa('fechou')} ${r.fechou}`,
    '',
    '*De onde vieram*',
    ...porOrigem.map(([o, x]) => `• ${o}: ${x.at} chegaram · ${x.fechou} fecharam (${pctTxt(x.fechou, x.at)}) · ${brl(x.fat)}`),
    '',
    `Gerado pelo ${CONFIG.APP_NAME}`,
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

function filtrosTexto() {
  const { fOrigem, fTrat } = state.res;
  return [fOrigem && `origem: ${fOrigem}`, fTrat && `${T.trat}: ${fTrat}`].filter(Boolean).join(' · ');
}

// ---------- página ----------
export function render() {
  const { ini, fim, preset, fOrigem, fTrat } = state.res;
  const n = diasEntre(ini, fim) + 1;
  const t = soma(ini, fim);
  const p = soma(somarDias(ini, -n), somarDias(ini, -1));
  const leadsAt = base().filter(l => { const k = diaDe(l.criado_em); return k >= ini && k <= fim; });

  let cal;
  if (n > 62) cal = cartoesMeses();
  else { cal = ''; for (let m = inicioMes(ini); m <= fim; m = somarMeses(m, 1)) cal += calendarioMes(m); }

  const tipoBucket = n <= 62 ? 'dia' : n <= 210 ? 'semana' : 'mes';
  const bs = buckets(ini, fim, tipoBucket);
  const porQue = tipoBucket === 'dia' ? 'por dia' : tipoBucket === 'semana' ? 'por semana' : 'por mês';
  const origens = [...new Set([...CONFIG.ORIGENS, ...state.leads.map(l => l.origem).filter(Boolean)])];
  const trats = [...new Set(state.leads.map(l => l.procedimento || 'Não informado'))].sort();
  const agora = new Date();

  const kpi = (rot, val, d, sub = '') => `<div class="kpi"><span class="kpi-rot">${rot}</span><span class="kpi-val">${val}</span>${sub ? `<span class="kpi-sub">${sub}</span>` : ''}${d}</div>`;

  return `<div class="pagina pagina-larga relatorio">
    <div class="rel-cab">
      <span class="logo"><span class="logo-mark">isso<span class="bang">!</span></span><span class="logo-crm">CRM</span></span>
      <div><strong>Relatório de resultados · ${esc(clinicaAtual()?.nome || '')}</strong>
      <span>${esc(titulo())} (${ddmm(ini)}/${ini.slice(0, 4)} a ${ddmm(fim)}/${fim.slice(0, 4)})${filtrosTexto() ? ' · ' + esc(filtrosTexto()) : ''} · gerado em ${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span></div>
    </div>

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

    <div class="res-filtros">
      <select id="r-origem" aria-label="Filtrar por origem"><option value="">Todas as origens</option>${origens.map(o => `<option ${o === fOrigem ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <select id="r-trat" aria-label="Filtrar por ${T.trat}"><option value="">Todos os ${T.trats}</option>${trats.map(o => `<option ${o === fTrat ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
      ${fOrigem || fTrat ? '<button class="link" id="r-limpar">Limpar filtros</button>' : ''}
      <span class="flex1"></span>
      <button class="btn" id="r-copiar">${ICON.copiar}<span>Copiar resumo</span></button>
      <button class="btn btn-primary" id="r-pdf">${ICON.pdf}<span>Exportar PDF</span></button>
    </div>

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

    ${investimento(t, leadsAt)}

    <div class="duas duas-funil">
      ${funilCompleto(leadsAt)}
      ${pipeline()}
    </div>

    ${matriz(leadsAt, 'origem', `De onde vêm os ${T.pessoas}, do início ao fim`, 'Cada origem com quantos chegaram, até onde avançaram, quanto faturaram e em quanto tempo. Percentuais em relação a quem chegou daquela origem.')}
    ${matriz(leadsAt, 'procedimento', `${T.Trats} mais procurados, do início ao fim`, `O mesmo funil por ${T.trat} de interesse.`)}

    <section class="calendarios quebra-antes ${n > 62 ? '' : 'tem-cal'}">${cal}</section>
    ${ini === fim ? listaDia(ini) : ''}

    ${n > 1 ? `<div class="duas">
      ${colunas(bs, 'fat', brl, `Faturamento ${porQue}`, brl(t.fat))}
      ${colunas(bs, 'at', v => plural(v, 'atendimento'), `Atendimentos ${porQue}`, plural(t.at, 'atendimento'))}
    </div>` : ''}

    <div class="duas">
      ${ciclo(leadsAt)}
      ${perdasDetalhe(leadsAt)}
    </div>
    ${horarios(leadsAt)}
    ${n > 1 ? tabelaGrupos(ini, fim) : ''}

    <p class="rel-rodape">Atendimentos, ${T.avals} e faturamento contam pela data em que aconteceram. O funil e as tabelas “do início ao fim” acompanham quem chegou no período.</p>
  </div>`;
}

async function copiarTexto(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); return ok;
  }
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
  $('#r-origem')?.addEventListener('change', e => { r.fOrigem = e.target.value; rerender(); });
  $('#r-trat')?.addEventListener('change', e => { r.fTrat = e.target.value; rerender(); });
  $('#r-limpar')?.addEventListener('click', () => { r.fOrigem = ''; r.fTrat = ''; rerender(); });
  $('#r-invest')?.addEventListener('change', e => {
    const v = String(Number(e.target.value) || '');
    if (v === (lsGet(chaveInvest()) || '')) return;
    lsSet(chaveInvest(), v); setTimeout(rerender, 0);
  });
  $('#r-invest')?.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('#r-copiar')?.addEventListener('click', async () => {
    const n = diasEntre(r.ini, r.fim) + 1;
    const t = soma(r.ini, r.fim);
    const leadsAt = base().filter(l => { const k = diaDe(l.criado_em); return k >= r.ini && k <= r.fim; });
    toast(await copiarTexto(resumoTexto(t, leadsAt)) ? 'Resumo copiado. É só colar no WhatsApp.' : 'Não consegui copiar o resumo.', 'ok');
  });
  $('#r-pdf')?.addEventListener('click', () => {
    const tituloAntes = document.title;
    document.title = `Resultados ${clinicaAtual()?.nome || ''} ${r.ini} a ${r.fim}`.replace(/[\\/:*?"<>|]/g, '-');
    try { window.print(); } catch { toast('Não foi possível abrir a impressão neste navegador.', 'erro'); }
    setTimeout(() => { document.title = tituloAntes; }, 1000);
  });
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
