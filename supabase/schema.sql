-- =====================================================================
--  Lumi Leads — banco de dados (Supabase / PostgreSQL)
--  Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
--  Pode rodar uma única vez em um projeto novo.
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
-- Leads
-- ---------------------------------------------------------------------
create table if not exists public.leads (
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

create index if not exists leads_clinica_etapa_idx   on public.leads (clinica_id, etapa);
create index if not exists leads_clinica_retorno_idx on public.leads (clinica_id, proximo_retorno);
create index if not exists leads_clinica_criado_idx  on public.leads (clinica_id, criado_em desc);

-- ---------------------------------------------------------------------
-- Histórico do lead (anotações e mudanças de etapa)
-- ---------------------------------------------------------------------
create table if not exists public.lead_historico (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads(id) on delete cascade,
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

drop trigger if exists leads_antes_salvar on public.leads;
create trigger leads_antes_salvar
  before insert or update on public.leads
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

drop trigger if exists leads_registra_etapa on public.leads;
create trigger leads_registra_etapa
  after insert or update on public.leads
  for each row execute function public.leads_registra_etapa();

-- ---------------------------------------------------------------------
-- Segurança (RLS): cada clínica só enxerga os próprios dados
-- ---------------------------------------------------------------------
alter table public.clinicas       enable row level security;
alter table public.membros        enable row level security;
alter table public.leads          enable row level security;
alter table public.lead_historico enable row level security;

drop policy if exists "ver minhas clinicas" on public.clinicas;
create policy "ver minhas clinicas" on public.clinicas
  for select to authenticated using (public.sou_membro(id));

drop policy if exists "ver meus vinculos" on public.membros;
create policy "ver meus vinculos" on public.membros
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "leads: ver" on public.leads;
create policy "leads: ver" on public.leads
  for select to authenticated using (public.sou_membro(clinica_id));

drop policy if exists "leads: criar" on public.leads;
create policy "leads: criar" on public.leads
  for insert to authenticated with check (public.sou_membro(clinica_id));

drop policy if exists "leads: editar" on public.leads;
create policy "leads: editar" on public.leads
  for update to authenticated
  using (public.sou_membro(clinica_id))
  with check (public.sou_membro(clinica_id));

drop policy if exists "leads: excluir" on public.leads;
create policy "leads: excluir" on public.leads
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
grant select, insert, update, delete on public.leads to authenticated;
grant select, insert on public.lead_historico to authenticated;
