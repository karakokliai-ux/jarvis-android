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

grant usage on schema public to authenticated;
grant select, insert, update on public.gravis_user_state to authenticated;


-- Atomic optimistic-concurrency write: prevents one device silently overwriting
-- a newer state saved by another device.
create or replace function public.save_gravis_user_state(
  p_payload jsonb,
  p_expected_updated_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_current public.gravis_user_state%rowtype;
  v_updated_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  select * into v_current
    from public.gravis_user_state
    where user_id = v_user_id
    for update;

  if found then
    if v_current.updated_at is distinct from p_expected_updated_at then
      return jsonb_build_object(
        'conflict', true,
        'payload', v_current.payload,
        'updatedAt', v_current.updated_at
      );
    end if;

    update public.gravis_user_state
      set payload = p_payload, updated_at = now()
      where user_id = v_user_id
      returning updated_at into v_updated_at;
  else
    if p_expected_updated_at is not null then
      return jsonb_build_object(
        'conflict', true,
        'payload', '{"profile":{},"tasks":[],"conversation":[],"preferences":{}}'::jsonb,
        'updatedAt', null
      );
    end if;

    insert into public.gravis_user_state (user_id, payload, updated_at)
      values (v_user_id, p_payload, now())
      returning updated_at into v_updated_at;
  end if;

  return jsonb_build_object('saved', true, 'updatedAt', v_updated_at);
end;
$$;

revoke all on function public.save_gravis_user_state(jsonb, timestamptz) from public, anon;
grant execute on function public.save_gravis_user_state(jsonb, timestamptz) to authenticated;
