-- チーム単位の参加とは別に、ユーザーを個別にイベントへ参加させられるようにする。
--
-- event_participants に行があるユーザーは、所属チームがそのイベントの対象でなくても
-- （チームに所属していなくても）、そのイベントに参加できる。
-- 入力できる期間は、これまでどおり event_user_periods で決める。
--
-- 既存の Supabase プロジェクトには、SQL Editor でこのファイルの全文を一度だけ実行する。

begin;

create table public.event_participants (
  event_id bigint not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  constraint event_participants_pkey primary key (event_id, user_id),
  -- イベントやユーザーを削除したら、個別参加の登録も一緒に消す
  constraint event_participants_event_id_fkey
    foreign key (event_id) references public.events (id) on delete cascade,
  constraint event_participants_user_id_fkey
    foreign key (user_id) references next_auth.users (id) on delete cascade
);

alter table public.event_participants enable row level security;

-- 参加者は自分が参加しているイベントを読む必要がある。登録できるのは管理者だけ
create policy "Enable read access for authenticated users only" on public.event_participants
  for select to authenticated using (true);
create policy "Enable insert for admin only" on public.event_participants
  for insert to authenticated with check (next_auth.is_admin());
create policy "Enable delete for admin only" on public.event_participants
  for delete to authenticated using (next_auth.is_admin());

revoke all on public.event_participants from anon;
grant select, insert, update, delete on public.event_participants to authenticated;
grant all on public.event_participants to service_role;

-- チームに所属していないユーザーも個別参加で記録できるよう、記録のチームを空にできるようにする
alter table public.records alter column snapshot_team_id drop not null;

-- ランキングの集計の修正:
-- これまでの 2 つの関数は「各ユーザーの最新の日付の記録」を拾うとき、イベントで絞っていなかった。
-- 複数のイベントを同時に進行していて、同じ日に両方へ記録があると、
-- ほかのイベントの記録まで合計に入ってしまうため、p_event_id の記録だけに絞る。

-- チームランキング
create or replace function public.get_team_action_point_summary(p_event_id bigint)
returns table (team_id bigint, team_name text, total_action_point bigint, total_step bigint)
language plpgsql
as $$
begin
  return query
  select
    ur.snapshot_team_id,
    et.name_snapshot as team_name,
    sum(ur.today_action_point_summary + ur.last_action_point_cumulative) as total_action_point,
    sum(ur.today_step_summary + ur.last_step_cumulative) as total_step
  from
    records ur
  join (
    select
      lr.user_id,
      max(lr.date) as max_date
    from
      records lr
    where
      lr.event_id = p_event_id
    group by
      lr.user_id
  ) latest_records on ur.user_id = latest_records.user_id and ur.date = latest_records.max_date
  -- 対象チームのメンバーの記録だけを集計する（個別参加で対象チーム以外の人は、個人ランキングにだけ出る）
  join
    event_teams et on et.event_id = ur.event_id and et.team_id = ur.snapshot_team_id
  where
    ur.event_id = p_event_id
  group by
    ur.snapshot_team_id, et.name_snapshot;
end;
$$;

-- 個人ランキング: 個別参加のユーザーは、所属チームがイベントの対象チームでないことがある。
-- これまでは対象チームとの結合で集計から落ちていたので、落とさずに含める。
-- チーム名は、イベント公開時の名前 → 現在のチーム名 → 無し（個別参加でチームなし）の順で決める
create or replace function public.get_user_action_point_summary(p_event_id bigint)
returns table (user_id uuid, user_name text, team_name text, total_action_point bigint, total_step bigint)
language plpgsql
as $$
begin
  return query
  select
    ur.user_id as user_id,
    u.name as user_name,
    coalesce(et.name_snapshot, t.name) as team_name,
    sum(ur.today_action_point_summary + ur.last_action_point_cumulative) as total_action_point,
    sum(ur.today_step_summary + ur.last_step_cumulative) as total_step
  from
    records ur
  join (
    select
      lr.user_id,
      max(lr.date) as max_date
    from
      records lr
    where
      lr.event_id = p_event_id
    group by
      lr.user_id
  ) latest_records
  on ur.user_id = latest_records.user_id and ur.date = latest_records.max_date
  left join
    event_teams et on et.event_id = ur.event_id and et.team_id = ur.snapshot_team_id
  left join
    teams t on t.id = ur.snapshot_team_id
  join
    next_auth.users u on u.id = ur.user_id
  where
    ur.event_id = p_event_id
  group by
    ur.user_id, u.name, coalesce(et.name_snapshot, t.name);
end;
$$;

commit;
