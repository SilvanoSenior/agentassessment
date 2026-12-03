-- Agente de Assessment: usuários por convite, atividade da ferramenta e observabilidade.
-- Acesso só por convite: perfil nasce inativo e é ativado quando a pessoa define a senha pelo link.

alter table public.perfis
  add column if not exists ativo boolean not null default false,
  add column if not exists convidado_por_email text,
  add column if not exists ativado_em timestamptz,
  add column if not exists desativado_em timestamptz,
  add column if not exists ultimo_acesso_em timestamptz;

-- Quem já existia antes desta migração continua com acesso.
update public.perfis set ativo = true, ativado_em = coalesce(ativado_em, criado_em) where ativado_em is null;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis p where p.id = auth.uid() and p.papel = 'admin' and p.ativo);
$$;

-- Convites: link de 72 horas para definir a senha. Guardamos só o hash do token.
create table public.convites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  nome text not null,
  papel text not null check (papel in ('consultor','admin')),
  motivo text not null default 'novo' check (motivo in ('novo','redefinir')),
  token_hash text not null unique,
  criado_por uuid references auth.users(id),
  criado_por_email text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  usado_em timestamptz,
  revogado_em timestamptz,
  usuario_id uuid references auth.users(id)
);
create index on public.convites (lower(email), criado_em desc);

-- Atividade da ferramenta (login, convites, download do coletor, importação...).
-- Só-acréscimo e encadeada por hash, como o log de cada assessment.
create table public.atividades (
  id bigint generated always as identity primary key,
  ocorrido_em timestamptz not null default clock_timestamp(),
  ator_email text,
  tipo text not null,
  assessment_id uuid references public.assessments(id) on delete restrict,
  dados jsonb not null default '{}'::jsonb,
  hash_anterior text not null,
  hash text not null
);
create index on public.atividades (ocorrido_em desc);
create index on public.atividades (tipo, ocorrido_em desc);

create or replace function public.atividades_antes_inserir() returns trigger
language plpgsql set search_path = public, extensions as $$
declare v_anterior text;
begin
  perform pg_advisory_xact_lock(hashtext('atividades'));
  select hash into v_anterior from public.atividades order by id desc limit 1;
  new.hash_anterior := coalesce(v_anterior, 'GENESIS');
  new.ocorrido_em := clock_timestamp();
  new.hash := encode(extensions.digest(
    new.hash_anterior || '|' || to_char(new.ocorrido_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' ||
    coalesce(new.ator_email, '') || '|' || new.tipo || '|' || coalesce(new.assessment_id::text, '') || '|' || new.dados::text,
    'sha256'), 'hex');
  return new;
end $$;

create trigger atividades_encadear before insert on public.atividades
  for each row execute function public.atividades_antes_inserir();
create trigger atividades_sem_update before update on public.atividades
  for each row execute function public.bloquear_alteracao();
create trigger atividades_sem_delete before delete on public.atividades
  for each row execute function public.bloquear_alteracao();
create trigger atividades_sem_truncate before truncate on public.atividades
  for each statement execute function public.bloquear_alteracao();

alter table public.convites enable row level security;
alter table public.atividades enable row level security;
create policy convites_admin on public.convites for select to authenticated using (public.eh_admin());
create policy atividades_admin on public.atividades for select to authenticated using (public.eh_admin());
revoke insert, update, delete, truncate on public.convites, public.atividades from anon, authenticated;
revoke all on function public.atividades_antes_inserir() from anon, authenticated, public;
