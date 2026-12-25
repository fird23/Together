-- Холст: новые виды объектов (фигуры, таблица, секция). Раньше были только стикер, текст, прямоугольник, овал, рисунок и стрелка.
-- Безопасно выполнять повторно. Порядок: после 054_couple_currency.sql.

alter table public.board_items drop constraint if exists board_items_kind_check;
alter table public.board_items add constraint board_items_kind_check
  check (kind in ('sticky', 'text', 'rect', 'ellipse', 'pen', 'arrow', 'shape', 'table', 'frame'));
