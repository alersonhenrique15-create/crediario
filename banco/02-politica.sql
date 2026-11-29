-- ===========================================================================
--  ATUALIZACAO 2 - POLITICA DE CREDITO
--  Cole no SQL Editor do Supabase e rode. Pode rodar de novo sem medo.
--  (Rode depois do banco.sql. Nao apaga nada do que ja existe.)
-- ===========================================================================

-- 1. onde guardar o resultado da analise ------------------------------------
alter table public.fichas add column if not exists moradia           text;
alter table public.fichas add column if not exists faixa             text;
alter table public.fichas add column if not exists decisao_sugerida  text;
alter table public.fichas add column if not exists limite_sugerido   numeric(12,2);
alter table public.fichas add column if not exists limite_aprovado   numeric(12,2);
alter table public.fichas add column if not exists entrada_exigida   numeric(12,2);
alter table public.fichas add column if not exists prazo_aprovado    int;
alter table public.fichas add column if not exists politica_versao   text;

-- parametros da politica que o dono ajusta no painel
alter table public.regras add column if not exists politica jsonb not null default '{}'::jsonb;

-- 2. a ficha agora entra com a conferencia e a analise -----------------------
create or replace function public.enviar_ficha(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_proto text; v_id uuid; v_fone text; v_cpf text; v_nome text;
  v_renda numeric; v_valor numeric; v_parc int; v_ja record; v_equipe boolean;
begin
  v_equipe := public.sou_equipe();
  v_nome  := btrim(coalesce(p->>'nome',''));
  v_cpf   := public.so_digitos(p->>'cpf');
  v_fone  := public.fone_wa(p->>'telefone');
  v_renda := coalesce((p->>'renda')::numeric, 0);
  v_valor := coalesce((p->>'valor')::numeric, 0);
  v_parc  := coalesce((p->>'parcelas')::int, 12);

  if length(v_nome) < 5 or position(' ' in v_nome) = 0 then
    raise exception 'Escreva seu nome completo.' using errcode = 'P0001';
  end if;
  if not public.cpf_valido(v_cpf) then
    raise exception 'CPF inválido. Confira os números.' using errcode = 'P0001';
  end if;
  if length(v_fone) < 12 then
    raise exception 'WhatsApp inválido. Use DDD + número.' using errcode = 'P0001';
  end if;
  if coalesce((p->>'autorizou_consulta')::boolean, false) is not true then
    raise exception 'É preciso autorizar a consulta do CPF.' using errcode = 'P0001';
  end if;
  if v_renda <= 0 or v_valor <= 0 then
    raise exception 'Informe a renda e o valor da compra.' using errcode = 'P0001';
  end if;
  if v_parc < 1 or v_parc > 36 then v_parc := 12; end if;

  -- clique duplo no link publico devolve a mesma ficha.
  -- a vendedora nao cai nessa regra: a ficha dela vem com a conferencia feita.
  if not v_equipe then
    select id, protocolo into v_ja from public.fichas
     where cpf = v_cpf and criado_em > now() - interval '15 minutes'
     order by criado_em desc limit 1;
    if found then
      return jsonb_build_object('protocolo', v_ja.protocolo, 'id', v_ja.id, 'repetida', true);
    end if;

    if (select count(*) from public.fichas
          where cpf = v_cpf and criado_em > now() - interval '24 hours') >= 5 then
      raise exception 'Você já mandou várias fichas hoje. Fale com a loja no WhatsApp.'
        using errcode = 'P0001';
    end if;
    if (select count(*) from public.fichas
          where criado_em > now() - interval '1 minute') >= 20 then
      raise exception 'Muitas fichas ao mesmo tempo. Tente de novo em 1 minuto.'
        using errcode = 'P0001';
    end if;
  end if;

  v_proto := 'TC-' || to_char(now() at time zone 'America/Sao_Paulo', 'MMDD')
             || '-' || lpad(((nextval('public.protocolo_seq') % 10000))::text, 4, '0');

  insert into public.fichas (
    protocolo, nome, cpf, nascimento, telefone, endereco, mae, moradia,
    vinculo, empresa, cargo, tempo_emprego, renda, outras_parcelas,
    produto, valor, entrada, parcelas, historico_loja,
    ref1_nome, ref1_fone, ref2_nome, ref2_fone,
    autorizou_consulta, origem, vendedor, ip_hash,
    conferencia, score, faixa, decisao_sugerida, limite_sugerido,
    entrada_exigida, parcela_calc, comprometimento, politica_versao, observacao, status, visto
  ) values (
    v_proto, v_nome, v_cpf, nullif(btrim(p->>'nascimento'),''), v_fone,
    nullif(btrim(p->>'endereco'),''), nullif(btrim(p->>'mae'),''), nullif(btrim(p->>'moradia'),''),
    nullif(btrim(p->>'vinculo'),''), nullif(btrim(p->>'empresa'),''),
    nullif(btrim(p->>'cargo'),''), nullif(btrim(p->>'tempo_emprego'),''),
    v_renda, coalesce((p->>'outras_parcelas')::numeric, 0),
    nullif(btrim(p->>'produto'),''), v_valor, coalesce((p->>'entrada')::numeric, 0),
    v_parc, nullif(btrim(p->>'historico_loja'),''),
    nullif(btrim(p->>'ref1_nome'),''), nullif(btrim(p->>'ref1_fone'),''),
    nullif(btrim(p->>'ref2_nome'),''), nullif(btrim(p->>'ref2_fone'),''),
    true,
    case when v_equipe and coalesce(p->>'origem','link') = 'vendedor' then 'vendedor' else 'link' end,
    case when v_equipe then nullif(btrim(p->>'vendedor'),'') else null end,
    md5(coalesce(p->>'agente','') || v_cpf),
    -- so a equipe grava conferencia e analise; o link publico nunca
    case when v_equipe then coalesce(p->'conferencia', '{}'::jsonb) else '{}'::jsonb end,
    case when v_equipe then (p->>'score')::int end,
    case when v_equipe then nullif(btrim(p->>'faixa'),'') end,
    case when v_equipe then nullif(btrim(p->>'decisao_sugerida'),'') end,
    case when v_equipe then (p->>'limite_sugerido')::numeric end,
    case when v_equipe then (p->>'entrada_exigida')::numeric end,
    case when v_equipe then (p->>'parcela_calc')::numeric end,
    case when v_equipe then (p->>'comprometimento')::numeric end,
    case when v_equipe then nullif(btrim(p->>'politica_versao'),'') end,
    case when v_equipe then nullif(btrim(p->>'observacao'),'') end,
    case when v_equipe then 'analisando' else 'novo' end,
    v_equipe
  ) returning id into v_id;

  return jsonb_build_object('protocolo', v_proto, 'id', v_id, 'repetida', false);
end $$;

grant execute on function public.enviar_ficha(jsonb) to anon, authenticated;

-- 3. "esse CPF ja comprou aqui?" --------------------------------------------
create or replace function public.historico_cliente(p_cpf text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_cpf text; r jsonb;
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
  return coalesce(r, jsonb_build_object('fichas', 0));
end $$;

revoke execute on function public.historico_cliente(text) from public, anon;
grant  execute on function public.historico_cliente(text) to authenticated;
