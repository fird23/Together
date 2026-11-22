-- Настройки уведомлений: пауза, тихие часы, время утренних напоминаний, переключатель ответов поддержки.
-- Всё по умолчанию выключено или как было раньше, поэтому поведение не меняется, пока человек сам не включит.
-- Безопасно выполнять повторно. Порядок: после 013_features_and_push.sql.

alter table public.notification_prefs add column if not exists support_replies boolean not null default true;
alter table public.notification_prefs add column if not exists morning_hour smallint not null default 9 check (morning_hour between 0 and 23);
alter table public.notification_prefs add column if not exists quiet_enabled boolean not null default false;
alter table public.notification_prefs add column if not exists quiet_from smallint not null default 23 check (quiet_from between 0 and 23);
alter table public.notification_prefs add column if not exists quiet_to smallint not null default 8 check (quiet_to between 0 and 23);
alter table public.notification_prefs add column if not exists paused_until timestamptz;
