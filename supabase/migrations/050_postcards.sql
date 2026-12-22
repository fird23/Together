-- Открытки: человек рисует открытку в редакторе (текст, фон, узоры, наклейки) и дарит её партнёру или оставляет себе.
-- Хранится только описание открытки (JSON), картинка рисуется на устройстве, поэтому места в хранилище не занимает.
-- Безопасно выполнять повторно. Порядок: после 049_watchlist.sql.

create table if not exists public.postcards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  -- Кому подарена. Пусто: открытка осталась у автора («для себя»).
  to_id uuid references auth.users(id) on delete cascade,
  design jsonb not null check (jsonb_typeof(design) = 'object' and char_length(design::text) <= 12000),
  created_at timestamptz not null default now(),
  -- Когда получатель открыл подарок
  opened_at timestamptz
);
create index if not exists postcards_couple_idx on public.postcards(couple_id, created_at desc);

alter table public.postcards enable row level security;

-- Видят только автор и получатель: чужую открытку второй человек из пары не увидит, пока её не подарили ему.
drop policy if exists "Author and recipient read postcards" on public.postcards;
create policy "Author and recipient read postcards" on public.postcards for select to authenticated
  using (public.is_couple_member(couple_id) and (author_id = auth.uid() or to_id = auth.uid()));

drop policy if exists "Members send postcards" on public.postcards;
create policy "Members send postcards" on public.postcards for insert to authenticated
  with check (
    author_id = auth.uid() and public.is_couple_member(couple_id) and opened_at is null
    and (to_id is null or (to_id <> auth.uid() and exists (
      select 1 from public.couple_members m where m.couple_id = postcards.couple_id and m.user_id = postcards.to_id)))
  );

drop policy if exists "Recipient opens postcards" on public.postcards;
create policy "Recipient opens postcards" on public.postcards for update to authenticated
  using (to_id = auth.uid()) with check (to_id = auth.uid());

drop policy if exists "Author deletes postcards" on public.postcards;
create policy "Author deletes postcards" on public.postcards for delete to authenticated
  using (author_id = auth.uid());

grant select, insert, update, delete on public.postcards to authenticated;

-- Получатель может только отметить, что открыл открытку. Содержимое после отправки не меняется.
create or replace function public.guard_postcard_update()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.id is distinct from old.id or new.couple_id is distinct from old.couple_id
    or new.author_id is distinct from old.author_id or new.to_id is distinct from old.to_id
    or new.design is distinct from old.design or new.created_at is distinct from old.created_at then
    raise exception 'A sent postcard cannot be changed';
  end if;
  if old.opened_at is not null and new.opened_at is distinct from old.opened_at then
    raise exception 'The postcard is already opened';
  end if;
  return new;
end;
$$;
drop trigger if exists postcard_update_guard on public.postcards;
create trigger postcard_update_guard before update on public.postcards
  for each row execute function public.guard_postcard_update();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'postcards') then
    alter publication supabase_realtime add table public.postcards;
  end if;
end $$;
