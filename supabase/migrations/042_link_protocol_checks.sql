-- Ссылки (желания, копилка) и картинки цели могут быть только http(s).
-- Приложение и так проверяет это в форме; здесь то же правило на уровне базы, чтобы его нельзя было обойти прямым запросом.

update public.wishlist_items set link = null where link is not null and link !~* '^https?://';
update public.savings_goals set link = null where link is not null and link !~* '^https?://';
update public.savings_goals set image_url = null where image_url is not null and image_url !~* '^https?://';

alter table public.wishlist_items drop constraint if exists wishlist_items_link_http;
alter table public.wishlist_items add constraint wishlist_items_link_http
  check (link is null or link ~* '^https?://');

alter table public.savings_goals drop constraint if exists savings_goals_link_http;
alter table public.savings_goals add constraint savings_goals_link_http
  check (link is null or link ~* '^https?://');

alter table public.savings_goals drop constraint if exists savings_goals_image_http;
alter table public.savings_goals add constraint savings_goals_image_http
  check (image_url is null or image_url ~* '^https?://');
