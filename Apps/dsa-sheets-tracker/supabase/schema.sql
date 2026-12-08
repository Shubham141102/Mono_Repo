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

-- Saved links (the Resources page). Deleted links stay as tombstones (deleted = true, fields
-- emptied) so the deletion reaches the user's other devices.
create table if not exists public.resources (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (char_length(id) between 1 and 100),
  url        text        not null default '' check (char_length(url) <= 2048),
  title      text        not null default '' check (char_length(title) <= 200),
  category   text        not null default 'other'
                         check (category in ('platform', 'notes', 'video', 'article', 'other')),
  note       text        not null default '' check (char_length(note) <= 1000),
  deleted    boolean     not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  -- Only web links: a javascript: or data: address could run code when clicked.
  constraint resource_url_is_web check (deleted or url ~* '^https?://')
);

alter table public.progress   enable row level security;
alter table public.workspaces enable row level security;
alter table public.resources  enable row level security;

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

drop policy if exists "Users manage their own resources" on public.resources;
create policy "Users manage their own resources" on public.resources
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-out visitors get no access at all; signed-in users only through the policies above.
revoke all on public.progress, public.workspaces, public.resources from anon;
grant select, insert, update, delete
  on public.progress, public.workspaces, public.resources to authenticated;
