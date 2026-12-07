-- =====================================================================
--  Isso! CRM — banco de dados (Supabase / PostgreSQL)
--  Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
--  Pode ser rodado de novo sem problema (atualiza o que faltar).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Clínicas (cada cliente da agência)
-- ---------------------------------------------------------------------
create table if not exists public.clinicas (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  whatsapp   text,
  ativa      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Quem tem acesso a qual clínica
--   papel 'dono'   = dona da clínica / gestora
--   papel 'equipe' = recepção, secretária, comercial
-- Um mesmo usuário (ex.: a agência) pode estar em várias clínicas.
-- ---------------------------------------------------------------------
create table if not exists public.membros (
  clinica_id uuid not null references public.clinicas(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  papel      text not null default 'equipe' check (papel in ('dono', 'equipe')),
  criado_em  timestamptz not null default now(),
  primary key (clinica_id, user_id)
);

-- ---------------------------------------------------------------------
-- Pacientes (contatos que chegam e viram tratamento)
-- ---------------------------------------------------------------------
create table if not exists public.pacientes (
  id              uuid primary key default gen_random_uuid(),
  clinica_id      uuid not null references public.clinicas(id) on delete cascade,
  nome            text not null,
  telefone        text,
  procedimento    text,
  origem          text not null default 'Outro',
  etapa           text not null default 'novo'
                  check (etapa in ('novo', 'contato', 'agendado', 'compareceu', 'fechou', 'perdido')),
  valor           numeric(12, 2),
  motivo_perda    text,
  proximo_retorno date,
  data_avaliacao  timestamptz,
  observacoes     text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  fechado_em      timestamptz
);

create index if not exists pacientes_clinica_etapa_idx   on public.pacientes (clinica_id, etapa);
create index if not exists pacientes_clinica_retorno_idx on public.pacientes (clinica_id, proximo_retorno);
create index if not exists pacientes_clinica_criado_idx  on public.pacientes (clinica_id, criado_em desc);

-- ---------------------------------------------------------------------
-- Histórico do lead (anotações e mudanças de etapa)
-- ---------------------------------------------------------------------
create table if not exists public.lead_historico (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.pacientes(id) on delete cascade,
  clinica_id uuid not null references public.clinicas(id) on delete cascade,
  tipo       text not null default 'nota' check (tipo in ('nota', 'etapa')),
  texto      text not null,
  autor      uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em  timestamptz not null default now()
);

create index if not exists historico_lead_idx on public.lead_historico (lead_id, criado_em desc);

-- ---------------------------------------------------------------------
-- Funções e gatilhos automáticos
-- ---------------------------------------------------------------------

-- O usuário logado faz parte desta clínica?
create or replace function public.sou_membro(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.membros where clinica_id = cid and user_id = auth.uid()
  );
$$;

-- Mantém atualizado_em e fechado_em corretos
create or replace function public.leads_antes_salvar()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' then
    if new.etapa = 'fechou' and new.fechado_em is null then
      new.fechado_em := now();
    end if;
  else
    if new.etapa = 'fechou' and old.etapa is distinct from 'fechou' then
      new.fechado_em := now();
    elsif new.etapa <> 'fechou' then
      new.fechado_em := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists leads_antes_salvar on public.pacientes;
create trigger leads_antes_salvar
  before insert or update on public.pacientes
  for each row execute function public.leads_antes_salvar();

-- Registra no histórico quando o lead é criado ou muda de etapa
create or replace function public.leads_registra_etapa()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lead_historico (lead_id, clinica_id, tipo, texto)
    values (new.id, new.clinica_id, 'etapa', 'criado>' || new.etapa);
  elsif new.etapa is distinct from old.etapa then
    insert into public.lead_historico (lead_id, clinica_id, tipo, texto)
    values (new.id, new.clinica_id, 'etapa', old.etapa || '>' || new.etapa);
  end if;
  return new;
end;
$$;

drop trigger if exists leads_registra_etapa on public.pacientes;
create trigger leads_registra_etapa
  after insert or update on public.pacientes
  for each row execute function public.leads_registra_etapa();

-- ---------------------------------------------------------------------
-- Segurança (RLS): cada clínica só enxerga os próprios dados
-- ---------------------------------------------------------------------
alter table public.clinicas       enable row level security;
alter table public.membros        enable row level security;
alter table public.pacientes          enable row level security;
alter table public.lead_historico enable row level security;

drop policy if exists "ver minhas clinicas" on public.clinicas;
create policy "ver minhas clinicas" on public.clinicas
  for select to authenticated using (public.sou_membro(id));

drop policy if exists "ver meus vinculos" on public.membros;
create policy "ver meus vinculos" on public.membros
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "leads: ver" on public.pacientes;
create policy "leads: ver" on public.pacientes
  for select to authenticated using (public.sou_membro(clinica_id));

drop policy if exists "leads: criar" on public.pacientes;
create policy "leads: criar" on public.pacientes
  for insert to authenticated with check (public.sou_membro(clinica_id));

drop policy if exists "leads: editar" on public.pacientes;
create policy "leads: editar" on public.pacientes
  for update to authenticated
  using (public.sou_membro(clinica_id))
  with check (public.sou_membro(clinica_id));

drop policy if exists "leads: excluir" on public.pacientes;
create policy "leads: excluir" on public.pacientes
  for delete to authenticated using (public.sou_membro(clinica_id));

drop policy if exists "historico: ver" on public.lead_historico;
create policy "historico: ver" on public.lead_historico
  for select to authenticated using (public.sou_membro(clinica_id));

drop policy if exists "historico: anotar" on public.lead_historico;
create policy "historico: anotar" on public.lead_historico
  for insert to authenticated
  with check (public.sou_membro(clinica_id) and tipo = 'nota');

grant usage on schema public to authenticated;
grant select on public.clinicas, public.membros to authenticated;
grant select, insert, update, delete on public.pacientes to authenticated;
grant select, insert on public.lead_historico to authenticated;

-- =====================================================================
--  CADASTRO PELO SITE (cadastro.html)
--  Quando um dentista se cadastra, o próprio banco cria a clínica dele,
--  em período de teste, e o liga como "dono". Seguro rodar de novo.
-- =====================================================================
alter table public.clinicas add column if not exists responsavel      text;
alter table public.clinicas add column if not exists cro              text;
alter table public.clinicas add column if not exists email            text;
alter table public.clinicas add column if not exists cidade           text;
alter table public.clinicas add column if not exists uf               text;
alter table public.clinicas add column if not exists dentistas        text;
alter table public.clinicas add column if not exists status           text not null default 'ativa';
alter table public.clinicas add column if not exists teste_ate        date;
alter table public.clinicas add column if not exists aceite_termos_em timestamptz;
alter table public.clinicas add column if not exists especialidade    text not null default 'odonto';

-- recria a lista de áreas permitidas (rode de novo ao criar um perfil novo)
alter table public.clinicas drop constraint if exists clinicas_especialidade_check;
alter table public.clinicas add constraint clinicas_especialidade_check
  check (especialidade in ('odonto', 'medicina', 'estetica', 'veterinaria'));

do $$ begin
  alter table public.clinicas add constraint clinicas_status_check check (status in ('teste', 'ativa', 'suspensa'));
exception when duplicate_object then null; end $$;

create or replace function public.cadastro_nova_clinica()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  m   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  cid uuid;
  dias_teste constant int := 14;   -- mude aqui (e em DIAS_TESTE no js/config.js)
begin
  if coalesce(m->>'cadastro', '') <> 'clinica' or coalesce(trim(m->>'clinica_nome'), '') = '' then
    return new;  -- usuário criado pela agência: não cria clínica
  end if;

  insert into public.clinicas (nome, whatsapp, responsavel, cro, email, cidade, uf, dentistas,
                               status, teste_ate, aceite_termos_em, especialidade)
  values (left(trim(m->>'clinica_nome'), 120), left(m->>'whatsapp', 30), left(m->>'responsavel', 120),
          left(m->>'cro', 30), new.email, left(m->>'cidade', 80), left(upper(m->>'uf'), 2), left(m->>'dentistas', 20),
          'teste', current_date + dias_teste, now(),
          case when m->>'especialidade' in ('odonto', 'medicina', 'estetica', 'veterinaria') then m->>'especialidade' else 'odonto' end)
  returning id into cid;

  insert into public.membros (clinica_id, user_id, papel) values (cid, new.id, 'dono');
  return new;
end;
$$;

drop trigger if exists cadastro_nova_clinica on auth.users;
create trigger cadastro_nova_clinica
  after insert on auth.users
  for each row execute function public.cadastro_nova_clinica();


-- =====================================================================
--  Isso! CRM — migração: EQUIPE (convites por link)
--  O dono da conta convida pessoas da equipe por e-mail; a pessoa abre o
--  link, cria a senha (ou entra) e passa a ver e preencher os mesmos dados.
--  Pode ser rodada de novo sem problema.
-- =====================================================================

create table if not exists public.convites (
  id          uuid primary key default gen_random_uuid(),
  clinica_id  uuid not null references public.clinicas(id) on delete cascade,
  email       text not null,
  papel       text not null default 'equipe' check (papel in ('dono', 'equipe')),
  token       uuid not null unique default gen_random_uuid(),
  criado_por  uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em   timestamptz not null default now(),
  aceito_em   timestamptz,
  aceito_por  uuid references auth.users(id) on delete set null
);
create index if not exists convites_clinica_idx on public.convites (clinica_id);

-- O usuário logado é dono desta clínica?
create or replace function public.sou_dono(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.membros where clinica_id = cid and user_id = auth.uid() and papel = 'dono'
  );
$$;

alter table public.convites enable row level security;

drop policy if exists "convites: ver" on public.convites;
create policy "convites: ver" on public.convites
  for select to authenticated using (public.sou_membro(clinica_id));

drop policy if exists "convites: criar" on public.convites;
create policy "convites: criar" on public.convites
  for insert to authenticated with check (public.sou_dono(clinica_id));

drop policy if exists "convites: cancelar" on public.convites;
create policy "convites: cancelar" on public.convites
  for delete to authenticated using (public.sou_dono(clinica_id) and aceito_em is null);

grant select, insert, delete on public.convites to authenticated;

-- Dados do convite para a tela de aceite (funciona sem login)
create or replace function public.ver_convite(t uuid)
returns table (clinica text, email text, especialidade text, valido boolean)
language sql stable security definer set search_path = public
as $$
  select c.nome, cv.email, c.especialidade, cv.aceito_em is null
  from public.convites cv join public.clinicas c on c.id = cv.clinica_id
  where cv.token = t;
$$;
grant execute on function public.ver_convite(uuid) to anon, authenticated;

-- Aceitar convite estando logado (o e-mail precisa ser o mesmo do convite)
create or replace function public.aceitar_convite(t uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  cv public.convites;
  meu_email text;
begin
  select * into cv from public.convites where token = t and aceito_em is null;
  if not found then raise exception 'Convite inválido ou já utilizado.'; end if;
  select email into meu_email from auth.users where id = auth.uid();
  if lower(coalesce(meu_email, '')) <> lower(cv.email) then
    raise exception 'Este convite foi enviado para outro e-mail (%).', cv.email;
  end if;
  insert into public.membros (clinica_id, user_id, papel) values (cv.clinica_id, auth.uid(), cv.papel)
  on conflict (clinica_id, user_id) do nothing;
  update public.convites set aceito_em = now(), aceito_por = auth.uid() where id = cv.id;
  return cv.clinica_id;
end;
$$;
grant execute on function public.aceitar_convite(uuid) to authenticated;

-- Lista da equipe com e-mail (só para quem é da clínica)
create or replace function public.equipe_da_clinica(cid uuid)
returns table (user_id uuid, email text, papel text, criado_em timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.sou_membro(cid) then return; end if;
  return query
    select m.user_id, u.email::text, m.papel, m.criado_em
    from public.membros m join auth.users u on u.id = m.user_id
    where m.clinica_id = cid
    order by m.papel, m.criado_em;
end;
$$;
grant execute on function public.equipe_da_clinica(uuid) to authenticated;

-- Remover alguém da equipe (só o dono; não remove a si mesmo)
create or replace function public.remover_membro(cid uuid, uid uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.sou_dono(cid) then raise exception 'Só o dono da conta pode remover pessoas.'; end if;
  if uid = auth.uid() then raise exception 'Você não pode remover a si mesmo.'; end if;
  delete from public.membros where clinica_id = cid and user_id = uid;
end;
$$;
grant execute on function public.remover_membro(uuid, uuid) to authenticated;

-- Cadastro: quem cria a conta por um convite entra direto na clínica
-- (se o e-mail for o mesmo do convite). Quem se cadastra sozinho ganha
-- uma clínica nova, em teste.
create or replace function public.cadastro_nova_clinica()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  m   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  cid uuid;
  cv  public.convites;
  dias_teste constant int := 14;   -- mude aqui (e em DIAS_TESTE no js/config.js)
begin
  if coalesce(m->>'convite', '') ~* '^[0-9a-f-]{36}$' then
    select * into cv from public.convites
      where token = (m->>'convite')::uuid and aceito_em is null and lower(email) = lower(new.email);
    if found then
      insert into public.membros (clinica_id, user_id, papel) values (cv.clinica_id, new.id, cv.papel)
      on conflict (clinica_id, user_id) do nothing;
      update public.convites set aceito_em = now(), aceito_por = new.id where id = cv.id;
    end if;
    return new;
  end if;

  if coalesce(m->>'cadastro', '') <> 'clinica' or coalesce(trim(m->>'clinica_nome'), '') = '' then
    return new;  -- usuário criado pela agência: não cria clínica
  end if;

  insert into public.clinicas (nome, whatsapp, responsavel, cro, email, cidade, uf, dentistas,
                               status, teste_ate, aceite_termos_em, especialidade)
  values (left(trim(m->>'clinica_nome'), 120), left(m->>'whatsapp', 30), left(m->>'responsavel', 120),
          left(m->>'cro', 30), new.email, left(m->>'cidade', 80), left(upper(m->>'uf'), 2), left(m->>'dentistas', 20),
          'teste', current_date + dias_teste, now(),
          case when m->>'especialidade' in ('odonto', 'medicina', 'estetica', 'veterinaria') then m->>'especialidade' else 'odonto' end)
  returning id into cid;

  insert into public.membros (clinica_id, user_id, papel) values (cid, new.id, 'dono');
  return new;
end;
$$;

-- Isso! CRM — migração: perfil AGÊNCIA DE MARKETING DIGITAL
alter table public.clinicas drop constraint if exists clinicas_especialidade_check;
alter table public.clinicas add constraint clinicas_especialidade_check
  check (especialidade in ('odonto', 'medicina', 'estetica', 'veterinaria', 'agencia'));

create or replace function public.cadastro_nova_clinica()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  m   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  cid uuid;
  cv  public.convites;
  dias_teste constant int := 14;   -- mude aqui (e em DIAS_TESTE no js/config.js)
begin
  if coalesce(m->>'convite', '') ~* '^[0-9a-f-]{36}$' then
    select * into cv from public.convites
      where token = (m->>'convite')::uuid and aceito_em is null and lower(email) = lower(new.email);
    if found then
      insert into public.membros (clinica_id, user_id, papel) values (cv.clinica_id, new.id, cv.papel)
      on conflict (clinica_id, user_id) do nothing;
      update public.convites set aceito_em = now(), aceito_por = new.id where id = cv.id;
    end if;
    return new;
  end if;

  if coalesce(m->>'cadastro', '') <> 'clinica' or coalesce(trim(m->>'clinica_nome'), '') = '' then
    return new;  -- usuário criado pela agência: não cria clínica
  end if;

  insert into public.clinicas (nome, whatsapp, responsavel, cro, email, cidade, uf, dentistas,
                               status, teste_ate, aceite_termos_em, especialidade)
  values (left(trim(m->>'clinica_nome'), 120), left(m->>'whatsapp', 30), left(m->>'responsavel', 120),
          left(m->>'cro', 30), new.email, left(m->>'cidade', 80), left(upper(m->>'uf'), 2), left(m->>'dentistas', 20),
          'teste', current_date + dias_teste, now(),
          case when m->>'especialidade' in ('odonto', 'medicina', 'estetica', 'veterinaria', 'agencia') then m->>'especialidade' else 'odonto' end)
  returning id into cid;

  insert into public.membros (clinica_id, user_id, papel) values (cid, new.id, 'dono');
  return new;
end;
$$;

-- =====================================================================
--  Isso! CRM — migração: FICHA COMPLETA + DATAS INFORMADAS
--  - extras: campos de cada nicho (site, CNPJ, CEP, Drive, pet, convênio…)
--  - a data de fechamento informada pela pessoa é respeitada
-- =====================================================================
alter table public.pacientes add column if not exists extras jsonb not null default '{}'::jsonb;

create or replace function public.leads_antes_salvar()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  if new.criado_em is null then new.criado_em := now(); end if;
  if new.etapa = 'fechou' then
    if new.fechado_em is null then new.fechado_em := now(); end if;
  else
    new.fechado_em := null;
  end if;
  return new;
end;
$$;
-- =====================================================================
--  Isso! CRM — migração: INVESTIMENTO EM ANÚNCIOS salvo no banco
--  Um valor por conta e por período (início e fim), visível para a equipe.
-- =====================================================================
create table if not exists public.investimentos (
  clinica_id    uuid not null references public.clinicas(id) on delete cascade,
  ini           date not null,
  fim           date not null,
  valor         numeric(12,2) not null check (valor >= 0),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (clinica_id, ini, fim)
);

alter table public.investimentos enable row level security;

drop policy if exists investimentos_ver on public.investimentos;
create policy investimentos_ver on public.investimentos for select using (public.sou_membro(clinica_id));
drop policy if exists investimentos_criar on public.investimentos;
create policy investimentos_criar on public.investimentos for insert with check (public.sou_membro(clinica_id));
drop policy if exists investimentos_editar on public.investimentos;
create policy investimentos_editar on public.investimentos for update using (public.sou_membro(clinica_id)) with check (public.sou_membro(clinica_id));
drop policy if exists investimentos_apagar on public.investimentos;
create policy investimentos_apagar on public.investimentos for delete using (public.sou_membro(clinica_id));

grant select, insert, update, delete on public.investimentos to authenticated;
