// =====================================================================
//  Isso! CRM — configurações (é aqui que você personaliza)
// =====================================================================

export const CONFIG = {
  APP_NAME: 'Isso! CRM',

  // Conexão com o Supabase (Project Settings > API).
  // Vazio = MODO DEMONSTRAÇÃO, com dados de exemplo salvos só no navegador.
  // A "anon key" é pública por natureza: quem protege os dados é o banco (RLS).
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Mensagens prontas do botão de WhatsApp
  WHATSAPP_MSG: 'Olá, {nome}! Tudo bem? Aqui é da {clinica} 😊',
  WHATSAPP_CONFIRMA: 'Olá, {nome}! Passando para confirmar sua avaliação {quando} aqui na {clinica}. Podemos confirmar? 😊',

  // De onde o cliente chegou (a maioria chega pelo WhatsApp do site ou do Instagram)
  ORIGENS: [
    'WhatsApp pelo Instagram',
    'WhatsApp pelo site',
    'Direct do Instagram',
    'Anúncio',
    'Google',
    'Indicação',
    'Outro',
  ],

  PROCEDIMENTOS: [
    'Lente de contato dental', 'Clareamento', 'Implante', 'Alinhadores', 'Avaliação odontológica',
    'Harmonização facial', 'Botox', 'Preenchimento labial', 'Bioestimulador', 'Limpeza de pele',
    'Depilação a laser',
  ],

  MOTIVOS_PERDA: ['Preço', 'Não respondeu', 'Fechou com outra clínica', 'Sem interesse no momento', 'Outro'],
};

// Etapas do funil (a chave não muda; o rótulo pode ser renomeado à vontade)
export const ETAPAS = [
  { id: 'novo',       nome: 'Novo contato',  curto: 'Novo' },
  { id: 'contato',    nome: 'Em conversa',   curto: 'Conversa' },
  { id: 'agendado',   nome: 'Avaliação marcada', curto: 'Marcada' },
  { id: 'compareceu', nome: 'Compareceu',    curto: 'Veio' },
  { id: 'fechou',     nome: 'Fechou',        curto: 'Fechou' },
  { id: 'perdido',    nome: 'Perdido',       curto: 'Perdido' },
];

export const ETAPAS_ABERTAS = ['novo', 'contato', 'agendado', 'compareceu'];
