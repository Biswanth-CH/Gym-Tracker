-- =====================================================================
-- GymTrack: feedback
--   1. feedback: what people send from Profile, "Rate and suggest".
--   2. submit_feedback(): the only way in. Saves it, then emails it.
--
-- Run in Supabase Dashboard, SQL Editor. Safe to run twice and additive:
-- nothing is dropped and no existing row changes.
-- The email needs two Vault secrets, see notes/FEEDBACK_EMAIL.md. Without
-- them feedback is saved and no email is sent.
--
-- The speed work of the same day needs no new indexes: every filter and sort
-- the app uses is covered by the primary keys, unique constraints and indexes
-- of the earlier migrations.
-- =====================================================================

create table if not exists public.feedback (
  id               uuid primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  app              text not null default 'gymtrack' check (app in ('fintrack', 'gymtrack')),
  rating           smallint not null check (rating between 1 and 5),
  message          text not null default '' check (char_length(message) <= 2000),
  created_at       timestamptz not null default now(),
  email_request_id bigint
);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at);
-- No policies on purpose: nobody reads or writes the table directly.
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net is not available: feedback is saved, but no email is sent (%).', sqlerrm;
end $$;

-- Emails one saved feedback. A problem here never stops it from being saved.
create or replace function public._email_feedback(p_id uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  f public.feedback;
  v_key text;
  v_to text;
  v_from text;
  v_request bigint;
begin
  select * into f from public.feedback where id = p_id;
  if f.id is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_key using 'resend_api_key';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_to using 'feedback_email_to';
  if coalesce(v_key, '') = '' or coalesce(v_to, '') = '' then return null; end if;
  execute 'select email from auth.users where id = $1' into v_from using f.user_id;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 10000)' into v_request
  using
    'https://api.resend.com/emails',
    jsonb_strip_nulls(jsonb_build_object(
      'from', 'GymTrack feedback <onboarding@resend.dev>',
      'to', jsonb_build_array(v_to),
      'reply_to', v_from,
      'subject', 'GymTrack feedback: ' || f.rating || ' of 5',
      'text', 'Rating: ' || f.rating || ' of 5' || e'\n\n' || coalesce(nullif(f.message, ''), '(no suggestion written)') || coalesce(e'\n\nFrom: ' || v_from, ''))),
    jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key, 'Idempotency-Key', 'feedback-' || f.id);
  update public.feedback set email_request_id = v_request where id = f.id;
  return v_request;
exception when others then
  raise warning 'Feedback % was saved, but not emailed: %', p_id, sqlerrm;
  return null;
end;
$$;

create or replace function public.submit_feedback(p_id uuid, p_rating int, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_message text := btrim(coalesce(p_message, ''));
begin
  if v_uid is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_id is null then raise exception 'Feedback needs an id.' using errcode = '22023'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose 1 to 5 stars.' using errcode = '22023'; end if;
  if char_length(v_message) > 2000 then raise exception 'Keep it under 2000 characters.' using errcode = '22023'; end if;
  if exists (select 1 from public.feedback where id = p_id) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('feedback:' || v_uid, 0));
  if (select count(*) from public.feedback where user_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'That is a lot of feedback for one day. Send more tomorrow.' using errcode = '22023';
  end if;
  insert into public.feedback (id, user_id, rating, message) values (p_id, v_uid, p_rating, v_message) on conflict (id) do nothing;
  if found then perform public._email_feedback(p_id); end if;
end;
$$;

revoke execute on function public._email_feedback(uuid), public.submit_feedback(uuid, int, text) from public, anon, authenticated;
grant execute on function public.submit_feedback(uuid, int, text) to authenticated;
