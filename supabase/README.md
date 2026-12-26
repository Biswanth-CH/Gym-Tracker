# Supabase database for GymTrack

`schema.sql` creates everything GymTrack needs in a Supabase project. Run the whole
file in **Dashboard → SQL Editor**. It is idempotent: re-running it keeps existing data.
For the full step-by-step setup, see `../SUPABASE_SETUP.md`.

## Ownership model
```
auth.users (Supabase accounts)
   ├── account_workout_split_templates   owner_id = auth.uid(); shared split library of the account (Phase 6)
   │      └── account_split_day_backgrounds  weekday card background (path + dim / blur / zoom / position) per split (Phase 8)
   ├── account_background_images     shared background gallery: path + uploading profile; delete only via delete_background_image() (Phase 8b)
   ├── exercise_form_videos          created_by = adding account; SHARED: every signed-in user reads, only the creator edits / deletes (Phase 8)
   └── gym_profiles            owner_id = auth.uid(); optional age_years, height_cm (5); theme_key (6); custom_theme_color (7); show_photo_on_card (8)
          ├── profile_exercise_form_videos  Phase 7 per-profile links (legacy; copied to exercise_form_videos in Phase 8)
          ├── profile_card_backgrounds   profile-card background + dim / blur / zoom / focal (weekday rows: Phase 7 legacy)
          ├── profile_hidden_form_videos  private per-profile "Hide" of a shared video (Phase 8)
          ├── profile_pin_security         bcrypt hash + lockout; NO API grants, functions only (Phase 6)
          ├── attendance_records          unique (profile_id, date)
          ├── daily_exercise_selections   unique (profile_id, exercise_id, date)
          ├── exercise_set_templates      unique (profile_id, exercise_id)
          ├── daily_set_tracker_states    unique (profile_id, exercise_id, date)
          ├── exercise_personal_records   unique (profile_id, exercise_id)
          ├── profile_workout_plans       one row per profile: ACTIVE choice (PPL, or CUSTOM + active_account_split_id)
          ├── profile_workout_split_templates  Phase 5 per-profile splits (legacy, kept as migration source)
          └── body_weight_entries         unique (profile_id, recorded_date), weight in kg
local_data_backups                        owner_id = auth.uid()   (one-time import backup)
storage: gym-profile-photos (private)     <auth.uid()>/<profile id>/<file>
```

Migrations for existing projects (run each once, in order, in the SQL Editor; all are idempotent):
- `migrations/20261107_workout_plans_and_body_weight.sql` (Phase 4)
- `migrations/20261108_phase5_profile_details_and_workout_splits.sql` (Phase 5: age / height, per-profile saved splits). Optional once Phase 6 is applied: after Phase 6 its split-copy step no longer runs.
- `migrations/20261109_phase6_shared_splits_themes_pins.sql` (Phase 6: shared account split library with every existing split copied and active choices kept, `theme_key`, PIN lock). See `../SUPABASE_SETUP.md` §8d.
- `migrations/20261124_phase7_form_videos_custom_theme.sql` (Phase 7: `gym_profiles.custom_theme_color`, `profile_exercise_form_videos` and `profile_card_backgrounds`, each with RLS, trigger and Realtime). Card background files use the existing private `gym-profile-photos` bucket under `<user>/<profile>/backgrounds/`; the existing storage policies already restrict objects to the owner's `<user>/` folder, and the table policies also require the stored path to be inside that profile's own `backgrounds/` folder. See `../SUPABASE_SETUP.md` §8e.

- Shared splits: RLS `owner_id = auth.uid()`; a `source_profile_id` must be one of the caller's profiles. The trigger `check_active_account_split` (SECURITY DEFINER) stops a profile from activating another account's split. Deleting a shared split clears `active_account_split_id` (ON DELETE SET NULL); deleting a profile keeps the shared splits it created.
- PIN functions (SECURITY DEFINER, `search_path = public, extensions, pg_temp`, `owns_gym_profile` check, execute granted to `authenticated` only): `list_locked_profiles()`, `verify_profile_pin(profile, pin)`, `set_profile_pin(profile, new, current)`, `remove_profile_pin(profile, current)`, `reset_profile_pin_after_reauth(profile)` (requires a JWT `amr` sign-in within 10 minutes). The internal `profile_pin_check_internal` is not executable by API roles.

- Deleting a profile cascades to all its child rows (the app also removes its photos).
- Deleting a saved split only clears `profile_workout_plans.active_split_template_id`; the plan row stays.
- Profile names are unique per account (case-insensitive).
- `exercise_id` refers to the app's built-in exercise library (text ids).

## Security (Row Level Security)
- RLS is **enabled on every table**. All policies apply to the `authenticated` role only;
  `anon` has no table privileges, so signed-out visitors can read nothing.
- `gym_profiles`: users can read, insert, update and delete only rows where `owner_id = auth.uid()`,
  and cannot change `owner_id` to another account.
- Child tables: every operation requires `owns_gym_profile(profile_id)`, a `SECURITY DEFINER`
  helper with a pinned `search_path`. It checks the profile both for existing rows (USING)
  and for new or changed rows (WITH CHECK).
- Storage: objects in `gym-profile-photos` are only readable or writable under the caller's own
  `<auth.uid()>/` folder. The bucket is private, so the app shows photos through short-lived signed URLs.
- The frontend only ever uses the **publishable** key. Secret or service-role keys must never
  be used in GymTrack.

## Realtime
The synced tables, including `profile_workout_plans` and `body_weight_entries`, are added to the `supabase_realtime` publication. Realtime applies
RLS, so each signed-in device only receives events for its own account's rows.

- `migrations/20261125_phase8_shared_videos_split_backgrounds.sql` (Phase 8: card-picture visibility, background zoom, shared split weekday backgrounds, shared form videos + per-profile hidden videos, with data copied from Phase 7). See `../SUPABASE_SETUP.md` §8f.

- `migrations/20261126_phase8b_background_gallery.sql` (Phase 8b: shared background gallery with uploader-only, in-use-protected deletion; card / split rows must reference gallery images; storage update / delete refuse gallery and in-use files). See `../SUPABASE_SETUP.md` §8g.

- `migrations/20261127_phase8c_background_delete_cleanup.sql` (Phase 8c: the uploader can delete an image that is in use; one transaction resets every card / split day using it and removes the gallery row). See `../SUPABASE_SETUP.md` §8h.

- `migrations/20261219_phase9_favorites_motion.sql` (Phase 9: `gym_profiles.motion_preference`, `profile_favorite_exercises`). See `../SUPABASE_SETUP.md` §8i.

- `migrations/20261223_feedback.sql` (feedback, see `../notes/FEEDBACK_EMAIL.md`).

- `migrations/20261225_videos_for_groups_and_regions.sql` (videos for a muscle group or region, and hiding a video for the account).

- `migrations/20261226_delete_account.sql` (lets an account delete itself. Adds two functions, changes no data. It stops and adds nothing if another app's tables belong to the same logins).

## Verified locally (Phase 9)
`schema.sql` (fresh, twice) and the Phase 9 migration (twice on a Phase 8c project) in PGlite: 15 checks — refuses to run before 8b; existing profiles default to `system`; only the four motion values allowed; favourites add / unique / remove; no UPDATE right; other accounts can't read or change them; anon denied; cascade on profile delete; RLS on every table; Realtime entry. Not run against the real project.

## Verified locally (Phase 8c)
`schema.sql` (fresh, twice) and the 8c migration (twice on a Phase 8b project) in PGlite: 24 checks passed — refuses to run before 8b; another profile, a profile of another account, or no profile → refused with nothing changed; another account can't find the image; the uploader deletes an image used by 2 profile cards and 3 split days in 2 splits (all reset, gallery row gone); unrelated backgrounds, workouts and profiles unchanged; Storage then allows deleting that file but still protects others; a repeated / concurrent delete finds nothing; unused images deletable; a rolled-back delete keeps everything; anon denied; RLS on every table. Not run against the real project.

## Verified locally (Phase 8b)
`schema.sql` (fresh, twice) and the 8b migration (twice on a Phase 8 project, then Phase 7 + 8 re-run on top) in PGlite: 37 checks passed — refuses to run before Phase 8; backfill registers every used image once with the right uploader and leaves card / split rows untouched; uploads only into the acting profile's folder and only for the account's profiles; any profile can use another profile's image; non-gallery paths rejected; no direct UPDATE / DELETE on the gallery; delete only by the uploader, never while in use; storage refuses deleting / overwriting gallery or in-use files but still allows avatars; duplicates deletable one by one; a deleted profile's images are kept and then deletable by the account; other accounts see / use / delete nothing; anon denied; re-running Phase 7 + 8 keeps the 8b rules; RLS on every table; Realtime entry. Not run against the real project.

## Verified locally (Phase 8)
`schema.sql` (fresh, run twice) and the Phase 8 migration (twice on a Phase 7 project with profiles, splits, backgrounds and videos, then once more after deleting copies) were executed in PGlite: 57 checks passed — refuses to run before Phase 7; defaults (picture shown, zoom 100); zoom limits; weekday backgrounds copied to active and remembered splits reusing the same file with settings kept; videos copied with duplicates merged, ids / names / owners kept, old tables untouched; deleted copies not re-created; cross-account read of shared videos; created_by forced to the caller; only the creator edits / deletes; duplicate link rejected; per-profile hide private and cascading; split background ownership, path rules, independence of duplicated rows and cascade on split delete; storage limited to the owner's folder; anon denied; migration log hidden; RLS on every table; Realtime entries. Not run against the real project.

## Verified locally (Phase 7)
`schema.sql` (fresh, run twice) and the Phase 7 migration (run twice on a Phase 6 project with profiles, themes and a PIN) were executed in PGlite with pgcrypto: 39 checks passed — card backgrounds (one row per profile + card, path must be in the profile's own backgrounds folder, limits, Monday independent of Thursday, cross-account isolation, cascade), storage uploads limited to the owner's folder, presets kept, custom colour format enforced, PIN data untouched, several videos per variation, http(s)-only URLs, platform / name checks, cross-account insert / read / update / delete / move blocked, anon denied, cascade on profile delete, RLS on every table, Realtime has the videos table but still not the PIN table. Not run against the real project.

## Verified locally (Phase 6)
`schema.sql` and the Phase 6 migration were run in PGlite with pgcrypto (stand-ins for `auth.uid()`,
`auth.jwt()`, roles and `storage`) on a simulated Phase 5 project and on a Phase 4-only project:
62 checks passed — every split copied once with ids / dates / provenance kept, same-named splits
not merged, active and remembered selections kept, three runs without duplicates, a deleted split
not resurrected, cross-account read / write / delete blocked, the ownership trigger, anon denied,
bcrypt hashes never readable, 5-attempt lockout (1 → 2 minutes), change / remove needing the
current PIN, reset only after a recent sign-in, RLS on every table, Realtime entries. Not run
against the real project.

## Verified locally (Phase 5)
`schema.sql` and the Phase 5 migration were run in PGlite (with stand-ins for `auth.uid()`,
roles and `storage`) on a fresh database and on a simulated Phase 4 project: 28 checks passed,
including double runs, the custom-split copy, unchanged legacy columns and attendance, age /
height / split-name constraints, the same-profile foreign key, cross-account RLS, anon denial,
cascades, RLS coverage and the Realtime publication. The check script is not part of this repo.

## Verified locally (Phase 3)
The schema was executed (twice) in PGlite (PostgreSQL compiled to WebAssembly), with minimal
stand-ins for Supabase's `auth.uid()`, `storage` schema and roles. 56 checks passed, covering:

- cross-account read, insert, update, upsert and delete isolation
- no anonymous access
- unique constraints and cascading deletes
- storage folder isolation
- the realtime publication and RLS coverage
- idempotent re-runs that keep data

Run the checks in section 10 of `SUPABASE_SETUP.md` against your real project as well.
