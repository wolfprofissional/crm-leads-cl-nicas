// =====================================================================
//  Utilidades compartilhadas
// =====================================================================
import { CONFIG, ETAPAS } from './config.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const brlCurto = n => {
  n = Number(n) || 0;
  if (n >= 1e6) return 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (n >= 1e4) return 'R$ ' + Math.round(n / 1e3) + ' mil';
  if (n >= 1e3) return 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return brl(n);
};
export const pct = n => (isFinite(n) ? Math.round(n * 100) : 0) + '%';
export const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;

// ---------- datas (sempre em "YYYY-MM-DD", horário local) ----------
const z = n => String(n).padStart(2, '0');
export const isoDia = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const hoje = () => isoDia(new Date());
export const kDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const somarDias = (k, n) => { const d = kDate(k); d.setDate(d.getDate() + n); return isoDia(d); };
export const diaDe = ts => ts ? isoDia(new Date(ts)) : null;
export const diasEntre = (a, b) => Math.round((kDate(b) - kDate(a)) / 86400000);
export const inicioSemana = k => { const d = kDate(k); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return isoDia(d); };
export const inicioMes = k => k.slice(0, 8) + '01';
export const fimMes = k => { const d = kDate(k); return isoDia(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
export const somarMeses = (k, n) => { const d = kDate(k); return isoDia(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
export const ddmm = k => k ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : '';
export const hora = ts => { const d = new Date(ts); return `${z(d.getHours())}:${z(d.getMinutes())}`; };
export const dataHora = ts => `${ddmm(diaDe(ts))} ${hora(ts)}`;
export const diasDesde = ts => Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 86400000));
export const ha = ts => { const d = Math.max(0, diasEntre(diaDe(ts), hoje())); return d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; };
export const toLocalInput = ts => { if (!ts) return ''; const d = new Date(ts); return `${isoDia(d)}T${z(d.getHours())}:${z(d.getMinutes())}`; };

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const SEM_LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const nomeMes = k => { const d = kDate(k); return MESES[d.getMonth()]; };
export const mesAno = k => { const d = kDate(k); const m = MESES[d.getMonth()]; return m[0].toUpperCase() + m.slice(1) + ' ' + d.getFullYear(); };
export const diaCurto = k => { const d = kDate(k); return `${SEM[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
export const diaLongo = k => { const d = kDate(k); return `${SEM_LONGO[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
export const semanaCurta = k => SEM[kDate(k).getDay()];

export const etapaNome = id => ETAPAS.find(e => e.id === id)?.nome ?? id;
export const iniciais = nome => (nome || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
export const primeiroNome = nome => (nome || '').trim().split(/\s+/)[0] || '';

export function waLink(lead, clinicaNome, tipo = 'msg') {
  let d = String(lead.telefone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 11) d = '55' + d;
  let msg = tipo === 'confirma' && lead.data_avaliacao ? CONFIG.WHATSAPP_CONFIRMA : CONFIG.WHATSAPP_MSG;
  const k = diaDe(lead.data_avaliacao);
  const quando = k ? (k === hoje() ? 'hoje' : k === somarDias(hoje(), 1) ? 'amanhã' : `${diaCurto(k)}`) + ` às ${hora(lead.data_avaliacao)}` : '';
  msg = msg.replace('{nome}', primeiroNome(lead.nome)).replace('{clinica}', clinicaNome || '').replace('{quando}', quando);
  return `https://wa.me/${d}?text=${encodeURIComponent(msg)}`;
}

export function toast(msg, tipo = 'ok') {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.dataset.tipo = tipo; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

export const logo = (cls = '') => `<span class="logo ${cls}"><span class="logo-mark">isso<span class="bang">!</span></span><span class="logo-crm">CRM</span></span>`;

export const ICON = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3Z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="m20 20-3.5-3.5"/></svg>',
  seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-5-5 5 5-5 5"/></svg>',
  esq: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m15 6-6 6 6 6"/></svg>',
  dir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m9 6 6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  funil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5Z"/></svg>',
  sino: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4h4"/></svg>',
  equipe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M21 20c0-2.6-1.6-4.6-4-5.3"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6m-6 4h4"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M9 9h11v11H9zM5 15H4V4h11v1"/></svg>',
  grafico: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M5 20V10m7 10V4m7 16v-7"/></svg>',
};
