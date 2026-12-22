-- Списки «Хотим посмотреть» и «Хотим почитать»: общие для пары, видны и правятся обоими.
-- Безопасно выполнять повторно. Порядок: после 048_admin_users.sql.

create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  added_by uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('watch', 'read')),
  format text check (format is null or format in ('movie', 'series', 'cartoon', 'book', 'comic')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  note text check (note is null or char_length(note) <= 240),
  link text check (link is null or link ~* '^https?://'),
  media_path text,
  status text not null default 'want' check (status in ('want', 'doing', 'done')),
  -- Оценки от 1 до 5: {"<id человека>": 4}. Каждый меняет только свою (см. триггер ниже).
  ratings jsonb not null default '{}'::jsonb check (jsonb_typeof(ratings) = 'object'),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists watchlist_items_couple_kind_idx on public.watchlist_items(couple_id, kind, created_at desc);

alter table public.watchlist_items enable row level security;
drop policy if exists "Couple members read watchlist" on public.watchlist_items;
create policy "Couple members read watchlist" on public.watchlist_items for select to authenticated
  using (public.is_couple_member(couple_id));
drop policy if exists "Couple members add to watchlist" on public.watchlist_items;
create policy "Couple members add to watchlist" on public.watchlist_items for insert to authenticated
  with check (added_by = auth.uid() and public.is_couple_member(couple_id));
drop policy if exists "Couple members update watchlist" on public.watchlist_items;
create policy "Couple members update watchlist" on public.watchlist_items for update to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
drop policy if exists "Couple members delete from watchlist" on public.watchlist_items;
create policy "Couple members delete from watchlist" on public.watchlist_items for delete to authenticated
  using (public.is_couple_member(couple_id));
grant select, insert, update, delete on public.watchlist_items to authenticated;

-- Список общий, поэтому править название и статус могут оба. Но чужую оценку менять нельзя,
-- и пару, автора и вид записи тоже.
create or replace function public.guard_watchlist_item_update()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.id is distinct from old.id
    or new.couple_id is distinct from old.couple_id
    or new.added_by is distinct from old.added_by
    or new.kind is distinct from old.kind
    or new.created_at is distinct from old.created_at then
    raise exception 'These fields of a list item cannot be changed';
  end if;
  if (new.ratings - auth.uid()::text) is distinct from (old.ratings - auth.uid()::text) then
    raise exception 'You can only change your own rating';
  end if;
  return new;
end;
$$;
drop trigger if exists watchlist_item_update_guard on public.watchlist_items;
create trigger watchlist_item_update_guard before update on public.watchlist_items
  for each row execute function public.guard_watchlist_item_update();

-- Партнёр видит изменения сразу, без перезагрузки страницы
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'watchlist_items') then
    alter publication supabase_realtime add table public.watchlist_items;
  end if;
end $$;
