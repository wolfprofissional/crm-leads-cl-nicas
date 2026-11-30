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
