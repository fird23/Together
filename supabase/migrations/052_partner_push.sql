-- Уведомления о том, что партнёр что-то сделал в общих разделах:
-- «Разговоры» (новая тема и ответ), дела (добавил и выполнил), благодарности, вишлист и списки «смотреть/читать»,
-- фото в альбоме, новые события календаря, открытки.
-- Раньше такие уведомления приходили только про настроение, привычки, копилку и ответы поддержки.
-- Безопасно выполнять повторно. Порядок: после 051_boards.sql и после setup_notifications.sql (он создаёт push_on_change).
-- После миграции нужно заново выложить функцию push-notify (supabase functions deploy push-notify).

-- 1) Настройки получателя: каждое уведомление можно выключить отдельно (по умолчанию все включены)
alter table public.notification_prefs add column if not exists partner_talk boolean not null default true;
alter table public.notification_prefs add column if not exists partner_todos boolean not null default true;
alter table public.notification_prefs add column if not exists partner_gratitude boolean not null default true;
alter table public.notification_prefs add column if not exists partner_wishes boolean not null default true;
alter table public.notification_prefs add column if not exists partner_album boolean not null default true;
alter table public.notification_prefs add column if not exists partner_calendar boolean not null default true;
alter table public.notification_prefs add column if not exists partner_cards boolean not null default true;

-- 2) События уходят функции push-notify (если уведомления уже настроены; таблицы, которых нет, пропускаются)
do $$
declare
  spec record;
begin
  if to_regprocedure('public.push_on_change()') is null then
    raise notice 'push_on_change() не найдена: сначала выполните supabase/setup_notifications.sql';
    return;
  end if;
  for spec in
    select * from (values
      ('talk_threads',    'push_talk_thread',    'after insert'),
      ('talk_replies',    'push_talk_reply',     'after insert'),
      ('todos',           'push_todo_added',     'after insert'),
      ('todos',           'push_todo_done',      'after update of done_at'),
      ('gratitude_notes', 'push_gratitude',      'after insert'),
      ('wishlist_items',  'push_wish',           'after insert'),
      ('watchlist_items', 'push_watchlist',      'after insert'),
      ('album_photos',    'push_album_photo',    'after insert'),
      ('calendar_events', 'push_calendar_event', 'after insert'),
      ('postcards',       'push_postcard',       'after insert')
    ) as t(tbl, trg, timing)
  loop
    if to_regclass('public.' || spec.tbl) is not null then
      execute format('drop trigger if exists %I on public.%I', spec.trg, spec.tbl);
      execute format('create trigger %I %s on public.%I for each row execute function public.push_on_change()', spec.trg, spec.timing, spec.tbl);
    end if;
  end loop;
end $$;
