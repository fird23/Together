-- Копилка: цели (общие и личные), взносы и история цены.
-- Общая цель видна и доступна обоим. Личная принадлежит одному человеку; партнёр видит её только если владелец включил «показывать партнёру».
-- Безопасно выполнять повторно. Порядок: после 039.

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'shared' check (scope in ('shared', 'personal')),
  share_with_partner boolean not null default false,
  title text not null check (char_length(trim(title)) between 1 and 120),
  link text check (link is null or char_length(link) <= 2000),
  image_url text check (image_url is null or char_length(image_url) <= 2000),
  price numeric(12, 2) not null default 0 check (price >= 0),
  price_mode text not null default 'manual' check (price_mode in ('manual', 'tracked')),
  price_checked_at timestamptz,
  price_error text,
  pending_price numeric(12, 2) check (pending_price is null or pending_price >= 0),
  deadline date,
  plan_amount numeric(12, 2) check (plan_amount is null or plan_amount > 0),
  plan_period text check (plan_period is null or plan_period in ('week', 'month')),
  color text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists savings_goals_couple_idx on public.savings_goals(couple_id, created_at desc);

create table if not exists public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  note text check (note is null or char_length(note) <= 200),
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists savings_contributions_goal_idx on public.savings_contributions(goal_id, day desc, created_at desc);

create table if not exists public.savings_price_history (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  price numeric(12, 2) not null,
  source text not null default 'manual' check (source in ('manual', 'link')),
  seen_at timestamptz not null default now()
);
create index if not exists savings_price_history_goal_idx on public.savings_price_history(goal_id, seen_at desc);

alter table public.savings_goals enable row level security;
alter table public.savings_contributions enable row level security;
alter table public.savings_price_history enable row level security;

-- ---------- Цели ----------
drop policy if exists "Read visible goals" on public.savings_goals;
create policy "Read visible goals" on public.savings_goals for select to authenticated
  using (public.is_couple_member(couple_id) and (scope = 'shared' or owner_id = auth.uid() or share_with_partner));
drop policy if exists "Add own goals" on public.savings_goals;
create policy "Add own goals" on public.savings_goals for insert to authenticated
  with check (owner_id = auth.uid() and public.is_couple_member(couple_id));
drop policy if exists "Edit shared or own goals" on public.savings_goals;
create policy "Edit shared or own goals" on public.savings_goals for update to authenticated
  using (public.is_couple_member(couple_id) and (scope = 'shared' or owner_id = auth.uid()))
  with check (public.is_couple_member(couple_id) and (scope = 'shared' or owner_id = auth.uid()));
drop policy if exists "Delete shared or own goals" on public.savings_goals;
create policy "Delete shared or own goals" on public.savings_goals for delete to authenticated
  using (public.is_couple_member(couple_id) and (scope = 'shared' or owner_id = auth.uid()));

-- ---------- Взносы ----------
-- Подзапрос к savings_goals подчиняется политикам этой таблицы, поэтому чужую скрытую цель не увидеть.
drop policy if exists "Read contributions of visible goals" on public.savings_contributions;
create policy "Read contributions of visible goals" on public.savings_contributions for select to authenticated
  using (exists (select 1 from public.savings_goals g where g.id = goal_id));
drop policy if exists "Add own contributions" on public.savings_contributions;
create policy "Add own contributions" on public.savings_contributions for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.savings_goals g where g.id = goal_id and g.couple_id = savings_contributions.couple_id and (g.scope = 'shared' or g.owner_id = auth.uid()))
  );
drop policy if exists "Delete own contributions" on public.savings_contributions;
create policy "Delete own contributions" on public.savings_contributions for delete to authenticated
  using (user_id = auth.uid());

-- ---------- История цены ----------
drop policy if exists "Read price history of visible goals" on public.savings_price_history;
create policy "Read price history of visible goals" on public.savings_price_history for select to authenticated
  using (exists (select 1 from public.savings_goals g where g.id = goal_id));

grant select, insert, update, delete on public.savings_goals to authenticated;
grant select, insert, delete on public.savings_contributions to authenticated;
grant select on public.savings_price_history to authenticated;

-- Любое изменение цены (вручную или проверкой ссылки) записывается в историю
create or replace function public.savings_log_price()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.price is distinct from old.price then
    insert into public.savings_price_history (goal_id, price, source)
    values (new.id, new.price, case when new.price_mode = 'tracked' then 'link' else 'manual' end);
  end if;
  return new;
end;
$$;
drop trigger if exists savings_goals_log_price on public.savings_goals;
create trigger savings_goals_log_price after insert or update of price on public.savings_goals
  for each row execute function public.savings_log_price();

-- Обновление «на лету» (Realtime), как у остальных разделов
do $$
begin
  begin alter publication supabase_realtime add table public.savings_goals; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.savings_contributions; exception when duplicate_object then null; end;
end $$;
