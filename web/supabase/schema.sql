-- Math Blitz scoreboard. Run this once in the Supabase SQL editor.
-- The site stays on GitHub Pages. The browser uses the anon key.
-- Players can read the board and insert a score. They cannot update or delete.

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  username text not null,
  score bigint not null,
  created_at timestamptz not null default now(),
  constraint scores_username_trim check (username = btrim(username)),
  constraint scores_username_len check (char_length(username) between 1 and 24),
  constraint scores_username_chars check (username ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,23}$'),
  constraint scores_score_range check (score >= 0 and score <= 1000000000000)
);

create index if not exists scores_username_score_idx
  on public.scores (username, score desc);

alter table public.scores enable row level security;

drop policy if exists scores_select on public.scores;
create policy scores_select
  on public.scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists scores_insert on public.scores;
create policy scores_insert
  on public.scores
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(username)) between 1 and 24
    and username ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,23}$'
    and score >= 0
    and score <= 1000000000000
  );

revoke all on table public.scores from public, anon, authenticated;
grant select, insert on table public.scores to anon, authenticated;

-- One row per name, best score only. security_invoker keeps the select policy in force.
drop view if exists public.leaderboard;
create view public.leaderboard
with (security_invoker = true) as
select username, max(score) as score
from public.scores
group by username;

revoke all on table public.leaderboard from public, anon, authenticated;
grant select on table public.leaderboard to anon, authenticated;
