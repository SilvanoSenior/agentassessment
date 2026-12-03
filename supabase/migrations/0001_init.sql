-- Agente de Assessment: schema inicial
-- Regras: só o servidor (service role) grava; usuários autenticados só leem o que é deles.
-- A tabela eventos é só-acréscimo e encadeada por hash: alterar uma entrada quebra a cadeia.

create extension if not exists pgcrypto with schema extensions;

-- Perfis --------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nome text,
  papel text not null default 'consultor' check (papel in ('consultor','aprovador','admin')),
  criado_em timestamptz not null default now()
);

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel = 'admin');
$$;

-- Assessments ---------------------------------------------------------------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  codigo bigint generated always as identity unique,
  cliente_nome text not null,
  cliente_cnpj text,
  tenant text,
  status text not null default 'rascunho' check (status in
    ('rascunho','autorizado','coletando','concluido','entregue','aceito','cancelado')),
  catalogo_versao text not null,
  ambiente jsonb not null default '{}'::jsonb,
  responsavel_nome text,
  responsavel_email text,
  criado_por uuid not null references auth.users(id),
  criado_por_email text not null,
  criado_em timestamptz not null default now(),
  autorizado_em timestamptz,
  iniciado_em timestamptz,
  concluido_em timestamptz,
  entregue_em timestamptz,
  aceito_em timestamptz,
  aceito_por_nome text,
  veredito text check (veredito in ('apto','apto_ressalvas','nao_apto','nao_apto_decisoes','incompleto')),
  contagens jsonb not null default '{}'::jsonb,
  pacote_hash text,
  coletor_token_hash text,
  coletor_token_expira timestamptz,
  aceite_token_hash text
);
create index on public.assessments (criado_por, criado_em desc);

-- Etapas (duração por etapa) -----------------------------------------------------
create table public.etapas (
  id bigint generated always as identity primary key,
  assessment_id uuid not null references public.assessments(id) on delete restrict,
  etapa text not null,
  status text not null check (status in ('em_andamento','concluida','erro','interrompida')),
  iniciado_em timestamptz not null,
  concluido_em timestamptz,
  duracao_ms bigint,
  detalhe jsonb not null default '{}'::jsonb
);
create index on public.etapas (assessment_id, iniciado_em);

-- Resultados por verificação ----------------------------------------------------
create table public.resultados (
  assessment_id uuid not null references public.assessments(id) on delete restrict,
  verificacao_id text not null,
  contagem integer check (contagem >= 0),
  origem text not null check (origem in ('coletor','manual','simulacao')),
  detalhe jsonb not null default '{}'::jsonb,
  registrado_por_email text not null,
  registrado_em timestamptz not null default now(),
  primary key (assessment_id, verificacao_id)
);

-- Decisões do cliente -----------------------------------------------------------
create table public.decisoes (
  id bigint generated always as identity primary key,
  assessment_id uuid not null references public.assessments(id) on delete restrict,
  verificacao_id text not null,
  alternativa text not null,
  decidido_por_nome text not null,
  decidido_por_cargo text,
  decidido_em date not null,
  registrado_por_email text not null,
  registrado_em timestamptz not null default now(),
  unique (assessment_id, verificacao_id)
);

-- Eventos: log só-acréscimo, encadeado ------------------------------------------
create table public.eventos (
  id bigint generated always as identity primary key,
  assessment_id uuid not null references public.assessments(id) on delete restrict,
  seq integer not null,
  ocorrido_em timestamptz not null default clock_timestamp(),
  ator_tipo text not null check (ator_tipo in ('consultor','coletor','cliente','sistema','agente')),
  ator_email text,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  hash_anterior text not null,
  hash text not null,
  unique (assessment_id, seq)
);

create or replace function public.evento_hash(
  p_anterior text, p_assessment uuid, p_seq integer, p_quando timestamptz,
  p_ator_tipo text, p_ator_email text, p_tipo text, p_dados jsonb
) returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(
    p_anterior || '|' || p_assessment::text || '|' || p_seq::text || '|' ||
    to_char(p_quando at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' ||
    p_ator_tipo || '|' || coalesce(p_ator_email, '') || '|' || p_tipo || '|' || p_dados::text,
    'sha256'), 'hex');
$$;

create or replace function public.eventos_antes_inserir() returns trigger
language plpgsql set search_path = public as $$
declare
  v_ultimo record;
begin
  perform pg_advisory_xact_lock(hashtext(new.assessment_id::text));
  select seq, hash into v_ultimo from public.eventos
    where assessment_id = new.assessment_id order by seq desc limit 1;
  new.seq := coalesce(v_ultimo.seq, 0) + 1;
  new.hash_anterior := coalesce(v_ultimo.hash, 'GENESIS');
  new.ocorrido_em := clock_timestamp();
  new.hash := public.evento_hash(new.hash_anterior, new.assessment_id, new.seq, new.ocorrido_em,
                                 new.ator_tipo, new.ator_email, new.tipo, new.dados);
  return new;
end $$;

create trigger eventos_encadear before insert on public.eventos
  for each row execute function public.eventos_antes_inserir();

create or replace function public.bloquear_alteracao() returns trigger
language plpgsql set search_path = public as $$
begin
  raise exception 'Tabela % é só-acréscimo: alteração e exclusão não são permitidas.', tg_table_name;
end $$;

create trigger eventos_sem_update before update on public.eventos
  for each row execute function public.bloquear_alteracao();
create trigger eventos_sem_delete before delete on public.eventos
  for each row execute function public.bloquear_alteracao();
create trigger eventos_sem_truncate before truncate on public.eventos
  for each statement execute function public.bloquear_alteracao();

-- Verificação da cadeia: recalcula cada hash.
create or replace function public.verificar_cadeia(p_assessment uuid)
returns table (integra boolean, total integer, primeira_quebra integer)
language plpgsql stable security definer set search_path = public as $$
declare
  r record; v_anterior text := 'GENESIS'; v_total int := 0; v_quebra int := null;
begin
  if not (public.eh_admin() or exists (select 1 from public.assessments a
          where a.id = p_assessment and a.criado_por = auth.uid())
          or auth.role() = 'service_role') then
    raise exception 'Sem permissão para este assessment.';
  end if;
  for r in select * from public.eventos where assessment_id = p_assessment order by seq loop
    v_total := v_total + 1;
    if v_quebra is null and (r.hash_anterior <> v_anterior or r.seq <> v_total or
       r.hash <> public.evento_hash(r.hash_anterior, r.assessment_id, r.seq, r.ocorrido_em,
                                    r.ator_tipo, r.ator_email, r.tipo, r.dados)) then
      v_quebra := r.seq;
    end if;
    v_anterior := r.hash;
  end loop;
  return query select v_quebra is null, v_total, v_quebra;
end $$;

-- RLS: leitura do próprio assessment (ou admin); nenhuma escrita pelo cliente ------
alter table public.perfis enable row level security;
alter table public.assessments enable row level security;
alter table public.etapas enable row level security;
alter table public.resultados enable row level security;
alter table public.decisoes enable row level security;
alter table public.eventos enable row level security;

create policy perfis_le_proprio on public.perfis for select to authenticated
  using (id = (select auth.uid()) or public.eh_admin());

create policy assessments_le on public.assessments for select to authenticated
  using (criado_por = (select auth.uid()) or public.eh_admin());

create policy etapas_le on public.etapas for select to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id
                 and (a.criado_por = (select auth.uid()) or public.eh_admin())));
create policy resultados_le on public.resultados for select to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id
                 and (a.criado_por = (select auth.uid()) or public.eh_admin())));
create policy decisoes_le on public.decisoes for select to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id
                 and (a.criado_por = (select auth.uid()) or public.eh_admin())));
create policy eventos_le on public.eventos for select to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id
                 and (a.criado_por = (select auth.uid()) or public.eh_admin())));

revoke insert, update, delete, truncate on public.perfis, public.assessments, public.etapas,
  public.resultados, public.decisoes, public.eventos from anon, authenticated;
revoke all on function public.verificar_cadeia(uuid) from anon, public;
grant execute on function public.verificar_cadeia(uuid) to authenticated, service_role;
revoke all on function public.eh_admin() from anon, public;
grant execute on function public.eh_admin() to authenticated, service_role;
