-- Админка: список пользователей и профиль человека.
-- Доступны только данные аккаунта и служебные сведения. Личное содержимое пар
-- (настроения, привычки, дела, разговоры, фото, желания, копилка) здесь недоступно.
-- Каждое открытие профиля записывается в журнал admin_audit_log. Безопасно выполнять повторно.

create or replace function public.admin_users(p_search text default null, p_limit int default 40, p_offset int default 0)
returns jsonb language plpgsql volatile security definer set search_path = public, auth as $$
declare
  term text := nullif(trim(coalesce(p_search, '')), '');
  pattern text;
  total bigint;
  rows jsonb;
begin
  if not public.is_admin() then raise exception 'Нет доступа.'; end if;
  pattern := case when term is null then null else '%' || regexp_replace(term, '([\\%_])', '\\\1', 'g') || '%' end;

  select count(*) into total
  from public.profiles p join auth.users u on u.id = p.id
  where pattern is null or p.display_name ilike pattern or u.email ilike pattern;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into rows from (
    select p.id, p.display_name, u.email, p.created_at, p.last_seen_at, p.last_platform, p.last_build, p.delete_requested_at,
           m.couple_id,
           (select count(*) from public.couple_members x where x.couple_id = m.couple_id) as couple_members,
           (select count(*) from public.support_tickets s where s.user_id = p.id) as tickets
    from public.profiles p
    join auth.users u on u.id = p.id
    left join lateral (select cm.couple_id from public.couple_members cm where cm.user_id = p.id limit 1) m on true
    where pattern is null or p.display_name ilike pattern or u.email ilike pattern
    order by p.last_seen_at desc nulls last, p.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
  ) t;

  return jsonb_build_object('total', total, 'users', rows);
end;
$$;
revoke all on function public.admin_users(text, int, int) from public, anon;
grant execute on function public.admin_users(text, int, int) to authenticated;

create or replace function public.admin_user_detail(p_user uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, auth as $$
declare
  cid uuid;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Нет доступа.'; end if;
  select cm.couple_id into cid from public.couple_members cm where cm.user_id = p_user limit 1;
  insert into public.admin_audit_log (admin_id, action, target) values (auth.uid(), 'view_user', p_user::text);

  select jsonb_build_object(
    'profile', (select jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'email', u.email, 'created_at', p.created_at,
        'last_seen_at', p.last_seen_at, 'last_platform', p.last_platform, 'last_build', p.last_build,
        'delete_requested_at', p.delete_requested_at, 'email_confirmed_at', u.email_confirmed_at, 'last_sign_in_at', u.last_sign_in_at)
      from public.profiles p join auth.users u on u.id = p.id where p.id = p_user),
    'couple', case when cid is null then null else (
      select jsonb_build_object(
        'id', c.id, 'start_date', c.start_date, 'created_at', c.created_at, 'features', c.features,
        'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'display_name', pp.display_name, 'email', uu.email, 'last_seen_at', pp.last_seen_at) order by pp.created_at), '[]'::jsonb)
                    from public.couple_members m
                    join public.profiles pp on pp.id = m.user_id
                    join auth.users uu on uu.id = m.user_id
                    where m.couple_id = c.id))
      from public.couples c where c.id = cid) end,
    'devices', jsonb_build_object(
      'android', (select count(*) from public.device_tokens d where d.user_id = p_user),
      'web', (select count(*) from public.push_subscriptions s where s.user_id = p_user)),
    'tickets', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'status', s.status, 'created_at', s.created_at) order by s.created_at desc), '[]'::jsonb)
                from (select * from public.support_tickets where user_id = p_user order by created_at desc limit 10) s)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_user_detail(uuid) from public, anon;
grant execute on function public.admin_user_detail(uuid) to authenticated;
