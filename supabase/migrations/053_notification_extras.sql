-- Ещё уведомления и настройка приватности:
--  партнёр создал новый холст;
--  получатель открыл вашу открытку (сообщаем автору);
--  «Скрывать текст в уведомлениях»: на экране блокировки только «Откройте приложение, чтобы прочитать».
-- Безопасно выполнять повторно. Порядок: после 052_partner_push.sql.
-- После миграции заново выложите функцию push-notify (supabase functions deploy push-notify).

alter table public.notification_prefs add column if not exists partner_boards boolean not null default true;
alter table public.notification_prefs add column if not exists hide_previews boolean not null default false;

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
      ('boards',    'push_board',            'after insert'),
      ('postcards', 'push_postcard_opened',  'after update of opened_at')
    ) as t(tbl, trg, timing)
  loop
    if to_regclass('public.' || spec.tbl) is not null then
      execute format('drop trigger if exists %I on public.%I', spec.trg, spec.tbl);
      execute format('create trigger %I %s on public.%I for each row execute function public.push_on_change()', spec.trg, spec.timing, spec.tbl);
    end if;
  end loop;
end $$;
