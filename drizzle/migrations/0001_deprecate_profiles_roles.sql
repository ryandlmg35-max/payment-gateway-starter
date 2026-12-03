drop trigger if exists on_auth_user_created on auth.users;
drop policy if exists "Own transactions select" on public.transactions;
create policy "Own transactions select" on public.transactions for select to authenticated using (auth.uid() = user_id);
comment on table public.profiles is 'DEPRECATED: app uses login only';
comment on table public.user_roles is 'DEPRECATED: app uses login only';