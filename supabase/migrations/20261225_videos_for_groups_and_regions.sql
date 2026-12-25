-- GymTrack: videos for a whole muscle group or a target region, and hiding a video for the account.
-- Additive and safe to run twice. Nothing is deleted. Run it in the SQL Editor before publishing.

alter table public.exercise_form_videos add column if not exists muscle_id text;
alter table public.exercise_form_videos add column if not exists region_id text;
alter table public.exercise_form_videos alter column exercise_id drop not null;

-- A video belongs to exactly one place.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exercise_form_videos_one_place' and conrelid = 'public.exercise_form_videos'::regclass) then
    alter table public.exercise_form_videos add constraint exercise_form_videos_one_place
      check (num_nonnulls(exercise_id, region_id, muscle_id) = 1);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'exercise_form_videos_place_length' and conrelid = 'public.exercise_form_videos'::regclass) then
    alter table public.exercise_form_videos add constraint exercise_form_videos_place_length
      check (char_length(coalesce(region_id, muscle_id, 'x')) between 1 and 100);
  end if;
end $$;

-- The same link once per place, as for the variations.
create unique index if not exists exercise_form_videos_region_url_key on public.exercise_form_videos (region_id, video_url) where region_id is not null;
create unique index if not exists exercise_form_videos_muscle_url_key on public.exercise_form_videos (muscle_id, video_url) where muscle_id is not null;

-- Who may do what stays as it is (row-level security): every signed-in account reads and adds,
-- only the account that added a video edits or deletes it.

-- Hidden for the whole account. Hiding for one profile (profile_hidden_form_videos) stays as it is.
create table if not exists public.account_hidden_form_videos (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id   uuid not null references public.exercise_form_videos (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create index if not exists account_hidden_form_videos_video_idx on public.account_hidden_form_videos (video_id);
revoke all on public.account_hidden_form_videos from anon, authenticated;
grant select, insert, delete on public.account_hidden_form_videos to authenticated;
alter table public.account_hidden_form_videos enable row level security;
drop policy if exists account_hidden_form_videos_select_own on public.account_hidden_form_videos;
drop policy if exists account_hidden_form_videos_insert_own on public.account_hidden_form_videos;
drop policy if exists account_hidden_form_videos_delete_own on public.account_hidden_form_videos;
create policy account_hidden_form_videos_select_own on public.account_hidden_form_videos for select to authenticated using (user_id = (select auth.uid()));
create policy account_hidden_form_videos_insert_own on public.account_hidden_form_videos for insert to authenticated with check (user_id = (select auth.uid()));
create policy account_hidden_form_videos_delete_own on public.account_hidden_form_videos for delete to authenticated using (user_id = (select auth.uid()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'account_hidden_form_videos'
  ) then
    alter publication supabase_realtime add table public.account_hidden_form_videos;
  end if;
end $$;
