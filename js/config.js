// =====================================================================
//  Isso! CRM — configurações (é aqui que você personaliza)
// =====================================================================

export const CONFIG = {
  APP_NAME: 'Isso! CRM',
  SLOGAN: 'O CRM do consultório odontológico',

  // Conexão com o Supabase (Project Settings > API).
  // Vazio = MODO DEMONSTRAÇÃO, com dados de exemplo salvos só no navegador.
  // A "anon key" é pública por natureza: quem protege os dados é o banco (RLS).
  SUPABASE_URL: 'https://okyiixvdizsfufcrzwkn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_2WbHDMivBA3TZhPSfexJ2Q_8eMTK61D',

  // Mensagens prontas do botão de WhatsApp
  WHATSAPP_MSG: 'Olá, {nome}! Tudo bem? Aqui é da {clinica} 😊 Vi sua mensagem e já vou te ajudar.',
  WHATSAPP_CONFIRMA: 'Olá, {nome}! Passando para confirmar sua consulta de avaliação {quando} aqui na {clinica}. Podemos confirmar? 😊',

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

  // Tratamentos que aparecem como sugestão (a pessoa pode digitar outro)
  PROCEDIMENTOS: [
    'Lentes de contato dental', 'Facetas em resina', 'Clareamento', 'Implante', 'Protocolo (prótese sobre implante)',
    'Prótese', 'Alinhadores invisíveis', 'Aparelho ortodôntico', 'Canal (endodontia)', 'Limpeza e profilaxia',
    'Restauração', 'Extração de siso', 'Harmonização orofacial', 'Avaliação geral',
  ],

  MOTIVOS_PERDA: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outro dentista', 'Medo ou insegurança', 'Queria convênio', 'Outro'],

  // Dias de teste grátis para clínicas que se cadastram sozinhas
  DIAS_TESTE: 14,

  // WhatsApp da agência, para a clínica falar com vocês (ex.: '5531999999999')
  WHATSAPP_AGENCIA: '',
};

// Etapas do funil (a chave não muda; o rótulo pode ser renomeado à vontade)
export const ETAPAS = [
  { id: 'novo',       nome: 'Novo paciente',          curto: 'Novos' },
  { id: 'contato',    nome: 'Em conversa',            curto: 'Conversa' },
  { id: 'agendado',   nome: 'Avaliação marcada',      curto: 'Marcada' },
  { id: 'compareceu', nome: 'Orçamento apresentado',  curto: 'Orçamento' },
  { id: 'fechou',     nome: 'Fechou tratamento',      curto: 'Fechou' },
  { id: 'perdido',    nome: 'Não fechou',             curto: 'Não fechou' },
];

export const ETAPAS_ABERTAS = ['novo', 'contato', 'agendado', 'compareceu'];
