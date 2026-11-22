-- Исправление: дело с комментарием и несколькими подпунктами не сохранялось («Что-то пошло не так»).
-- Комментарий и подпункты хранятся внутри поля title в виде JSON, а лимит был 120 символов, как у обычного названия.
-- Новый лимит 4000 символов (хватает на комментарий и несколько десятков подпунктов).
-- Видимое название дела по-прежнему ограничено 120 символами в самой форме. Безопасно выполнять повторно.

do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.todos'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%char_length%title%'
  loop
    execute format('alter table public.todos drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.todos
  add constraint todos_title_check check (char_length(trim(title)) between 1 and 4000);
