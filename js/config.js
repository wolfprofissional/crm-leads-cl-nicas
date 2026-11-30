// =====================================================================
//  Isso! CRM — configurações (é aqui que você personaliza)
// =====================================================================

export const CONFIG = {
  APP_NAME: 'Isso! CRM',

  // Conexão com o Supabase (Project Settings > API).
  // Vazio = MODO DEMONSTRAÇÃO, com dados de exemplo salvos só no navegador.
  // A "anon key" é pública por natureza: quem protege os dados é o banco (RLS).
  SUPABASE_URL: 'https://okyiixvdizsfufcrzwkn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_2WbHDMivBA3TZhPSfexJ2Q_8eMTK61D',

  // De onde o contato chegou (a maioria chega pelo WhatsApp do site ou do Instagram)
  ORIGENS: [], // preenchido pelo perfil (veja ORIGENS_PADRAO e PERFIS)

  // Dias de teste grátis para quem se cadastra sozinho
  DIAS_TESTE: 14,

  // WhatsApp da agência, para o cliente falar com vocês (ex.: '5531999999999')
  WHATSAPP_AGENCIA: '',

  // Preenchidos pelo perfil da clínica (veja PERFIS abaixo)
  SLOGAN: '', WHATSAPP_MSG: '', WHATSAPP_CONFIRMA: '', PROCEDIMENTOS: [], MOTIVOS_PERDA: [],
};

// =====================================================================
//  PERFIS — cada tipo de profissional vê o CRM com a sua linguagem.
//  A estrutura é a mesma; mudam nomes, etapas, listas e mensagens.
// =====================================================================
export const ORIGENS_PADRAO = [
  'WhatsApp pelo Instagram',
  'WhatsApp pelo site',
  'Direct do Instagram',
  'Anúncio',
  'Google',
  'Indicação',
  'Outro',
];

export const PERFIS = {
  odonto: {
    id: 'odonto', rotulo: 'Dentista', area: 'Odontologia', selo: 'Odonto',
    slogan: 'O CRM do consultório odontológico',
    local: 'consultório', Local: 'Consultório', localDo: 'do consultório', noLocal: 'no consultório',
    profissionais: 'dentistas', registro: 'CRO', registroEx: 'Ex.: CRO-MG 12345',
    t: { pessoa: 'paciente', pessoas: 'pacientes', novo: 'Novo paciente', novos: 'novos', o: 'o',
         aval: 'avaliação', avals: 'avaliações', trat: 'tratamento', trats: 'tratamentos', fechado: 'fechado', fechados: 'fechados' },
    etapas: { novo: ['Novo paciente', 'Novos'], contato: ['Em conversa', 'Conversa'], agendado: ['Avaliação marcada', 'Marcada'],
              compareceu: ['Orçamento apresentado', 'Orçamento'], fechou: ['Fechou tratamento', 'Fechou'], perdido: ['Não fechou', 'Não fechou'] },
    procedimentos: ['Lentes de contato dental', 'Facetas em resina', 'Clareamento', 'Implante', 'Protocolo (prótese sobre implante)',
      'Prótese', 'Alinhadores invisíveis', 'Aparelho ortodôntico', 'Canal (endodontia)', 'Limpeza e profilaxia',
      'Restauração', 'Extração de siso', 'Harmonização orofacial', 'Avaliação geral'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outro dentista', 'Medo ou insegurança', 'Queria convênio', 'Outro'],
    msg: 'Olá, {nome}! Tudo bem? Aqui é da {clinica} 😊 Vi sua mensagem e já vou te ajudar.',
    confirma: 'Olá, {nome}! Passando para confirmar sua consulta de avaliação {quando} aqui na {clinica}. Podemos confirmar? 😊',
    exProc: 'Ex.: lentes de contato dental', exObs: 'Ex.: tem medo de dentista, prefere horário à noite, quer parcelar…',
    exNota: 'Anotar (ex.: enviei o plano de tratamento)', pitch: 'Do “oi, quanto custa a lente?” no WhatsApp até o tratamento fechado.',
  },
  medicina: {
    id: 'medicina', rotulo: 'Médico(a)', area: 'Medicina', selo: 'Medicina',
    slogan: 'O CRM do consultório médico',
    local: 'consultório', Local: 'Consultório', localDo: 'do consultório', noLocal: 'no consultório',
    profissionais: 'médicos', registro: 'CRM', registroEx: 'Ex.: CRM-MG 12345',
    t: { pessoa: 'paciente', pessoas: 'pacientes', novo: 'Novo paciente', novos: 'novos', o: 'o',
         aval: 'consulta', avals: 'consultas', trat: 'tratamento', trats: 'tratamentos', fechado: 'fechado', fechados: 'fechados' },
    etapas: { novo: ['Novo paciente', 'Novos'], contato: ['Em conversa', 'Conversa'], agendado: ['Consulta marcada', 'Marcada'],
              compareceu: ['Consultou / orçamento', 'Consultou'], fechou: ['Fechou tratamento', 'Fechou'], perdido: ['Não fechou', 'Não fechou'] },
    procedimentos: ['Consulta particular', 'Retorno', 'Check-up', 'Toxina botulínica', 'Preenchimento', 'Bioestimulador',
      'Tratamento a laser', 'Protocolo de emagrecimento', 'Terapia hormonal', 'Soroterapia', 'Transplante capilar',
      'Pequena cirurgia', 'Cirurgia plástica'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outro médico', 'Queria convênio', 'Medo ou insegurança', 'Outro'],
    msg: 'Olá, {nome}! Tudo bem? Aqui é do {clinica} 😊 Vi sua mensagem e já vou te ajudar.',
    confirma: 'Olá, {nome}! Passando para confirmar sua consulta {quando} aqui no {clinica}. Podemos confirmar? 😊',
    exProc: 'Ex.: consulta particular, check-up', exObs: 'Ex.: tem plano de saúde, prefere horário à noite, quer parcelar…',
    exNota: 'Anotar (ex.: enviei o orçamento do procedimento)', pitch: 'Do “oi, tem horário pra consulta?” no WhatsApp até o tratamento fechado.',
  },
  estetica: {
    id: 'estetica', rotulo: 'Esteticista', area: 'Estética', selo: 'Estética',
    slogan: 'O CRM da clínica de estética',
    local: 'clínica', Local: 'Clínica', localDo: 'da clínica', noLocal: 'na clínica',
    profissionais: 'profissionais', registro: 'Registro profissional', registroEx: 'Se tiver',
    t: { pessoa: 'cliente', pessoas: 'clientes', novo: 'Novo cliente', novos: 'novos', o: 'o',
         aval: 'avaliação', avals: 'avaliações', trat: 'procedimento', trats: 'procedimentos', fechado: 'fechado', fechados: 'fechados' },
    etapas: { novo: ['Novo cliente', 'Novos'], contato: ['Em conversa', 'Conversa'], agendado: ['Avaliação marcada', 'Marcada'],
              compareceu: ['Proposta apresentada', 'Proposta'], fechou: ['Fechou pacote', 'Fechou'], perdido: ['Não fechou', 'Não fechou'] },
    procedimentos: ['Limpeza de pele', 'Peeling', 'Microagulhamento', 'Drenagem linfática', 'Massagem modeladora',
      'Depilação a laser', 'Design de sobrancelhas', 'Criolipólise', 'Radiofrequência', 'Ultrassom microfocado',
      'Tratamento para manchas', 'Pacote corporal', 'Pacote facial'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outra clínica', 'Sem tempo / agenda', 'Outro'],
    msg: 'Oi, {nome}! Tudo bem? Aqui é da {clinica} 💆‍♀️ Vi sua mensagem e já vou te ajudar.',
    confirma: 'Oi, {nome}! Passando para confirmar sua avaliação {quando} aqui na {clinica}. Podemos confirmar? 😊',
    exProc: 'Ex.: limpeza de pele, pacote de drenagem', exObs: 'Ex.: quer pacote de 10 sessões, prefere sábado, quer parcelar…',
    exNota: 'Anotar (ex.: enviei os valores do pacote)', pitch: 'Do “oi, quanto custa a limpeza de pele?” no WhatsApp até o pacote fechado.',
  },
  veterinaria: {
    id: 'veterinaria', rotulo: 'Veterinário(a)', area: 'Veterinária', selo: 'Vet',
    slogan: 'O CRM da clínica veterinária',
    local: 'clínica', Local: 'Clínica', localDo: 'da clínica', noLocal: 'na clínica',
    profissionais: 'veterinários', registro: 'CRMV', registroEx: 'Ex.: CRMV-MG 12345',
    t: { pessoa: 'tutor', pessoas: 'tutores', novo: 'Novo tutor', novos: 'novos', o: 'o',
         aval: 'consulta', avals: 'consultas', trat: 'serviço', trats: 'serviços', fechado: 'fechado', fechados: 'fechados' },
    etapas: { novo: ['Novo tutor', 'Novos'], contato: ['Em conversa', 'Conversa'], agendado: ['Consulta marcada', 'Marcada'],
              compareceu: ['Atendido / orçamento', 'Atendido'], fechou: ['Fechou serviço', 'Fechou'], perdido: ['Não fechou', 'Não fechou'] },
    procedimentos: ['Consulta', 'Vacinação', 'Castração', 'Check-up / exames', 'Cirurgia', 'Limpeza de tártaro',
      'Dermatologia', 'Ortopedia', 'Microchipagem', 'Internação', 'Banho e tosa', 'Plano de saúde pet'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outra clínica', 'Distância / horário', 'Outro'],
    msg: 'Oi, {nome}! Tudo bem? Aqui é da {clinica} 🐾 Vi sua mensagem e já vou te ajudar.',
    confirma: 'Oi, {nome}! Passando para confirmar a consulta do seu pet {quando} aqui na {clinica}. Podemos confirmar? 🐾',
    exProc: 'Ex.: castração, vacinas, check-up', exObs: 'Ex.: nome do pet, espécie e idade, prefere sábado…',
    exNota: 'Anotar (ex.: enviei o orçamento da castração)', pitch: 'Do “oi, quanto custa a castração?” no WhatsApp até o serviço fechado.',
  },
  agencia: {
    id: 'agencia', rotulo: 'Agência', area: 'Marketing digital', selo: 'Agência',
    slogan: 'O CRM da agência de marketing digital',
    local: 'agência', Local: 'Agência', localDo: 'da agência', noLocal: 'na agência',
    profissionais: 'profissionais', registro: 'CNPJ', registroEx: 'Se tiver',
    t: { pessoa: 'lead', pessoas: 'leads', novo: 'Novo lead', novos: 'novos', o: 'o',
         aval: 'reunião', avals: 'reuniões', trat: 'serviço', trats: 'serviços', fechado: 'fechado', fechados: 'fechados' },
    etapas: { novo: ['Novo lead', 'Novos'], contato: ['Em conversa', 'Conversa'], agendado: ['Reunião marcada', 'Reunião'],
              compareceu: ['Proposta enviada', 'Proposta'], fechou: ['Fechou contrato', 'Fechou'], perdido: ['Não fechou', 'Não fechou'] },
    procedimentos: ['Gestão de redes sociais', 'Tráfego pago (Meta Ads)', 'Tráfego pago (Google Ads)', 'Social media + tráfego',
      'Criação de site', 'Landing page', 'Identidade visual / branding', 'Produção de vídeo', 'SEO', 'E-mail marketing',
      'Automação de WhatsApp / CRM', 'Consultoria / mentoria', 'Pacote completo'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outra agência', 'Vai fazer internamente', 'Sem verba no momento', 'Outro'],
    origens: ['Indicação', 'Instagram', 'WhatsApp', 'Site / formulário', 'Anúncio', 'Google', 'LinkedIn', 'Prospecção ativa', 'Evento / networking', 'Outro'],
    msg: 'Olá, {nome}! Tudo bem? Aqui é da {clinica} 🚀 Vi seu contato e já vou te ajudar.',
    confirma: 'Olá, {nome}! Passando para confirmar nossa reunião {quando}. Podemos confirmar? 😊',
    exProc: 'Ex.: social media + tráfego pago', exObs: 'Ex.: segmento da empresa, verba de mídia, quem decide, prazo para começar…',
    exNota: 'Anotar (ex.: enviei a proposta comercial)', pitch: 'Do “oi, quanto custa pra cuidar do meu Instagram?” até o contrato assinado.',
  },
};

export const PERFIL_PADRAO = 'odonto';

// Etapas do funil (a chave não muda; os nomes vêm do perfil)
export const ETAPAS = [
  { id: 'novo' }, { id: 'contato' }, { id: 'agendado' }, { id: 'compareceu' }, { id: 'fechou' }, { id: 'perdido' },
];
export const ETAPAS_ABERTAS = ['novo', 'contato', 'agendado', 'compareceu'];

// Termos do perfil em uso. T.pessoa = "paciente" ou "cliente", T.Pessoa = "Paciente"...
export const T = {};
export let PERFIL = PERFIS[PERFIL_PADRAO];

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function aplicarPerfil(id) {
  PERFIL = PERFIS[id] || PERFIS[PERFIL_PADRAO];
  const p = PERFIL;
  for (const [k, v] of Object.entries(p.t)) { T[k] = v; T[cap(k)] = cap(v); }
  ETAPAS.forEach(e => { [e.nome, e.curto] = p.etapas[e.id]; });
  CONFIG.SLOGAN = p.slogan;
  CONFIG.WHATSAPP_MSG = p.msg;
  CONFIG.WHATSAPP_CONFIRMA = p.confirma;
  CONFIG.PROCEDIMENTOS = p.procedimentos;
  CONFIG.MOTIVOS_PERDA = p.motivos;
  CONFIG.ORIGENS = p.origens || ORIGENS_PADRAO;
  document.documentElement.dataset.perfil = p.id;
  return p;
}

aplicarPerfil(PERFIL_PADRAO);
