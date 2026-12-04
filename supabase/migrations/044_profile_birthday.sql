-- День рождения в профиле. Год 1904 означает «год не указан» (он високосный, поэтому 29 февраля тоже хранится).
-- Файл можно выполнять повторно: все команды безопасны.

alter table public.profiles add column if not exists birthday date;
alter table public.profiles drop constraint if exists profiles_birthday_range;
alter table public.profiles add constraint profiles_birthday_range
  check (birthday is null or (birthday >= date '1900-01-01' and birthday <= date '2100-12-31'));

-- В базе пользователю разрешено менять в профиле только перечисленные колонки (см. schema.sql),
-- поэтому без этой строки сохранение дня рождения отклоняется с ошибкой «permission denied».
grant update (birthday) on public.profiles to authenticated;

-- Чтобы Supabase сразу увидел новую колонку
notify pgrst, 'reload schema';
