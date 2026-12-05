-- Напоминания, заданные непосредственно у блока календаря.
alter table public.calendar_events
  add column if not exists reminder_at timestamptz,
  add column if not exists reminder_sent_at timestamptz,
  add column if not exists reminder_offset_minutes integer check (reminder_offset_minutes is null or reminder_offset_minutes between 1 and 10080);

create index if not exists calendar_events_due_reminders_idx
  on public.calendar_events(reminder_at)
  where reminder_at is not null and reminder_sent_at is null;

-- Точные пользовательские напоминания требуют проверки каждую минуту.
do $outer$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'push-calendar-reminders') then
      perform cron.schedule('push-calendar-reminders', '* * * * *', $cron$ select public.notify_push('{"type":"calendar_reminders"}'::jsonb) $cron$);
    end if;
  end if;
exception when undefined_table or undefined_function then
  raise notice 'pg_cron не настроен: настройте расписание push-notify вручную на каждую минуту.';
end $outer$;
