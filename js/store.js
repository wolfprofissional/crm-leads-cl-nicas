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
  'motivo_perda', 'proximo_retorno', 'data_avaliacao', 'observacoes', 'extras', 'criado_em', 'fechado_em'];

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
    if (error) {
      const m = error.message || '';
      if (/invalid login/i.test(m)) throw new Error('E-mail ou senha incorretos.');
      if (/not confirmed/i.test(m)) throw new Error('Confirme seu e-mail antes de entrar. Procure o link que enviamos (veja também o spam).');
      throw new Error(m);
    }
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

  // Cadastro de um consultório novo: o banco cria a clínica (ver schema.sql)
  async signUp({ email, senha, ...dados }) {
    const c = await this.c();
    const base = location.origin + location.pathname.replace(/[^/]*$/, '');
    const meta = dados.convite ? { convite: dados.convite } : { cadastro: 'clinica', ...dados };
    const { data, error } = await c.auth.signUp({
      email, password: senha,
      options: { data: meta, emailRedirectTo: base },
    });
    if (error) {
      const m = error.message || '';
      if (/registered|already/i.test(m)) throw new Error('Este e-mail já tem cadastro. Entre pelo login.');
      if (/password/i.test(m)) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
      if (/rate|security purposes/i.test(m)) throw new Error('Muitas tentativas seguidas. Espere um minuto e tente de novo.');
      throw new Error('Não foi possível concluir o cadastro. ' + m);
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
      throw new Error('Este e-mail já tem cadastro. Entre pelo login.');
    return { sessao: !!data.session };
  }

  async #q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

  // ---------- equipe ----------
  async meuUsuario() { const c = await this.c(); const { data } = await c.auth.getUser(); return data.user ? { id: data.user.id, email: data.user.email } : null; }
  async listEquipe(cid) { const c = await this.c(); return this.#q(c.rpc('equipe_da_clinica', { cid })); }
  async listConvites(cid) {
    const c = await this.c();
    return this.#q(c.from('convites').select('id, email, papel, token, criado_em').eq('clinica_id', cid).is('aceito_em', null).order('criado_em', { ascending: false }));
  }
  async criarConvite(cid, email, papel) {
    const c = await this.c();
    return this.#q(c.from('convites').insert({ clinica_id: cid, email: email.trim().toLowerCase(), papel }).select('id, email, papel, token, criado_em').single());
  }
  async cancelarConvite(id) { const c = await this.c(); await this.#q(c.from('convites').delete().eq('id', id)); }
  async removerMembro(cid, uid) { const c = await this.c(); await this.#q(c.rpc('remover_membro', { cid, uid })); }
  async verConvite(t) { const c = await this.c(); const r = await this.#q(c.rpc('ver_convite', { t })); return r && r[0] ? r[0] : null; }
  async aceitarConvite(t) { const c = await this.c(); return this.#q(c.rpc('aceitar_convite', { t })); }

  async listClinicas() {
    const c = await this.c();
    return this.#q(c.from('clinicas').select('id, nome, whatsapp, status, teste_ate, especialidade').eq('ativa', true).order('nome'));
  }
  async listLeads(clinicaId) {
    const c = await this.c();
    return this.#q(c.from('pacientes').select('*').eq('clinica_id', clinicaId)
      .order('criado_em', { ascending: false }).limit(5000));
  }
  async createLead(dados) {
    const c = await this.c();
    return this.#q(c.from('pacientes').insert(limpar(dados)).select().single());
  }
  async updateLead(id, patch) {
    const c = await this.c();
    const p = limpar(patch); delete p.clinica_id;
    return this.#q(c.from('pacientes').update(p).eq('id', id).select().single());
  }
  async deleteLead(id) {
    const c = await this.c();
    await this.#q(c.from('pacientes').delete().eq('id', id));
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
const DEMO_KEY = 'isso-crm-demo-v5';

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

  get logado() { return !!this.db.usuario; }
  async getSession() { return { demo: true }; }
  async signOut() { this.db.usuario = null; this.#salvar(); }
  async resetPassword() { throw new Error('Na demonstração não enviamos e-mails. Com o sistema no ar, chega um link para criar uma nova senha.'); }

  #prep() {
    const db = this.db;
    db.contas = db.contas || []; db.membros = db.membros || []; db.convites = db.convites || [];
    // contas antigas guardavam a clínica direto na conta
    db.contas.forEach(c => { if (c.clinica_id && !db.membros.some(m => m.email === c.email && m.clinica_id === c.clinica_id))
      db.membros.push({ clinica_id: c.clinica_id, email: c.email, papel: 'dono', criado_em: new Date().toISOString() }); });
    if (!db.membros.some(m => m.clinica_id === 'demo-clinica'))
      db.membros.push({ clinica_id: 'demo-clinica', email: 'voce@exemplo.com', papel: 'dono', criado_em: new Date().toISOString() });
    return db;
  }
  #entrarComo(email) {
    const db = this.db; db.usuario = email;
    const m = db.membros.find(x => x.email === email);
    if (m) lsSet('isso-clinica', m.clinica_id);
    this.#salvar();
  }

  // Na demonstração, o cadastro cria um consultório só deste navegador, vazio e com o nome informado
  async signUp(d) {
    await new Promise(r => setTimeout(r, 500));
    const db = this.#prep();
    const email = d.email.trim().toLowerCase();
    if (db.contas.some(c => c.email === email)) throw new Error('Este e-mail já tem cadastro. Use a aba Entrar.');
    if (d.convite) {
      const cv = db.convites.find(x => x.token === d.convite && !x.aceito_em);
      if (!cv) throw new Error('Convite inválido ou já utilizado.');
      if (cv.email !== email) throw new Error(`Este convite foi enviado para ${cv.email}.`);
      db.contas.push({ email, senha: d.senha });
      db.membros.push({ clinica_id: cv.clinica_id, email, papel: cv.papel, criado_em: new Date().toISOString() });
      cv.aceito_em = new Date().toISOString();
      this.#entrarComo(email); lsSet('isso-view', 'funil');
      return { sessao: true, demo: true, convite: true };
    }
    const fim = new Date(); fim.setDate(fim.getDate() + (CONFIG.DIAS_TESTE || 14));
    const z = n => String(n).padStart(2, '0');
    const clinica = { id: novoId(), nome: d.clinica_nome, whatsapp: d.whatsapp, status: 'teste', especialidade: d.especialidade || 'odonto',
      teste_ate: `${fim.getFullYear()}-${z(fim.getMonth() + 1)}-${z(fim.getDate())}` };
    db.clinicas.push(clinica);
    db.contas.push({ email, senha: d.senha, nome: d.responsavel });
    db.membros.push({ clinica_id: clinica.id, email, papel: 'dono', criado_em: new Date().toISOString() });
    this.#entrarComo(email); lsSet('isso-view', 'funil');
    return { sessao: true, demo: true };
  }
  async signIn(email, senha) {
    await new Promise(r => setTimeout(r, 400));
    const db = this.#prep();
    const conta = db.contas.find(c => c.email === email.trim().toLowerCase());
    if (!conta || conta.senha !== senha) throw new Error('E-mail ou senha incorretos.');
    this.#entrarComo(conta.email);
  }
  async listClinicas() {
    const db = this.#prep();
    if (!db.usuario) return structuredClone(db.clinicas.filter(c => c.id === 'demo-clinica'));
    const ids = db.membros.filter(m => m.email === db.usuario).map(m => m.clinica_id);
    return structuredClone(db.clinicas.filter(c => ids.includes(c.id)));
  }

  // ---------- equipe (demonstração) ----------
  async meuUsuario() { const db = this.#prep(); const e = db.usuario || 'voce@exemplo.com'; return { id: e, email: e }; }
  async listEquipe(cid) {
    const db = this.#prep();
    return db.membros.filter(m => m.clinica_id === cid).map(m => ({ user_id: m.email, email: m.email, papel: m.papel, criado_em: m.criado_em }));
  }
  async listConvites(cid) { return structuredClone(this.#prep().convites.filter(c => c.clinica_id === cid && !c.aceito_em)); }
  async criarConvite(cid, email, papel) {
    const db = this.#prep(); email = email.trim().toLowerCase();
    if (db.membros.some(m => m.clinica_id === cid && m.email === email)) throw new Error('Essa pessoa já faz parte da equipe.');
    const cv = { id: novoId(), clinica_id: cid, email, papel, token: novoId(), criado_em: new Date().toISOString(), aceito_em: null };
    db.convites.push(cv); this.#salvar(); return structuredClone(cv);
  }
  async cancelarConvite(id) { const db = this.#prep(); db.convites = db.convites.filter(c => c.id !== id); this.#salvar(); }
  async removerMembro(cid, uid) {
    const db = this.#prep(); const eu = db.usuario || 'voce@exemplo.com';
    if (uid === eu) throw new Error('Você não pode remover a si mesmo.');
    db.membros = db.membros.filter(m => !(m.clinica_id === cid && m.email === uid)); this.#salvar();
  }
  async verConvite(t) {
    const db = this.#prep(); const cv = db.convites.find(c => c.token === t); if (!cv) return null;
    const cl = db.clinicas.find(c => c.id === cv.clinica_id) || {};
    return { clinica: cl.nome, email: cv.email, especialidade: cl.especialidade || 'odonto', valido: !cv.aceito_em };
  }
  async aceitarConvite(t) {
    const db = this.#prep(); const cv = db.convites.find(c => c.token === t && !c.aceito_em);
    if (!cv) throw new Error('Convite inválido ou já utilizado.');
    if (cv.email !== db.usuario) throw new Error(`Este convite foi enviado para ${cv.email}.`);
    if (!db.membros.some(m => m.clinica_id === cv.clinica_id && m.email === cv.email))
      db.membros.push({ clinica_id: cv.clinica_id, email: cv.email, papel: cv.papel, criado_em: new Date().toISOString() });
    cv.aceito_em = new Date().toISOString(); lsSet('isso-clinica', cv.clinica_id); this.#salvar();
    return cv.clinica_id;
  }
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
    const d = limpar(dados);
    const lead = { id: novoId(), origem: 'Outro', etapa: 'novo', extras: {}, ...d, criado_em: d.criado_em || agora, atualizado_em: agora,
      fechado_em: null };
    if (lead.etapa === 'fechou') lead.fechado_em = d.fechado_em || agora;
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
    if (lead.etapa === 'fechou' && !lead.fechado_em) lead.fechado_em = new Date().toISOString();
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
  const clinica = { id: 'demo-clinica', nome: 'Odonto Sorriso', whatsapp: '31999990000', status: 'ativa', especialidade: 'odonto' };

  const nomes = ['Ana', 'Juliana', 'Mariana', 'Fernanda', 'Camila', 'Patrícia', 'Bruna', 'Letícia', 'Aline', 'Carla',
    'Renata', 'Vanessa', 'Beatriz', 'Larissa', 'Gabriela', 'Tatiane', 'Débora', 'Priscila', 'Rafaela', 'Natália',
    'Lucas', 'Rodrigo', 'Thiago', 'Marcelo', 'Eduardo', 'Sabrina', 'Isabela', 'Daniela', 'Cristina', 'Helena',
    'Paula', 'Jéssica', 'Amanda', 'Luana', 'Viviane', 'Simone', 'Kátia', 'Flávia', 'Raquel', 'Bianca', 'Elaine',
    'Márcia', 'Roberta', 'Sílvia', 'Mônica', 'Talita', 'Gustavo', 'Felipe', 'Carolina', 'Lívia'];
  const sobren = ['Ribeiro', 'Costa', 'Alves', 'Lima', 'Rocha', 'Souza', 'Martins', 'Gomes', 'Ferreira', 'Mendes',
    'Dias', 'Cardoso', 'Nunes', 'Teixeira', 'Pinto', 'Barros', 'Moreira', 'Araújo', 'Castro', 'Freitas', 'Oliveira',
    'Santos', 'Carvalho', 'Azevedo', 'Melo', 'Lopes', 'Vieira', 'Campos', 'Batista', 'Monteiro', 'Fonseca', 'Ramos'];
  const precos = { 'Lentes de contato dental': 14000, 'Facetas em resina': 4500, 'Clareamento': 900, 'Implante': 3800,
    'Protocolo (prótese sobre implante)': 28000, 'Prótese': 3500, 'Alinhadores invisíveis': 9000, 'Aparelho ortodôntico': 3200,
    'Canal (endodontia)': 1100, 'Limpeza e profilaxia': 250, 'Restauração': 280, 'Extração de siso': 600,
    'Harmonização orofacial': 2500, 'Avaliação geral': 200 };
  const procPeso = ['Lentes de contato dental', 'Lentes de contato dental', 'Lentes de contato dental', 'Facetas em resina',
    'Clareamento', 'Clareamento', 'Clareamento', 'Implante', 'Implante', 'Protocolo (prótese sobre implante)',
    'Prótese', 'Alinhadores invisíveis', 'Alinhadores invisíveis', 'Aparelho ortodôntico', 'Canal (endodontia)',
    'Limpeza e profilaxia', 'Limpeza e profilaxia', 'Restauração', 'Extração de siso', 'Harmonização orofacial', 'Avaliação geral'];
  const origensPeso = ['WhatsApp pelo Instagram', 'WhatsApp pelo Instagram', 'WhatsApp pelo Instagram', 'WhatsApp pelo Instagram',
    'WhatsApp pelo site', 'WhatsApp pelo site', 'WhatsApp pelo site', 'Direct do Instagram', 'Direct do Instagram',
    'Anúncio', 'Anúncio', 'Google', 'Indicação', 'Indicação'];
  const notas = ['Pediu valor das lentes pelo WhatsApp.', 'Quer parcelar no cartão.', 'Prefere horário após as 18h.',
    'Viu o antes e depois no Instagram.', 'Tem medo de dentista, ir com calma.', 'Perguntou se aceita convênio.',
    'Indicação de outra paciente.', 'Sente dor no dente do siso.'];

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
        motivo_perda: etapa === 'perdido' ? pick(['Preço', 'Preço', 'Não respondeu', 'Não respondeu', 'Não respondeu', 'Vai pensar / sem urgência', 'Vai pensar / sem urgência', 'Fechou com outro dentista', 'Medo ou insegurança', 'Queria convênio']) : null,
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
