// =====================================================================
//  Configurações do sistema — é aqui que você personaliza.
// =====================================================================

export const CONFIG = {
  // Nome que aparece no topo e na aba do navegador (provisório)
  APP_NAME: 'Lumi Leads',

  // Conexão com o Supabase (Project Settings > API).
  // Deixe vazio para rodar em MODO DEMONSTRAÇÃO, com dados de exemplo.
  // A "anon key" é pública por natureza: a segurança fica no banco (RLS).
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Mensagem que já vem escrita ao clicar no botão de WhatsApp
  WHATSAPP_MSG: 'Olá, {nome}! Tudo bem? Aqui é da {clinica} 😊',

  ORIGENS: ['Instagram', 'Anúncio Meta', 'Google', 'Site', 'Indicação', 'WhatsApp', 'Outro'],

  PROCEDIMENTOS: [
    'Lente de contato dental', 'Clareamento', 'Implante', 'Alinhadores', 'Avaliação odontológica',
    'Harmonização facial', 'Botox', 'Preenchimento labial', 'Bioestimulador', 'Limpeza de pele',
    'Depilação a laser',
  ],

  MOTIVOS_PERDA: ['Preço', 'Não respondeu', 'Fechou com outra clínica', 'Sem interesse no momento', 'Outro'],
};

// Etapas do funil (a chave não muda; o rótulo pode ser renomeado à vontade)
export const ETAPAS = [
  { id: 'novo',       nome: 'Novo lead' },
  { id: 'contato',    nome: 'Em contato' },
  { id: 'agendado',   nome: 'Avaliação agendada' },
  { id: 'compareceu', nome: 'Compareceu' },
  { id: 'fechou',     nome: 'Fechou' },
  { id: 'perdido',    nome: 'Perdido' },
];

export const ETAPAS_ABERTAS = ['novo', 'contato', 'agendado', 'compareceu'];
