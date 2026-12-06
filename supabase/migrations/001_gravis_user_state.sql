-- GRAVIS private cloud memory. Apply once in the connected Supabase project.
create table if not exists public.gravis_user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"profile":{},"tasks":[],"conversation":[],"preferences":{}}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.gravis_user_state enable row level security;

drop policy if exists "Users can read their own GRAVIS state" on public.gravis_user_state;
create policy "Users can read their own GRAVIS state"
  on public.gravis_user_state
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own GRAVIS state" on public.gravis_user_state;
create policy "Users can insert their own GRAVIS state"
  on public.gravis_user_state
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own GRAVIS state" on public.gravis_user_state;
create policy "Users can update their own GRAVIS state"
  on public.gravis_user_state
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.gravis_user_state to authenticated;
