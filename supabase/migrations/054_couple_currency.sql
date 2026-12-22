-- Валюта копилки: одна на пару (суммы общие, поэтому и валюта общая).
-- Суммы при смене валюты не пересчитываются: меняется только подпись.
-- Безопасно выполнять повторно. Порядок: после 053_notification_extras.sql.

alter table public.couples add column if not exists currency text not null default 'RUB';
alter table public.couples drop constraint if exists couples_currency_check;
alter table public.couples add constraint couples_currency_check
  check (currency in ('RUB', 'USD', 'EUR', 'GBP', 'UAH', 'KZT', 'BYN', 'GEL', 'AMD', 'TRY', 'PLN', 'CNY', 'ILS', 'AED'));

-- Смена валюты одним вызовом. Цены по ссылке проверяются только в рублях, поэтому при уходе с рублей
-- цели с автоматической ценой переводятся на ручную цену (чужие личные цели обычными правами не изменить, поэтому security definer).
create or replace function public.set_couple_currency(p_currency text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid;
begin
  select m.couple_id into cid from public.couple_members m where m.user_id = auth.uid() limit 1;
  if cid is null then
    raise exception 'You are not in a couple';
  end if;
  update public.couples set currency = p_currency, updated_at = now() where id = cid;
  if p_currency <> 'RUB' then
    update public.savings_goals set price_mode = 'manual' where couple_id = cid and price_mode = 'tracked';
  end if;
end;
$$;
revoke all on function public.set_couple_currency(text) from public, anon;
grant execute on function public.set_couple_currency(text) to authenticated;
