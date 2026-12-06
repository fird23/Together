-- Напоминания календаря: повторяющиеся события, выключатель в настройках и удаление проверки уведомлений.
-- Безопасно выполнять повторно. Порядок: после 045_calendar_event_reminders.sql.

-- 1. Сдвиг от начала события может быть и после начала (напоминание «в этот день» утром для события на весь день)
alter table public.calendar_events drop constraint if exists calendar_events_reminder_offset_minutes_check;
alter table public.calendar_events
  add constraint calendar_events_reminder_offset_minutes_check
  check (reminder_offset_minutes is null or reminder_offset_minutes between -1440 and 10080);

-- 2. Выключатель «Напоминания о событиях» в настройках уведомлений (по умолчанию включено)
alter table public.notification_prefs add column if not exists event_reminders boolean not null default true;

-- 3. Проверка уведомлений из приложения больше не нужна
drop function if exists public.send_test_push();
