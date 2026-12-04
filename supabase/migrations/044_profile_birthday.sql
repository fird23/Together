-- День рождения в профиле. Год 1904 означает «год не указан» (он високосный, поэтому 29 февраля тоже хранится).
alter table public.profiles add column if not exists birthday date;
alter table public.profiles drop constraint if exists profiles_birthday_range;
alter table public.profiles add constraint profiles_birthday_range
  check (birthday is null or (birthday >= date '1900-01-01' and birthday <= date '2100-12-31'));
