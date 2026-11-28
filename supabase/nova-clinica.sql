-- =====================================================================
--  Cadastrar uma clínica nova e dar acesso a uma pessoa
--
--  1) Antes, crie o usuário em: Supabase > Authentication > Users >
--     Add user > Create new user (e-mail + senha, marque "Auto Confirm").
--  2) Troque os textos entre aspas abaixo e rode no SQL Editor.
-- =====================================================================

with nova as (
  insert into public.clinicas (nome, whatsapp)
  values ('Nome da Clínica', '31999999999')
  returning id
)
insert into public.membros (clinica_id, user_id, papel)
select nova.id, u.id, 'dono'
from nova, auth.users u
where u.email = 'email-da-cliente@exemplo.com';

-- ---------------------------------------------------------------------
--  Dar acesso a mais alguém (ex.: recepcionista) numa clínica existente
-- ---------------------------------------------------------------------
-- insert into public.membros (clinica_id, user_id, papel)
-- select c.id, u.id, 'equipe'
-- from public.clinicas c, auth.users u
-- where c.nome = 'Nome da Clínica'
--   and u.email = 'recepcao@exemplo.com';

-- ---------------------------------------------------------------------
--  Você (agência) ver TODAS as clínicas: rode trocando o seu e-mail
-- ---------------------------------------------------------------------
-- insert into public.membros (clinica_id, user_id, papel)
-- select c.id, u.id, 'dono'
-- from public.clinicas c, auth.users u
-- where u.email = 'seu-email@agencia.com'
-- on conflict do nothing;
