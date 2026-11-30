-- Isso! CRM — migração: perfis (odonto, medicina, estetica, veterinaria)
-- Rodar uma vez no SQL Editor de bancos criados antes desta versão.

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
