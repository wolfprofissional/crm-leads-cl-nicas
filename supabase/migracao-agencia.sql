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
