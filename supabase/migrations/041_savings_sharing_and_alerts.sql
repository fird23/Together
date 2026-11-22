-- Копилка, часть 2: переключатель «показывать личные цели партнёру», уведомления и ежедневная проверка цен.
-- Безопасно выполнять повторно. Порядок: после 040_savings.sql.
-- Уведомления и проверка цен включаются только если раньше выполнен supabase/setup_notifications.sql (иначе эти части пропускаются).

-- 1) Настройка приватности: видит ли партнёр мои личные цели. По умолчанию выключена. Работает так же, как показ отметок в вишлистах.
create table if not exists public.savings_sharing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  share boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.savings_sharing enable row level security;
drop policy if exists "Users read own savings sharing" on public.savings_sharing;
create policy "Users read own savings sharing" on public.savings_sharing for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users add own savings sharing" on public.savings_sharing;
create policy "Users add own savings sharing" on public.savings_sharing for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Users update own savings sharing" on public.savings_sharing;
create policy "Users update own savings sharing" on public.savings_sharing for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.savings_sharing to authenticated;

-- Включил ли человек показ личных целей (проверка только для его партнёра по паре).
create or replace function public.shares_savings(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select s.share from public.savings_sharing s where s.user_id = uid), false)
    and exists (
      select 1 from public.couple_members a
      join public.couple_members b on b.couple_id = a.couple_id
      where a.user_id = uid and b.user_id = auth.uid()
    );
$$;
revoke all on function public.shares_savings(uuid) from public;
grant execute on function public.shares_savings(uuid) to authenticated;

-- Личная цель видна партнёру, только если владелец включил показ. Взносы и история цены видны по тому же правилу (их политики опираются на цели).
drop policy if exists "Read visible goals" on public.savings_goals;
create policy "Read visible goals" on public.savings_goals for select to authenticated
  using (public.is_couple_member(couple_id) and (scope = 'shared' or owner_id = auth.uid() or public.shares_savings(owner_id)));

-- 2) Настройка уведомлений о копилке (взносы партнёра, цель достигнута, изменение цены)
alter table public.notification_prefs add column if not exists savings boolean not null default true;

-- 3) События копилки отправляются функции push-notify, если уведомления уже настроены
do $$
begin
  if to_regprocedure('public.push_on_change()') is not null then
    drop trigger if exists push_savings_contribution on public.savings_contributions;
    create trigger push_savings_contribution after insert on public.savings_contributions
      for each row execute function public.push_on_change();
    drop trigger if exists push_savings_price on public.savings_goals;
    create trigger push_savings_price after update of price, pending_price on public.savings_goals
      for each row execute function public.push_on_change();
  end if;
end $$;

-- 4) Ежедневная проверка цен по ссылкам: вызывает функцию price-check (она лежит рядом с push-notify)
create or replace function public.notify_price_check()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare cfg record;
begin
  select * into cfg from public.push_config where id;
  if not found then return; end if;
  perform net.http_post(
    url := regexp_replace(cfg.function_url, '[^/]+$', 'price-check'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', cfg.secret),
    body := '{"type":"cron"}'::jsonb);
exception when others then
  null;
end;
$$;
revoke all on function public.notify_price_check() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and to_regclass('public.push_config') is not null then
    perform cron.schedule('price-check-daily', '0 5 * * *', $job$ select public.notify_price_check() $job$);
  end if;
end $$;
