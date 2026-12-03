-- Cria o perfil do consultor no primeiro login.
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email, nome)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

revoke all on function public.criar_perfil() from anon, authenticated, public;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();
