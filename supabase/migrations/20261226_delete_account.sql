-- =====================================================================
-- GymTrack: delete account
--   1. delete_account_data(): the caller's profiles and everything in them.
--   2. delete_account(): the caller's login, and with it all that is left.
--
-- Run in Supabase Dashboard, SQL Editor. Safe to run twice and additive:
-- running it deletes nothing and changes no row. It only adds two functions.
--
-- The app calls 1, then deletes the pictures through the Storage API, then
-- calls 2. Both functions take no input: they can only ever delete the
-- account that calls them, and only within 10 minutes of its password.
--
-- Kept on purpose: form videos the account shared. Everyone uses them, so
-- they stay without a name (exercise_form_videos.created_by becomes null).
-- =====================================================================

-- Deleting a login also deletes its rows in every other table that belongs to it. If another app
-- shares this project, that would delete its data too, so nothing is added in that case.
do $$
declare
  v_others text;
begin
  select string_agg(distinct c.conrelid::regclass::text, ', ') into v_others
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
   where c.contype = 'f'
     and c.confrelid = 'auth.users'::regclass
     and n.nspname not in ('auth', 'storage')
     and not (n.nspname = 'public' and t.relname in (
       'gym_profiles', 'local_data_backups', 'account_workout_split_templates', 'account_background_images',
       'exercise_form_videos', 'account_hidden_form_videos', 'feedback'));
  if v_others is not null then
    raise exception 'Nothing was added. These tables are not part of GymTrack, but belong to the same logins: %. Deleting a GymTrack account would touch them too.', v_others;
  end if;
end $$;

-- The account that is calling, if its password was entered in the last 10 minutes.
create or replace function public._account_to_delete()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as method
     where method ->> 'method' = 'password'
       and jsonb_typeof(method -> 'timestamp') = 'number'
       and (method ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - 600
  ) then
    raise exception 'Enter your password again.' using errcode = '22023';
  end if;
  return v_uid;
end;
$$;

-- Profiles, splits and the picture list. Attendance, weights, sets, records, PINs and the rest go
-- with their profile. A picture can only be deleted once nothing here uses it any more.
create or replace function public.delete_account_data()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public._account_to_delete();
begin
  delete from public.gym_profiles where owner_id = v_uid;
  delete from public.account_workout_split_templates where owner_id = v_uid;
  delete from public.account_background_images where owner_id = v_uid;
end;
$$;

-- The login. Feedback, backups, hidden videos and anything saved in the meantime go with it.
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public._account_to_delete();
begin
  if exists (select 1 from storage.objects where bucket_id = 'gym-profile-photos' and split_part(name, '/', 1) = v_uid::text) then
    raise exception 'Some pictures are not deleted yet. Try again.' using errcode = '22023';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public._account_to_delete(), public.delete_account_data(), public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account_data(), public.delete_account() to authenticated;
