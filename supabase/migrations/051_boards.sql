-- Общие холсты («как Miro»): доски со стикерами, текстом, фигурами, стрелками и рисунками.
-- Каждый объект на холсте это отдельная строка: поэтому два человека двигают разные объекты одновременно и не мешают друг другу.
-- Безопасно выполнять повторно. Порядок: после 050_postcards.sql.

create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists boards_couple_idx on public.boards(couple_id, updated_at desc);

create table if not exists public.board_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('sticky', 'text', 'rect', 'ellipse', 'pen', 'arrow')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and char_length(data::text) <= 30000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_items_board_idx on public.board_items(board_id, created_at);

alter table public.boards enable row level security;
alter table public.board_items enable row level security;

drop policy if exists "Couple members read boards" on public.boards;
create policy "Couple members read boards" on public.boards for select to authenticated using (public.is_couple_member(couple_id));
drop policy if exists "Couple members create boards" on public.boards;
create policy "Couple members create boards" on public.boards for insert to authenticated
  with check (created_by = auth.uid() and public.is_couple_member(couple_id));
drop policy if exists "Couple members update boards" on public.boards;
create policy "Couple members update boards" on public.boards for update to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
drop policy if exists "Couple members delete boards" on public.boards;
create policy "Couple members delete boards" on public.boards for delete to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "Couple members read board items" on public.board_items;
create policy "Couple members read board items" on public.board_items for select to authenticated using (public.is_couple_member(couple_id));
drop policy if exists "Couple members add board items" on public.board_items;
create policy "Couple members add board items" on public.board_items for insert to authenticated
  with check (
    created_by = auth.uid() and public.is_couple_member(couple_id)
    and exists (select 1 from public.boards b where b.id = board_items.board_id and b.couple_id = board_items.couple_id)
  );
drop policy if exists "Couple members update board items" on public.board_items;
create policy "Couple members update board items" on public.board_items for update to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
drop policy if exists "Couple members delete board items" on public.board_items;
create policy "Couple members delete board items" on public.board_items for delete to authenticated using (public.is_couple_member(couple_id));

grant select, insert, update, delete on public.boards to authenticated;
grant select, insert, update, delete on public.board_items to authenticated;

-- Объект нельзя «перенести» на чужую доску или в чужую пару
create or replace function public.guard_board_item()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id or new.board_id is distinct from old.board_id
      or new.couple_id is distinct from old.couple_id or new.created_by is distinct from old.created_by
      or new.kind is distinct from old.kind then
      raise exception 'These fields of a board item cannot be changed';
    end if;
    new.updated_at := now();
  else
    if (select count(*) from public.board_items where board_id = new.board_id) >= 2000 then
      raise exception 'The board is full';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists board_item_guard on public.board_items;
create trigger board_item_guard before insert or update on public.board_items
  for each row execute function public.guard_board_item();

-- В списке холстов они идут по времени последней правки (не чаще раза в полминуты, чтобы не писать на каждое движение)
create or replace function public.touch_board()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  update public.boards set updated_at = now()
  where id = coalesce(new.board_id, old.board_id) and updated_at < now() - interval '30 seconds';
  return coalesce(new, old);
end;
$$;
drop trigger if exists board_item_touch on public.board_items;
create trigger board_item_touch after insert or update or delete on public.board_items
  for each row execute function public.touch_board();

-- Чтобы партнёр видел удаления: без этого событие удаления не доходит до подписки с фильтром по доске
alter table public.board_items replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'boards') then
    alter publication supabase_realtime add table public.boards;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'board_items') then
    alter publication supabase_realtime add table public.board_items;
  end if;
end $$;
