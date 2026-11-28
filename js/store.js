// =====================================================================
//  Camada de dados: Supabase (produção) ou demonstração (dados locais)
// =====================================================================
import { CONFIG } from './config.js';

const memoria = {};
export function lsGet(k) { try { return localStorage.getItem(k); } catch { return memoria[k] ?? null; } }
export function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { memoria[k] = v; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { delete memoria[k]; } }

const novoId = () =>
  (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const CAMPOS_LEAD = ['clinica_id', 'nome', 'telefone', 'procedimento', 'origem', 'etapa', 'valor',
  'motivo_perda', 'proximo_retorno', 'data_avaliacao', 'observacoes'];

function limpar(dados) {
  const out = {};
  for (const k of CAMPOS_LEAD) if (k in dados) out[k] = dados[k] === '' ? null : dados[k];
  return out;
}

export async function createStore() {
  const temSupabase = CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY;
  return temSupabase ? new SupabaseStore() : new DemoStore();
}

// ---------------------------------------------------------------------
//  SUPABASE
// ---------------------------------------------------------------------
class SupabaseStore {
  demo = false;
  #c = null;

  async c() {
    if (!this.#c) {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      this.#c = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    }
    return this.#c;
  }

  async getSession() { const c = await this.c(); const { data } = await c.auth.getSession(); return data.session; }
  async signIn(email, senha) {
    const c = await this.c();
    const { error } = await c.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
  }
  async resetPassword(email) {
    const c = await this.c();
    const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(error.message);
  }
  async updatePassword(senha) {
    const c = await this.c();
    const { error } = await c.auth.updateUser({ password: senha });
    if (error) throw new Error(error.message);
  }
  async onRecovery(cb) {
    const c = await this.c();
    c.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') cb(); });
  }
  async signOut() { const c = await this.c(); await c.auth.signOut(); }

  async #q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

  async listClinicas() {
    const c = await this.c();
    return this.#q(c.from('clinicas').select('id, nome, whatsapp').eq('ativa', true).order('nome'));
  }
  async listLeads(clinicaId) {
    const c = await this.c();
    return this.#q(c.from('leads').select('*').eq('clinica_id', clinicaId)
      .order('criado_em', { ascending: false }).limit(5000));
  }
  async createLead(dados) {
    const c = await this.c();
    return this.#q(c.from('leads').insert(limpar(dados)).select().single());
  }
  async updateLead(id, patch) {
    const c = await this.c();
    const p = limpar(patch); delete p.clinica_id;
    return this.#q(c.from('leads').update(p).eq('id', id).select().single());
  }
  async deleteLead(id) {
    const c = await this.c();
    await this.#q(c.from('leads').delete().eq('id', id));
  }
  async listHistorico(leadId) {
    const c = await this.c();
    return this.#q(c.from('lead_historico').select('*').eq('lead_id', leadId).order('criado_em', { ascending: false }));
  }
  async addNota(lead, texto) {
    const c = await this.c();
    return this.#q(c.from('lead_historico')
      .insert({ lead_id: lead.id, clinica_id: lead.clinica_id, tipo: 'nota', texto }).select().single());
  }
}

// ---------------------------------------------------------------------
//  DEMONSTRAÇÃO (dados de exemplo salvos no navegador)
// ---------------------------------------------------------------------
const DEMO_KEY = 'isso-crm-demo-v3';

class DemoStore {
  demo = true;
  #db = null;

  get db() {
    if (!this.#db) {
      try { this.#db = JSON.parse(lsGet(DEMO_KEY)); } catch { this.#db = null; }
      if (!this.#db || !Array.isArray(this.#db.leads)) { this.#db = gerarDemo(); this.#salvar(); }
    }
    return this.#db;
  }
  #salvar() { lsSet(DEMO_KEY, JSON.stringify(this.#db)); }
  reset() { lsDel(DEMO_KEY); this.#db = null; }

  async getSession() { return { demo: true }; }
  async signOut() {}
  async listClinicas() { return structuredClone(this.db.clinicas); }
  async listLeads(cid) {
    return structuredClone(this.db.leads.filter(l => l.clinica_id === cid)
      .sort((a, b) => b.criado_em.localeCompare(a.criado_em)));
  }
  #hist(lead, tipo, texto) {
    this.db.historico.push({ id: novoId(), lead_id: lead.id, clinica_id: lead.clinica_id, tipo, texto,
      criado_em: new Date().toISOString() });
  }
  async createLead(dados) {
    const agora = new Date().toISOString();
    const lead = { id: novoId(), origem: 'Outro', etapa: 'novo', ...limpar(dados), criado_em: agora, atualizado_em: agora,
      fechado_em: null };
    if (lead.etapa === 'fechou') lead.fechado_em = agora;
    this.db.leads.push(lead);
    this.#hist(lead, 'etapa', 'criado>' + lead.etapa);
    this.#salvar();
    return structuredClone(lead);
  }
  async updateLead(id, patch) {
    const lead = this.db.leads.find(l => l.id === id);
    if (!lead) throw new Error('Lead não encontrado');
    const p = limpar(patch); delete p.clinica_id;
    const etapaAntes = lead.etapa;
    Object.assign(lead, p, { atualizado_em: new Date().toISOString() });
    if (lead.etapa === 'fechou' && etapaAntes !== 'fechou') lead.fechado_em = new Date().toISOString();
    if (lead.etapa !== 'fechou') lead.fechado_em = null;
    if (lead.etapa !== etapaAntes) this.#hist(lead, 'etapa', etapaAntes + '>' + lead.etapa);
    this.#salvar();
    return structuredClone(lead);
  }
  async deleteLead(id) {
    this.db.leads = this.db.leads.filter(l => l.id !== id);
    this.db.historico = this.db.historico.filter(h => h.lead_id !== id);
    this.#salvar();
  }
  async listHistorico(leadId) {
    return structuredClone(this.db.historico.filter(h => h.lead_id === leadId)
      .sort((a, b) => b.criado_em.localeCompare(a.criado_em)));
  }
  async addNota(lead, texto) {
    this.#hist(lead, 'nota', texto); this.#salvar();
  }
}

function gerarDemo() {
  let s = 20261128;
  const r = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const pick = a => a[Math.floor(r() * a.length)];
  const clinica = { id: 'demo-clinica', nome: 'Clínica Sorriso & Pele', whatsapp: '31999990000' };

  const nomes = ['Ana', 'Juliana', 'Mariana', 'Fernanda', 'Camila', 'Patrícia', 'Bruna', 'Letícia', 'Aline', 'Carla',
    'Renata', 'Vanessa', 'Beatriz', 'Larissa', 'Gabriela', 'Tatiane', 'Débora', 'Priscila', 'Rafaela', 'Natália',
    'Lucas', 'Rodrigo', 'Thiago', 'Marcelo', 'Eduardo', 'Sabrina', 'Isabela', 'Daniela', 'Cristina', 'Helena',
    'Paula', 'Jéssica', 'Amanda', 'Luana', 'Viviane', 'Simone', 'Kátia', 'Flávia', 'Raquel', 'Bianca', 'Elaine',
    'Márcia', 'Roberta', 'Sílvia', 'Mônica', 'Talita', 'Gustavo', 'Felipe', 'Carolina', 'Lívia'];
  const sobren = ['Ribeiro', 'Costa', 'Alves', 'Lima', 'Rocha', 'Souza', 'Martins', 'Gomes', 'Ferreira', 'Mendes',
    'Dias', 'Cardoso', 'Nunes', 'Teixeira', 'Pinto', 'Barros', 'Moreira', 'Araújo', 'Castro', 'Freitas', 'Oliveira',
    'Santos', 'Carvalho', 'Azevedo', 'Melo', 'Lopes', 'Vieira', 'Campos', 'Batista', 'Monteiro', 'Fonseca', 'Ramos'];
  const precos = { 'Lente de contato dental': 12000, 'Clareamento': 900, 'Implante': 4500, 'Alinhadores': 7000,
    'Avaliação odontológica': 250, 'Harmonização facial': 5500, 'Botox': 1200, 'Preenchimento labial': 1600,
    'Bioestimulador': 2500, 'Limpeza de pele': 250, 'Depilação a laser': 1800 };
  const procPeso = ['Lente de contato dental', 'Lente de contato dental', 'Clareamento', 'Clareamento', 'Implante',
    'Alinhadores', 'Avaliação odontológica', 'Harmonização facial', 'Harmonização facial', 'Botox', 'Botox',
    'Preenchimento labial', 'Bioestimulador', 'Limpeza de pele', 'Limpeza de pele', 'Depilação a laser'];
  const origensPeso = ['WhatsApp pelo Instagram', 'WhatsApp pelo Instagram', 'WhatsApp pelo Instagram', 'WhatsApp pelo Instagram',
    'WhatsApp pelo site', 'WhatsApp pelo site', 'WhatsApp pelo site', 'Direct do Instagram', 'Direct do Instagram',
    'Anúncio', 'Anúncio', 'Google', 'Indicação', 'Indicação'];
  const notas = ['Pediu valores por WhatsApp.', 'Quer parcelar no cartão.', 'Prefere horário após as 18h.',
    'Viu o antes e depois no Instagram.', 'Vai conversar com o marido.', 'Já fez clareamento antes.', 'Indicação da Paula.'];

  const DIA = 86400000, agora = Date.now();
  const h0 = new Date(); h0.setHours(0, 0, 0, 0);
  const isoData = ms => { const d = new Date(ms); const z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };

  const leads = [], historico = [];
  let i = 0;
  for (let dia = 180; dia >= 0; dia--) {
    const base = h0.getTime() - dia * DIA;
    const dow = new Date(base).getDay();
    const media = dow === 0 ? 0.6 : dow === 6 ? 2 : 4.2;
    const n = Math.max(0, Math.round(media + (r() - 0.5) * 4));
    for (let j = 0; j < n; j++) {
      const criado = base + (8 + r() * 12) * 3600000;
      if (criado > agora) continue;
      const idade = (agora - criado) / DIA;
      const proc = pick(procPeso);
      const x = r();
      let etapa;
      if (idade < 2) etapa = x < 0.55 ? 'novo' : 'contato';
      else if (idade < 10) etapa = x < 0.1 ? 'novo' : x < 0.4 ? 'contato' : x < 0.62 ? 'agendado' : x < 0.74 ? 'compareceu' : x < 0.86 ? 'fechou' : 'perdido';
      else etapa = x < 0.02 ? 'contato' : x < 0.04 ? 'compareceu' : x < 0.33 ? 'fechou' : 'perdido';

      const aberto = ['novo', 'contato', 'agendado', 'compareceu'].includes(etapa);
      let avaliacao = null;
      if (etapa === 'agendado') avaliacao = h0.getTime() + Math.floor(r() * 8) * DIA + (9 + Math.floor(r() * 9)) * 3600000;
      else if (['compareceu', 'fechou'].includes(etapa) || (etapa === 'perdido' && r() < 0.35))
        avaliacao = Math.min(agora - 3600000, criado + (1 + Math.floor(r() * 5)) * DIA);
      if (avaliacao) { const d = new Date(avaliacao); d.setHours(9 + Math.floor(r() * 9), r() < 0.5 ? 0 : 30, 0, 0); avaliacao = Math.min(d.getTime(), etapa === 'agendado' ? Infinity : agora - 3600000); }
      const fechado = etapa === 'fechou' ? Math.min(agora - 1800000, (avaliacao || criado) + Math.floor(r() ** 2 * 12) * DIA + (2 + r() * 6) * 3600000) : null;
      const atualizado = fechado ?? (aberto ? Math.min(agora, criado + Math.floor(r() * 3) * DIA) : Math.min(agora, criado + (3 + r() * 6) * DIA));
      let retorno = null;
      if (aberto && etapa !== 'agendado' && r() < 0.85) retorno = isoData(h0.getTime() + (r() < 0.12 ? -1 - Math.floor(r() * 3) : Math.floor(r() * 7)) * DIA);

      const lead = {
        id: 'demo-' + (i++), clinica_id: clinica.id, nome: pick(nomes) + ' ' + pick(sobren),
        telefone: `(31) 9${8000 + Math.floor(r() * 1999)}-${1000 + Math.floor(r() * 8999)}`,
        procedimento: proc, origem: pick(origensPeso), etapa,
        valor: (etapa === 'fechou' || (etapa === 'compareceu' && r() < 0.7)) ? Math.round(precos[proc] * (0.8 + r() * 0.5) / 50) * 50 : null,
        motivo_perda: etapa === 'perdido' ? pick(['Preço', 'Preço', 'Não respondeu', 'Não respondeu', 'Não respondeu', 'Fechou com outra clínica', 'Sem interesse no momento']) : null,
        proximo_retorno: retorno,
        data_avaliacao: avaliacao ? new Date(avaliacao).toISOString() : null,
        observacoes: r() < 0.35 ? pick(notas) : null,
        criado_em: new Date(criado).toISOString(),
        atualizado_em: new Date(atualizado).toISOString(),
        fechado_em: fechado ? new Date(fechado).toISOString() : null,
      };
      leads.push(lead);
      historico.push({ id: novoId(), lead_id: lead.id, clinica_id: clinica.id, tipo: 'etapa', texto: 'criado>novo', criado_em: lead.criado_em });
      if (etapa !== 'novo') historico.push({ id: novoId(), lead_id: lead.id, clinica_id: clinica.id, tipo: 'etapa', texto: 'novo>' + etapa, criado_em: lead.atualizado_em });
    }
  }
  return { clinicas: [clinica], leads, historico };
}
