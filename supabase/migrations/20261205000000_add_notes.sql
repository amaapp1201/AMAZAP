-- ユーザーとチームに備考欄を追加する。
--
-- 備考には個人に関する内容が書かれることがあるため、管理者だけが読めるようにする。
-- ログイン済みの一般ユーザーは public スキーマのテーブルやビューを読めるので、
-- 備考はサーバー用の鍵（service_role）だけが読み書きできる next_auth スキーマに置く。
--
-- 既存の Supabase プロジェクトには、SQL Editor でこのファイルの全文を一度だけ実行する。

begin;

-- ユーザーの備考
alter table next_auth.users add column note text;

-- チームの備考（チーム 1 つにつき 1 行。備考が空のチームは行を持たない）
create table next_auth.team_notes (
  team_id bigint not null,
  note text not null,
  updated_at timestamptz not null default now(),
  constraint team_notes_pkey primary key (team_id),
  -- チームを削除したら、備考も一緒に消す
  constraint team_notes_team_id_fkey
    foreign key (team_id) references public.teams (id) on delete cascade
);

grant all on next_auth.team_notes to service_role;

commit;
