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
