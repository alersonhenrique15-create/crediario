-- ===========================================================================
--  ATUALIZACAO 3 - BASE DE CLIENTES DA LOJA (vinda do Mercado Phone)
--  Rode depois do banco.sql e do 02-politica.sql. Pode rodar de novo.
--
--  DEPOIS de rodar este arquivo, importe o CSV:
--  Table Editor > clientes_loja > Insert > Import data from CSV
-- ===========================================================================

create table if not exists public.clientes_loja (
  cpf           text primary key,
  nome          text not null,
  telefone      text,
  nascimento    text,
  endereco      text,
  cidade        text,
  estado        text,
  cep           text,
  profissao     text,
  id_erp        bigint,
  atualizado_em timestamptz not null default now()
);
create index if not exists clientes_loja_nome_idx on public.clientes_loja (nome);

alter table public.clientes_loja enable row level security;
drop policy if exists clientes_equipe on public.clientes_loja;
create policy clientes_equipe on public.clientes_loja for select to authenticated
  using (public.sou_equipe());

-- o link publico NUNCA enxerga esta tabela
revoke all on table public.clientes_loja from anon;
grant  select on table public.clientes_loja to authenticated;
grant  insert, update, delete on table public.clientes_loja to authenticated;

-- ---------------------------------------------------------------------------
-- a busca do balcao: dados do cliente + o que ele ja fez de crediario aqui
-- (continua so para a equipe logada)
-- ---------------------------------------------------------------------------
create or replace function public.historico_cliente(p_cpf text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_cpf text; r jsonb; c public.clientes_loja;
begin
  if not public.sou_equipe() then
    raise exception 'Somente a equipe da loja pode consultar.' using errcode = 'P0001';
  end if;
  v_cpf := public.so_digitos(p_cpf);

  select jsonb_build_object(
    'fichas',    count(*),
    'aprovadas', count(*) filter (where status = 'aprovado'),
    'recusadas', count(*) filter (where status = 'recusado'),
    'abertas',   count(*) filter (where status in ('novo','analisando')),
    'ultima',    max(criado_em),
    'nome',      (select nome from public.fichas where cpf = v_cpf order by criado_em desc limit 1)
  ) into r from public.fichas where cpf = v_cpf;
  r := coalesce(r, jsonb_build_object('fichas', 0));

  select * into c from public.clientes_loja where cpf = v_cpf;
  if found then
    r := r || jsonb_build_object('cliente', jsonb_build_object(
      'nome', c.nome, 'telefone', c.telefone, 'nascimento', c.nascimento,
      'endereco', c.endereco, 'cidade', c.cidade, 'estado', c.estado,
      'profissao', c.profissao));
    if (r->>'nome') is null then r := r || jsonb_build_object('nome', c.nome); end if;
  end if;
  return r;
end $$;

revoke execute on function public.historico_cliente(text) from public, anon;
grant  execute on function public.historico_cliente(text) to authenticated;
