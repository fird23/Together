-- Повтор события «каждый день». Безопасно выполнять повторно.
alter table public.calendar_events drop constraint if exists calendar_events_repeat_check;
alter table public.calendar_events
  add constraint calendar_events_repeat_check
  check (repeat in ('none','daily','weekly','monthly','yearly'));
