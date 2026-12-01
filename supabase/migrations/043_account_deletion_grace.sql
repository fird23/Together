-- Удаление профиля с возможностью восстановить доступ в течение 100 дней.
-- Запрос на удаление только помечает профиль и «замораживает» вход в приложение; через 100 дней ежедневная задача удаляет аккаунт окончательно.

alter table public.profiles add column if not exists delete_requested_at timestamptz;

-- Пометить свой профиль на удаление (повторный вызов дату не меняет). Токены уведомлений удаляются сразу, чтобы пуши не приходили.
create or replace function public.request_account_deletion()
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  requested timestamptz;
begin
  if auth.uid() is null then raise exception 'Необходимо войти в аккаунт.'; end if;
  update public.profiles
     set delete_requested_at = coalesce(delete_requested_at, now())
   where id = auth.uid()
   returning delete_requested_at into requested;
  delete from public.push_subscriptions where user_id = auth.uid();
  return requested;
end;
$$;

-- Вернуть профиль: снимает пометку об удалении.
create or replace function public.restore_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Необходимо войти в аккаунт.'; end if;
  update public.profiles set delete_requested_at = null where id = auth.uid();
end;
$$;

-- Окончательное удаление аккаунтов, у которых прошло 100 дней. Запускается по расписанию (ниже), пользователям недоступна.
create or replace function public.purge_deleted_accounts()
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  r record;
  my_couple_id uuid;
  purged integer := 0;
begin
  for r in
    select p.id from public.profiles p
    where p.delete_requested_at is not null and p.delete_requested_at < now() - interval '100 days'
  loop
    select couple_id into my_couple_id from public.couple_members where user_id = r.id;
    delete from auth.users where id = r.id; -- каскадом удаляет профиль, привычки, настроение и остальное
    if my_couple_id is not null then
      delete from public.couples c
      where c.id = my_couple_id
        and not exists (select 1 from public.couple_members m where m.couple_id = c.id);
    end if;
    purged := purged + 1;
  end loop;
  return purged;
end;
$$;

revoke all on function public.request_account_deletion() from public, anon;
revoke all on function public.restore_account() from public, anon;
revoke all on function public.purge_deleted_accounts() from public, anon, authenticated;
grant execute on function public.request_account_deletion() to authenticated;
grant execute on function public.restore_account() to authenticated;

-- Ежедневный запуск в 03:00 (расширение pg_cron уже используется для уведомлений). Если расширения нет, расписание можно добавить вручную.
do $$
begin
  perform cron.schedule('purge-deleted-accounts', '0 3 * * *', $job$ select public.purge_deleted_accounts() $job$);
exception when others then
  raise notice 'Не удалось создать расписание (pg_cron недоступен): %. Добавьте его вручную, см. SETUP.md.', sqlerrm;
end;
$$;
