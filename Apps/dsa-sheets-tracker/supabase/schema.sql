-- DSA Sheets Tracker: tables for accounts and sync.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.
--
-- Row-level security makes every row private to its owner: the browser uses the public
-- (anon/publishable) key, and the database itself refuses to show or change anyone else's data.

create table if not exists public.progress (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  uid        text        not null check (char_length(uid) between 1 and 200),
  done       boolean     not null default false,
  notes      text        not null default '' check (char_length(notes) <= 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, uid)
);

create table if not exists public.workspaces (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  uid        text        not null check (char_length(uid) between 1 and 200),
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, uid),
  -- One problem's notes + sketch + solutions; generous, but stops runaway uploads.
  constraint workspace_size check (pg_column_size(data) <= 5242880)
);

alter table public.progress   enable row level security;
alter table public.workspaces enable row level security;

drop policy if exists "Users manage their own progress" on public.progress;
create policy "Users manage their own progress" on public.progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own workspaces" on public.workspaces;
create policy "Users manage their own workspaces" on public.workspaces
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-out visitors get no access at all; signed-in users only through the policies above.
revoke all on public.progress, public.workspaces from anon;
grant select, insert, update, delete on public.progress, public.workspaces to authenticated;
