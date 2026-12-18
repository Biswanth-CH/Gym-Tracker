-- =====================================================================
-- GymTrack — Phase 9 migration
--   1. gym_profiles.motion_preference: per-profile animation intensity
--      ('system' follows the device's reduced-motion setting; 'full', 'reduced', 'off').
--   2. profile_favorite_exercises: favourite exercise variations per profile,
--      synced across devices (RLS: the profile's account only).
--
-- Run ONCE in Supabase Dashboard → SQL Editor, AFTER the Phase 8c migration.
-- Idempotent and additive: no table is dropped, no existing row changes.
-- Recently viewed exercises are device-only (browser storage) and need no SQL.
-- =====================================================================

do $$
begin
  if to_regclass('public.account_background_images') is null then
    raise exception 'Run the Phase 8b / 8c migrations first.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Animation intensity per profile
-- ---------------------------------------------------------------------
alter table public.gym_profiles add column if not exists motion_preference text not null default 'system';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'gym_profiles_motion_preference_check') then
    alter table public.gym_profiles add constraint gym_profiles_motion_preference_check
      check (motion_preference in ('system', 'full', 'reduced', 'off'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Favourite exercises per profile
-- ---------------------------------------------------------------------
create table if not exists public.profile_favorite_exercises (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.gym_profiles (id) on delete cascade,
  -- Stable library variation id (same text ids as set plans / PRs / form videos).
  exercise_id  text not null check (char_length(exercise_id) between 1 and 100),
  created_at   timestamptz not null default now(),
  constraint profile_favorite_exercises_profile_exercise_key unique (profile_id, exercise_id)
);

revoke all on public.profile_favorite_exercises from anon;
revoke update on public.profile_favorite_exercises from authenticated;
grant select, insert, delete on public.profile_favorite_exercises to authenticated;
alter table public.profile_favorite_exercises enable row level security;

drop policy if exists profile_favorite_exercises_select_own on public.profile_favorite_exercises;
drop policy if exists profile_favorite_exercises_insert_own on public.profile_favorite_exercises;
drop policy if exists profile_favorite_exercises_delete_own on public.profile_favorite_exercises;
create policy profile_favorite_exercises_select_own on public.profile_favorite_exercises
  for select to authenticated using (public.owns_gym_profile(profile_id));
create policy profile_favorite_exercises_insert_own on public.profile_favorite_exercises
  for insert to authenticated with check (public.owns_gym_profile(profile_id));
create policy profile_favorite_exercises_delete_own on public.profile_favorite_exercises
  for delete to authenticated using (public.owns_gym_profile(profile_id));

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profile_favorite_exercises'
  ) then
    alter publication supabase_realtime add table public.profile_favorite_exercises;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. Read-only checks (run separately afterwards):
--   select column_name, column_default from information_schema.columns where table_name = 'gym_profiles' and column_name = 'motion_preference';
--   select count(*) from public.profile_favorite_exercises;   -- 0 right after the migration
--   select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;  -- no rows
-- ---------------------------------------------------------------------
