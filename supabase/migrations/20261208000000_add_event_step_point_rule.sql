-- 歩数のポイントの決め方を、イベントごとに変えられるようにする。
--
-- 「step_unit 歩ごとに step_point ポイント」で計算する。
-- これまでは全イベント共通で「1000 歩ごとに 1 ポイント」だったので、それを初期値にする。
--
-- 既存の Supabase プロジェクトには、SQL Editor でこのファイルの全文を一度だけ実行する。

begin;

alter table public.events
  add column step_unit integer not null default 1000,
  add column step_point integer not null default 1,
  add constraint events_step_unit_check check (step_unit > 0),
  add constraint events_step_point_check check (step_point >= 0);

commit;
