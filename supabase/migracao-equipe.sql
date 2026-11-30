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
