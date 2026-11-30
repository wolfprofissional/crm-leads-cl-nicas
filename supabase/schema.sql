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
