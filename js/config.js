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

// =====================================================================
//  FICHA DO LEAD — campos extras de cada nicho (ficam em pacientes.extras)
//  tipo: texto | email | url | insta | data | cpf | cnpj | cep | dinheiro | numero | opcoes | texto-longo
//  grupo: título da seção na ficha
// =====================================================================
const F = (k, rot, tipo = 'texto', extra = {}) => ({ k, rot, tipo, ...extra });
const ENDERECO = (g = 'Endereço') => [
  F('cep', 'CEP', 'cep', { grupo: g }),
  F('endereco', 'Endereço (rua e número)', 'texto', { grupo: g, span: 2 }),
  F('complemento', 'Complemento', 'texto', { grupo: g }),
  F('bairro', 'Bairro', 'texto', { grupo: g }),
  F('cidade', 'Cidade / UF', 'texto', { grupo: g }),
];
const PAGAMENTO = ['À vista (Pix/dinheiro)', 'Cartão de crédito parcelado', 'Cartão de débito', 'Boleto / carnê', 'Financiamento', 'Convênio', 'A definir'];
const PESSOA = (g) => [
  F('email', 'E-mail', 'email', { grupo: g }),
  F('nascimento', 'Data de nascimento', 'data', { grupo: g }),
  F('cpf', 'CPF', 'cpf', { grupo: g }),
  F('instagram', 'Instagram', 'insta', { grupo: g }),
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
    campos: [
      ...PESSOA('Dados do paciente'),
      F('indicado_por', 'Indicado por', 'texto', { grupo: 'Dados do paciente', ph: 'Nome de quem indicou' }),
      F('queixa', 'Queixa principal / o que quer melhorar', 'texto-longo', { grupo: 'Atendimento', span: 2, ph: 'Ex.: dente escurecido, quer sorriso mais branco para o casamento' }),
      F('dentista', 'Dentista responsável', 'texto', { grupo: 'Atendimento' }),
      F('ultima_consulta', 'Última ida ao dentista', 'opcoes', { grupo: 'Atendimento', opcoes: ['Menos de 6 meses', '6 meses a 1 ano', '1 a 2 anos', 'Mais de 2 anos', 'Não lembra'] }),
      F('pagamento', 'Forma de pagamento', 'opcoes', { grupo: 'Atendimento', opcoes: PAGAMENTO }),
      F('convenio', 'Convênio odontológico', 'texto', { grupo: 'Atendimento', ph: 'Particular ou nome do plano' }),
      ...ENDERECO(),
    ],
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
    campos: [
      ...PESSOA('Dados do paciente'),
      F('indicado_por', 'Indicado por', 'texto', { grupo: 'Dados do paciente', ph: 'Nome de quem indicou' }),
      F('queixa', 'Motivo da consulta / queixa', 'texto-longo', { grupo: 'Atendimento', span: 2, ph: 'Ex.: quer avaliar flacidez, dores frequentes, check-up anual' }),
      F('medico', 'Médico(a) responsável', 'texto', { grupo: 'Atendimento' }),
      F('tipo_atendimento', 'Tipo de atendimento', 'opcoes', { grupo: 'Atendimento', opcoes: ['Particular', 'Convênio', 'Reembolso', 'A definir'] }),
      F('convenio', 'Convênio / plano', 'texto', { grupo: 'Atendimento', ph: 'Nome do plano e número da carteirinha' }),
      F('pagamento', 'Forma de pagamento', 'opcoes', { grupo: 'Atendimento', opcoes: PAGAMENTO }),
      F('modalidade', 'Modalidade', 'opcoes', { grupo: 'Atendimento', opcoes: ['Presencial', 'Teleconsulta'] }),
      ...ENDERECO(),
    ],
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
    campos: [
      ...PESSOA('Dados do cliente'),
      F('indicado_por', 'Indicado por', 'texto', { grupo: 'Dados do cliente', ph: 'Nome de quem indicou' }),
      F('objetivo', 'Objetivo / o que quer tratar', 'texto-longo', { grupo: 'Atendimento', span: 2, ph: 'Ex.: manchas no rosto, gordura localizada no abdômen' }),
      F('area', 'Área a tratar', 'opcoes', { grupo: 'Atendimento', opcoes: ['Rosto', 'Corpo', 'Rosto e corpo', 'Cabelo / couro cabeludo', 'Sobrancelhas / olhar'] }),
      F('sessoes', 'Sessões do pacote', 'numero', { grupo: 'Atendimento', ph: 'Ex.: 10' }),
      F('profissional', 'Profissional responsável', 'texto', { grupo: 'Atendimento' }),
      F('pagamento', 'Forma de pagamento', 'opcoes', { grupo: 'Atendimento', opcoes: PAGAMENTO }),
      F('cuidados', 'Alergias, gestação ou cuidados', 'texto', { grupo: 'Atendimento', span: 2, ph: 'Ex.: alergia a ácidos, gestante, usa roacutan' }),
      F('melhor_horario', 'Melhor dia e horário', 'texto', { grupo: 'Atendimento', ph: 'Ex.: sábado de manhã' }),
      ...ENDERECO(),
    ],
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
    campos: [
      F('pet_nome', 'Nome do pet', 'texto', { grupo: 'Pet' }),
      F('especie', 'Espécie', 'opcoes', { grupo: 'Pet', opcoes: ['Cão', 'Gato', 'Ave', 'Roedor', 'Réptil', 'Outro'] }),
      F('raca', 'Raça', 'texto', { grupo: 'Pet', ph: 'Ex.: SRD, shih-tzu' }),
      F('sexo_pet', 'Sexo', 'opcoes', { grupo: 'Pet', opcoes: ['Macho', 'Fêmea'] }),
      F('pet_nascimento', 'Nascimento (ou idade aproximada)', 'texto', { grupo: 'Pet', ph: 'Ex.: 03/2021 ou 4 anos' }),
      F('peso', 'Peso (kg)', 'numero', { grupo: 'Pet' }),
      F('castrado', 'Castrado(a)?', 'opcoes', { grupo: 'Pet', opcoes: ['Sim', 'Não', 'Não sabe'] }),
      F('vacinas', 'Vacinas em dia?', 'opcoes', { grupo: 'Pet', opcoes: ['Sim', 'Não', 'Não sabe'] }),
      F('queixa', 'Queixa / motivo do contato', 'texto-longo', { grupo: 'Pet', span: 2, ph: 'Ex.: coceira há 2 semanas, quer castrar' }),
      F('outros_pets', 'Outros pets na casa', 'texto', { grupo: 'Pet', span: 2, ph: 'Ex.: 2 gatos (Mel e Tom)' }),
      F('email', 'E-mail do tutor', 'email', { grupo: 'Tutor' }),
      F('cpf', 'CPF do tutor', 'cpf', { grupo: 'Tutor' }),
      F('instagram', 'Instagram', 'insta', { grupo: 'Tutor' }),
      F('veterinario', 'Veterinário(a) responsável', 'texto', { grupo: 'Tutor' }),
      F('pagamento', 'Forma de pagamento', 'opcoes', { grupo: 'Tutor', opcoes: PAGAMENTO }),
      ...ENDERECO(),
    ],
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
    procedimentos: ['Gestão de redes sociais', 'Tráfego pago (Meta Ads)', 'Tráfego pago (Google Ads)', 'Tráfego pago (Meta Ads e Google Ads)', 'Social media + tráfego',
      'Criação de site', 'Landing page', 'Identidade visual / branding', 'Produção de vídeo', 'SEO', 'E-mail marketing',
      'Automação de WhatsApp / CRM', 'Consultoria / mentoria', 'Pacote completo'],
    motivos: ['Preço', 'Não respondeu', 'Vai pensar / sem urgência', 'Fechou com outra agência', 'Vai fazer internamente', 'Sem verba no momento', 'Outro'],
    origens: ['Indicação', 'Instagram', 'WhatsApp', 'Site / formulário', 'Anúncio', 'Google', 'LinkedIn', 'Prospecção ativa', 'Evento / networking', 'Outro'],
    campos: [
      F('empresa', 'Nome da empresa', 'texto', { grupo: 'Empresa', span: 2 }),
      F('cnpj', 'CNPJ', 'cnpj', { grupo: 'Empresa' }),
      F('segmento', 'Segmento / nicho', 'texto', { grupo: 'Empresa', ph: 'Ex.: imobiliária, clínica, restaurante' }),
      F('site', 'Site', 'url', { grupo: 'Empresa', ph: 'www.empresa.com.br' }),
      F('instagram', 'Instagram', 'insta', { grupo: 'Empresa', ph: '@empresa' }),
      F('outras_redes', 'Outras redes (Facebook, TikTok, LinkedIn…)', 'texto', { grupo: 'Empresa', span: 2 }),
      F('contato_cargo', 'Cargo de quem falou com você', 'texto', { grupo: 'Contato e decisão', ph: 'Ex.: sócio, gerente de marketing' }),
      F('decisor', 'Quem decide', 'texto', { grupo: 'Contato e decisão', ph: 'Nome e cargo' }),
      F('email', 'E-mail', 'email', { grupo: 'Contato e decisão' }),
      F('telefone2', 'Outro telefone', 'texto', { grupo: 'Contato e decisão' }),
      F('verba_midia', 'Verba mensal de anúncios', 'dinheiro', { grupo: 'Comercial' }),
      F('fee_mensal', 'Fee mensal proposto / fechado', 'dinheiro', { grupo: 'Comercial' }),
      F('setup', 'Valor de setup / projeto', 'dinheiro', { grupo: 'Comercial' }),
      F('tipo_contrato', 'Tipo de contrato', 'opcoes', { grupo: 'Comercial', opcoes: ['Mensal (recorrente)', 'Projeto pontual', 'Mensal + setup', 'Por desempenho'] }),
      F('inicio_contrato', 'Início do contrato', 'data', { grupo: 'Comercial' }),
      F('duracao', 'Duração / fidelidade', 'opcoes', { grupo: 'Comercial', opcoes: ['Sem fidelidade', '3 meses', '6 meses', '12 meses'] }),
      F('ja_anuncia', 'Já investe em marketing?', 'opcoes', { grupo: 'Comercial', opcoes: ['Não', 'Sim, faz sozinho', 'Sim, com outra agência', 'Sim, com freelancer'] }),
      F('objetivo', 'Objetivo / dor principal', 'texto-longo', { grupo: 'Comercial', span: 2, ph: 'Ex.: quer mais leads no WhatsApp, lançar um empreendimento, melhorar o Instagram' }),
      F('drive', 'Link do Drive do cliente', 'url', { grupo: 'Links e acessos', span: 2, ph: 'https://drive.google.com/…' }),
      F('link_proposta', 'Link da proposta', 'url', { grupo: 'Links e acessos', span: 2 }),
      F('link_contrato', 'Link do contrato', 'url', { grupo: 'Links e acessos', span: 2 }),
      ...ENDERECO('Endereço da empresa'),
    ],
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
