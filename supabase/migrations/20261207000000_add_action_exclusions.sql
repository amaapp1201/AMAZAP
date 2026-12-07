-- 「同時に選べないアクション」の組み合わせを設定できるようにする。
--
-- 1 行が 1 組で、どちらか一方をチェックしていると、もう一方はチェックできない。
-- 順番に意味はないので、同じ組を 2 通りに登録しないよう、id の小さいほうを action_id_a に入れる。
--
-- 既存の Supabase プロジェクトには、SQL Editor でこのファイルの全文を一度だけ実行する。

begin;

create table public.action_exclusions (
  action_id_a bigint not null,
  action_id_b bigint not null,
  created_at timestamptz not null default now(),
  constraint action_exclusions_pkey primary key (action_id_a, action_id_b),
  constraint action_exclusions_order_check check (action_id_a < action_id_b),
  -- アクションを削除したら、その組み合わせも一緒に消す
  constraint action_exclusions_action_id_a_fkey
    foreign key (action_id_a) references public.actions (id) on delete cascade,
  constraint action_exclusions_action_id_b_fkey
    foreign key (action_id_b) references public.actions (id) on delete cascade
);

alter table public.action_exclusions enable row level security;

-- 記録画面で使うので、ログイン済みのユーザーは読める。設定できるのは管理者だけ
create policy "Enable read access for authenticated users only" on public.action_exclusions
  for select to authenticated using (true);
create policy "Enable insert for admin only" on public.action_exclusions
  for insert to authenticated with check (next_auth.is_admin());
create policy "Enable delete for admin only" on public.action_exclusions
  for delete to authenticated using (next_auth.is_admin());

revoke all on public.action_exclusions from anon;
grant select, insert, update, delete on public.action_exclusions to authenticated;
grant all on public.action_exclusions to service_role;

commit;
