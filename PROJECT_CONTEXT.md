# GymTrack — project context

Technical reference for future work. The source in `src/`, `supabase/schema.sql`, and `vite.config.ts` is the source of truth. Do not rebuild working code, weaken RLS, drop tables, reset LocalStorage, or put credentials in the repo.

Live site: https://biswanth-ch.github.io/Gym-Tracker/  
Repo: https://github.com/Biswanth-CH/Gym-Tracker (`main`, GitHub Pages folder `/docs`).

Phase 4 adds per-profile workout plans (`PPL` or `CUSTOM`), muscle-based stretches, a bottom tab bar, compact attendance, and daily body weight. Apply `supabase/migrations/20261107_workout_plans_and_body_weight.sql` before publishing a build that expects those tables. Until that SQL runs, the app still loads existing data and treats the new tables as empty.

**Phase 5** adds a fixed Forgot Password flow, a two-column profile grid with a small corner Edit icon, Delete Profile inside Edit Profile, optional age / height plus a weight field and live BMI in Edit Profile, a sticky header with the active profile name top-right (opens Profile Overview; the bottom tab bar is kept at the user's request), the Profile Overview page, many saved custom splits per profile, a compact Day Details page, simpler muscle / region pages and image captions, and Apply Weight / Reps to All Sets. Apply `supabase/migrations/20261108_phase5_profile_details_and_workout_splits.sql` **before** publishing this build. Until it runs, the app still loads, shows no saved splits (a legacy custom split still shows as active), and explains that the SQL is needed if the user tries to save age / height or a split.

**Phase 6** makes custom splits an account-wide shared library (active split still per profile), adds Muscle Group → Target Region → Exercise Variation selection with explicit `ALL` / `CUSTOM` modes, eight profile colour themes, an optional server-verified 4-digit profile PIN, a full exercise library route, streak 🔥 badges, header branding (landing hero removed), a compact Add Profile button, inline "Name – Type" split labels, today-only day highlight, a compact Overview card, and dated X-axis labels on the weight graph. Apply `supabase/migrations/20261109_phase6_shared_splits_themes_pins.sql` **before** publishing this build (the Phase 5 file is optional; Phase 6 copies from whichever exists). Until it runs, the app still loads, shows no shared splits (a legacy custom split still shows as active), never shows a lock, and explains that the SQL is needed if the user saves a theme, split or PIN.

**Phase 7** adds five exercises and two equipment records (Roman Chair; Plate-Loaded Back Machine with Cross Lat Pulldown and T-Bar Row grips), **Copy From Another Day** in the split editor, per-variation **Form reference videos** (`profile_exercise_form_videos`), a two-row Consistency summary (Valid Gym Days · Went · Missed / Highest Streak · Current Streak · Consistency) with the colour legend behind an info icon, **Weight Data** (calendar of weights) and **Monthly Statistics** pages replacing the inline weight list and the monthly modal, an exact **custom profile colour** (`gym_profiles.custom_theme_color`), and a **Leaderboard** ranked by current (ongoing) streak on the Profiles page (heading now "Profiles", count removed), plus optional **card background images** (with dim, blur and position) for each profile card and each weekly day card. Apply `supabase/migrations/20261124_phase7_form_videos_custom_theme.sql` **before** publishing; until then form videos, custom colours and card backgrounds show a "run the Phase 7 SQL" message and everything else works.

**Phase 8** (`supabase/migrations/20261125_phase8_shared_videos_split_backgrounds.sql`, apply after Phase 7): profile cards without gender, name bottom-left, optional "Hide picture on the profile card" (`gym_profiles.show_photo_on_card`; the photo itself is kept and still shown elsewhere, e.g. the header button, which now shows name + picture); **Zoom** (100–300 %) for all card backgrounds; weekday backgrounds moved from the Day page into the **split editor** (per shared split + weekday, `account_split_day_backgrounds`) with separate **Copy Workouts** and **Copy Background**; **Create Split** asks *Create from Scratch* or *Duplicate Existing Split* (copies days, selections and backgrounds by reference); the Consistency page's today section is the **Consistency Track** card and holds Monthly Statistics; the weekly plan header shows one status button (red "Log today's data" / yellow "Logged partially!" / green "Logged data") that opens the **Today** page (`#/profile/:id/today`) with "Eeroju gym ki vellava?" (Went / Did Not Go / Clear Mark, heading turns green "Eeroju Vella 🥳" or red "Eeroju Vellala 😞") and "Eeroju weight entha?" (Log today's weight → green "Eeroju weight" + value, tap to edit / delete); **shared form videos** for every account (`exercise_form_videos`) with per-profile Hide / Hidden Videos (`profile_hidden_form_videos`), preview hidden until the eye icon is tapped, "Open", no raw URL, and global warnings before Edit / Delete (creator only); signed-URL reuse for faster image loading; header Logout only on the Profiles page (Profile Overview keeps its own); modals render into `<body>` so the bottom navigation can never cover them.

## Architecture

Mobile-first single-page app. React 18 + TypeScript + Vite 6 + one global stylesheet (`src/index.css`). No React Router. Navigation is the URL hash (`src/hooks/useHashRoute.ts`) so GitHub Pages needs no rewrite rules. Auth codes use the query string (`?code=`) via Supabase PKCE so they do not collide with `#/` routes.

Layers:

1. **Pages and components** (`src/pages`, `src/components`) — UI only.
2. **Hooks** (`src/hooks/useCloud.ts`, `useAttendanceTracker.ts`) — read the in-memory store and call services.
3. **Store** (`src/store/cloudStore.ts`) — in-memory mirror of the signed-in account. Not persisted. Supabase is the source of truth.
4. **Cloud services** (`src/services/cloud/*`) — the only modules that should call `getSupabase()`.
5. **Schema** (`supabase/schema.sql`) — tables, RLS, storage, Realtime publication.

`src/services/*StorageService.ts` and `localStorageClient.ts` are the **legacy LocalStorage API**. The signed-in app does not write those keys. Migration reads them once.

Entry: `src/main.tsx` → `src/App.tsx`.

- Missing/invalid Supabase env → `SetupRequiredPage`.
- `AuthProvider` restores the session, then `cloudStore.start(userId)`.
- Empty cloud account plus leftover local profiles → `MigrationPage` (auto-offered once).
- Otherwise hash routes render the workout UI. `AccountBar` can reopen import if it was dismissed and not completed.

## Folder structure

```
src/main.tsx, App.tsx, index.css, vite-env.d.ts
src/auth/AuthProvider.tsx
src/pages/            Auth, profiles, dashboard, day, muscle, region, exercise, consistency, migration, setup
src/components/       shared UI, consistency/, stretch/, workout/
src/hooks/            useCloud, useHashRoute, useAttendanceTracker, useToast, useToday
src/store/cloudStore.ts
src/services/cloud/   auth, profiles, photos, tracking, migration, db, rows, errors
src/services/         legacy LocalStorage services (migration input only)
src/constants/        schedule, muscles, equipment, exercise library, media, stretches, storage keys
src/lib/              supabaseClient.ts, supabaseConfig.ts
src/types/gym.ts
src/utils/            dates, consistency, weights, PRs, images, profiles
public/exercise-images/custom/   original SVGs (also copied into docs/ by the production build)
supabase/schema.sql, supabase/README.md
scripts/generate-illustrations.mjs
docs/                 GitHub Pages output (do not hand-edit; replace from dist/)
```

## Routes

| Hash | Page |
|---|---|
| `#/` | Profiles |
| `#/videos[/:muscle[/:region]]` | Videos tab: the muscle groups to choose from, then one group by category, or one region (Dec 2026) |
| `#/new-profile` | Add new profile (Dec 2026, a full page) |
| `#/profile/:id` | Weekly plan |
| `#/profile/:id/consistency` | Attendance calendar |
| `#/profile/:id/overview` | Profile Overview (opened from the header name) |
| `#/profile/:id/overview/security` | PIN and tab locks (Dec 2026) |
| `#/profile/:id/overview/edit/look` | Edit profile, opened on Look (Dec 2026) |
| `#/profile/:id/overview/feedback` | Rate and suggest (Dec 2026) |
| `…/exercise/:e/form` (day and library) | Phase 7 Form reference videos of that variation |
| `#/profile/:id/(overview\|consistency)/(weight-data\|monthly-statistics)` | Phase 7 Weight Data calendar / Monthly Statistics |
| `#/profile/:id/library[/muscle/:m[/region/:r[/alternatives \| /exercise/:e]]]` | Phase 6 full exercise library, not limited by the active split |
| `#/profile/:id/day/:dayId` | Muscle groups + stretches |
| `.../muscle/:muscleId` | Regions |
| `.../region/:regionId` | Machine exercises (default) |
| `.../region/:regionId/alternatives` | Alternative exercises |
| `.../exercise/:exerciseId` | Exercise detail, sets, PR, today’s variation |

Unknown ids render an empty state and a back action. Category tab changes replace history so Back does not step through tabs.

## Data flow (set completed)

1. `SetTracker` toggles a checkbox and calls `onSetCompleted` (optimistic local set, reverted on error).
2. `ExerciseDetailsPage` passes `setCompleted` from `useDailyTracker(profileId, exerciseId, todayKey)`.
3. `useDailyTracker` calls `dailySetTrackerService.setCompleted`.
4. The service validates the date (real, not future), upserts `daily_set_tracker_states` on `(profile_id, exercise_id, date)` with `completed_sets` (zero-based indexes), then `cloudStore.applyUpserts`.
5. Postgres Realtime (`postgres_changes`, event `*`) fires on that table. `cloudStore` debounces 150ms and re-reads the table. Other devices update from that re-read. RLS limits events to the owning account.
6. Focus, visibility, and `online` trigger `refreshAll` (focus is skipped if the last full refresh was under 3 seconds). Channel errors resubscribe with exponential backoff (cap 30s). Photo signed URLs refresh on their own timer.

The same shape applies to attendance, selections, set plans, PRs, and profiles: service write → `applyUpserts` / `applyDeletes` → Realtime re-read.

Daily tracker loads are **not** full history. `loadTable` only fetches `daily_set_tracker_states` with `date >= yesterday`. Older rows can remain in Postgres but the UI never shows them. A new local date starts unchecked. There is no offline write queue: the banner says changes cannot be saved until reconnect.

## Supabase client

`src/lib/supabaseConfig.ts` reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. It rejects a missing URL, a non-HTTPS URL (localhost allowed), an `sb_secret_` key, and a JWT whose `role` is `service_role`.

`getSupabase()` (`src/lib/supabaseClient.ts`): one client, PKCE, `persistSession`, `autoRefreshToken`, `detectSessionInUrl`, storage key `gymtrack-auth`. Bucket constant: `gym-profile-photos`.

`getAppUrl()` is the current origin plus path (trailing slash). It is the email redirect target, so production and `http://localhost:5173/` both work when listed in the Supabase redirect allow-list.

## Authentication

`src/services/cloud/authService.ts` + `src/pages/AuthPage.tsx` + `AuthProvider`.

- Email/password sign-up, sign-in, sign-out. Password minimum 8 characters. Sign-up sets `emailRedirectTo` to `getAppUrl()`. If Supabase returns no session, the UI asks the user to confirm email, then sign in.
- Forgot password (fixed in Phase 5): `resetPasswordForEmail` with `redirectTo: getAppUrl()` (works on the GitHub Pages subpath and on localhost). `INITIAL_AUTH_REDIRECT` (`authService.readAuthRedirect`) captures the URL before supabase-js cleans it, reading both the query and a non-route hash.
  - PKCE link (`?code=`): supabase-js exchanges it and emits `PASSWORD_RECOVERY` → status `recovery` → `ResetPasswordPage`. Works in any tab of the requesting browser.
  - Token-hash link (`?token_hash=…&type=recovery`, needs the optional email template in `SUPABASE_SETUP.md` §8a): `AuthProvider` calls `verifyOtp` once (module guard, StrictMode-safe). Works in any browser.
  - A per-tab `sessionStorage` flag keeps the reset screen after a reload. Sync (`cloudStore`) never starts during recovery.
  - After `updateUser({ password })` the app signs out and Sign In shows "Password updated". Expired / reused links (`otp_expired` in query or hash), codes opened in another browser, and expired recovery sessions each show a clear message; failed links open on Forgot Password. Tokens and passwords are never logged.
- Session restore is `onAuthStateChange` (do not call other Supabase APIs inside that callback). Unexpected `SIGNED_OUT` sets a “session ended” notice.
- There are no public data routes. Signed-out users only see auth (or setup, if env is invalid).
- Friendly errors cover bad credentials, unconfirmed email, duplicate account, rate limit, and weak password. `cloudErrors.ts` maps network, JWT/401, RLS/403, unique violations (`23505`), and check constraints.

## Database

Idempotent script: `supabase/schema.sql`. Apply the whole file in the Supabase SQL editor. Do not drop tables to “simplify” a change. `anon` has no table grants. `authenticated` has CRUD, except `local_data_backups` which is select + insert only.

| Table | Natural key | Notes |
|---|---|---|
| `gym_profiles` | PK `id`; unique `(owner_id, lower(btrim(name)))` | `owner_id` → `auth.users` ON DELETE CASCADE. Gender check. Name 1–30. `photo_path`, `tracking_start_date`. Phase 6: `theme_key` (default `lime`, check list of 8). Phase 5: nullable `age_years` (10–120) and `height_cm` numeric(5,1) (50–272). Current weight is not a column: it is the latest `body_weight_entries` row. |
| `attendance_records` | `(profile_id, date)` | `status` `ATTENDED` \| `MISSED`. |
| `daily_exercise_selections` | `(profile_id, exercise_id, date)` | `exercise_id` text, 1–100 chars. No FK to a library table. |
| `exercise_set_templates` | `(profile_id, exercise_id)` | `set_configuration` jsonb object. |
| `daily_set_tracker_states` | `(profile_id, exercise_id, date)` | `completed_sets` `smallint[]`. |
| `exercise_personal_records` | `(profile_id, exercise_id)` | `best_session` jsonb, `notes` ≤ 500, `record_date`. |
| `profile_workout_plans` | unique `profile_id` | The ACTIVE choice. `plan_type` `PPL` \| `CUSTOM`. Phase 5 `active_split_template_id` → `profile_workout_split_templates (id, profile_id)` (composite FK, `ON DELETE SET NULL (active_split_template_id)`); with PPL it remembers the last custom split. Legacy `split_name` / `weekly_schedule` are kept and mirror the active custom split so older builds still work. |
| `profile_workout_split_templates` | PK `id`; unique `(profile_id, lower(btrim(split_name)))`; unique `(id, profile_id)` | Phase 5 per-profile splits. **Legacy since Phase 6**: kept untouched as the migration source; the app no longer reads or writes it. |
| `account_workout_split_templates` | PK `id` | Phase 6 shared library. `owner_id` → `auth.users` (default `auth.uid()`), optional `source_profile_id` (ON DELETE SET NULL), `split_name` 1–40, `weekly_schedule` jsonb. No unique name (migrated duplicates kept). RLS: `owner_id = auth.uid()`; insert/update also require an owned `source_profile_id`. Realtime published. |
| `profile_workout_plans.active_account_split_id` | FK → `account_workout_split_templates` ON DELETE SET NULL | Phase 6 per-profile active (or remembered) shared split. Trigger `check_active_account_split` rejects a split of another account. |
| `gym_profiles.custom_theme_color` | nullable text, CHECK `^#[0-9A-Fa-f]{6}$` | Phase 7 exact custom colour; NULL = preset `theme_key`. |
| `profile_exercise_form_videos` | PK `id`; index `(profile_id, exercise_id)` | Phase 7. `profile_id` FK cascade, `exercise_id` (stable variation id), `video_name` 1–80, `video_url` http(s) only ≤ 2048, `platform` YOUTUBE \| INSTAGRAM \| OTHER, timestamps + `touch_updated_at`. RLS `owns_gym_profile` for select / insert / update / delete; in Realtime. |
| `profile_pin_security` | PK `profile_id` (FK, cascade) | Phase 6. bcrypt `pin_hash`, `failed_attempts`, `lockout_count`, `locked_until`. RLS on and **no grants** to `anon` / `authenticated`: reachable only through SECURITY DEFINER functions. Not published to Realtime. |
| `workout_split_migration_log` | PK `source_key` | Phase 6 internal copy log (no grants) so re-running the migration never re-creates a deleted shared split. |
| `body_weight_entries` | `(profile_id, recorded_date)` | `weight_kg` numeric, greater than 0 and at most 500. |
| `exercise_form_videos` (more) | | Dec 2026, `migrations/20261225_videos_for_groups_and_regions.sql`. A video belongs to one place: `exercise_id`, `region_id` or `muscle_id`. Also adds hiding a video for the whole account. The app works without it and says that the update is needed. |
| `feedback` | PK `id` (made on the device) | Dec 2026, `migrations/20261223_feedback.sql`. RLS on and **no grants**: written only through the function in that file, which also emails it. |
| `local_data_backups` | `(owner_id, fingerprint)` | Import payload. No update/delete policy. |

Child FKs use `ON DELETE CASCADE` from `gym_profiles`. `touch_updated_at` maintains `updated_at` on profiles, attendance, templates, tracker states, PRs, workout plans, and body weight (not selections or backups).

`set_configuration` / `best_session` shapes are parsed in `src/services/cloud/rows.ts` (`SetPlan`: `{ unit, sets: [{ weight, reps }] }`; best session: `{ weight, unit, reps, sets }`).

### RLS

Enabled on every table above. Policies are for `authenticated` only.

- Profiles: `owner_id = auth.uid()` for select, insert, update, delete. Update `WITH CHECK` blocks changing `owner_id` to someone else.
- Children: `owns_gym_profile(profile_id)` for select, insert, update, delete. The helper is `SECURITY DEFINER`, `search_path = public`, and checks `gym_profiles.owner_id = auth.uid()`.
- Backups: select/insert where `owner_id = auth.uid()`.

Storage policies (see below) are separate. Realtime still applies RLS.

## Storage

Private bucket `gym-profile-photos`. Limit 1 MB. MIME: webp, jpeg, png. Paths: `<auth.uid()>/<profile id>/<timestamp>.<ext>`. Import uses a fixed file name `imported` so retries upsert the same object.

`profilePhotoService.ts` uploads, deletes, lists a profile folder on profile delete, and creates signed URLs (`SIGNED_URL_TTL_SECONDS` = 3600). The store refreshes URLs about 5 minutes before expiry. Failed signing falls back to initials.

Avatars are cropped in `ImageCropper` (zoom 1–4, pan, pinch) and rendered to 256×256 in `imageUtils.ts` before upload.

## Realtime

`schema.sql` adds these tables to publication `supabase_realtime` (not `local_data_backups`): profiles, attendance, selections, templates, tracker states, personal records, workout plans, and body weight.

`cloudStore.subscribeRealtime` opens one channel per user/generation, listens for `*` on each table, and re-reads that table. It does not patch from the event payload. Successful local writes are applied immediately so the acting device does not wait for the event.

## LocalStorage migration

`src/services/cloud/dataMigrationService.ts`. Legacy keys (`src/constants/storageKeys.ts`):

- `gym-tracker-profiles`
- `gym-tracker-attendance`
- `gym-tracker-workout-logs`
- `gym-tracker-exercise-preferences`

Also written by migration only:

- `gym-tracker-backup-before-cloud` (raw snapshot; created once if missing)
- `gym-tracker-cloud-migration:<userId>` marker: `completed` or `dismissed`

Rules:

- Local keys are read, never deleted or rewritten (except the backup and marker keys).
- Profile ids that are already UUIDs are preserved. Otherwise `deriveProfileUuid(userId, localId)` (SHA-256, UUID v5-shaped). If the preserved id is not visible after upsert (another account owns it), the derived id is used.
- Same cloud id → `already-imported`. Same name (case-insensitive) → `merge-by-name`. Else `create`.
- Upserts use `ignoreDuplicates: true`. Existing cloud rows are not overwritten. Photos upload only when `photo_path` is null.
- Attendance status and date are copied.
- Preferences and the latest workout log become a set template (up to 10 sets, default 12 reps or the exercise’s timed max). Weights convert into the plan unit. Bands store null weight.
- `computePersonalRecords` (`src/utils/personalRecords.ts`) picks one best completed set per exercise. That becomes one manual PR with note `Imported from this device’s GymTrack history`. Full session history is not copied into a cloud log table; there is no cloud workout-log table.
- Daily selections are not part of the legacy store.
- Verification re-reads cloud rows and fails the import if a profile, photo, attendance date, plan, or PR is missing. A status that differs from local counts as `keptCloudValues` (cloud wins). The marker is set only after verification.
- Preview counts come from `buildMigrationPlan` before any write.

## Domain modules

**Profiles.** `profileService.ts`, `ProfileModal`, `ProfilesPage`. Name ≤ 30, unique per account, gender `MALE | FEMALE | OTHER | PREFER_NOT_TO_SAY`, tracking start date not in the future. Delete cascades in the database; the app then deletes that profile’s storage folder.

**Attendance.** `attendanceService` + `useAttendanceTracker` + consistency components. Sundays cannot be marked. Future dates cannot be marked. Status `ATTENDED` (went) or `MISSED` (did not go); delete clears the day. Stats in `consistencyUtils.ts`: valid days are Mon–Sat from `trackingStartDate` through today. Unmarked valid days count against consistency. Sundays do not break the streak. Today unmarked does not break it. Calendar is 12 months, Monday-start week columns (`AttendanceCalendar`). Selected exercises show as a dot; the day modal lists them.

**Schedule.** `workoutSchedule.ts` is the built-in PPL split: Mon/Thu push, Tue/Fri pull, Wed/Sat legs, Sunday rest. Each profile can instead use a custom split in `profile_workout_plans` (`workoutPlanService`, `useWorkoutPlan`, `SplitEditor`). `resolveActiveSchedule` is the source for the dashboard and day pages. Switching back to PPL keeps the saved custom days.

**Shared splits (Phase 6, replaces the per-profile collection below).** One library per ACCOUNT in `account_workout_split_templates`; every profile of the account sees the same list (`useWorkoutPlan().accountWorkoutSplits`, sorted by creation). The ACTIVE choice stays per profile (`profile_workout_plans.plan_type` + `active_account_split_id`), so activating a split for one profile never changes another. `workoutSplitTemplateService.create / update / duplicate / remove` (`source_profile_id` = the creating profile), `workoutPlanService.activatePpl / activateWorkoutSplit(profileId, template)`. Editing a shared split changes it for every profile using it (their legacy mirror columns are refreshed); Duplicate makes an independent copy. Delete asks for confirmation, warns how many profiles use it, switches those profiles to PPL, then deletes. `resolveActiveSplit` returns `PPL`, `CUSTOM`, or `LEGACY_CUSTOM` (plan says CUSTOM but its split is missing — e.g. before the Phase 6 SQL). The selector shows "Name – Built-in / Custom" inline and "used by N" per split. Built-in PPL is labelled "PPL", cannot be deleted, can be duplicated.

**Three-level selection (Phase 6).** Each custom day stores `muscleGroupIds` (level 1, kept for older builds) and optional `muscleGroupSelections` (levels 2–3) inside `weekly_schedule`:
`{ muscleGroupId, regionSelectionMode: 'ALL' | 'CUSTOM', regions: [{ regionId, exerciseSelectionMode: 'ALL' | 'CUSTOM', exerciseIds }] }`.
Rules (`src/utils/workoutSelection.ts`, the only place they live): a selected group with no entry = ALL regions + ALL exercises; a region with no entry = ALL its exercises; CUSTOM stores exactly the chosen stable ids and an empty CUSTOM list means NONE; an unreadable mode falls back to ALL, never NONE. With `regionSelectionMode: 'ALL'`, `regions` only lists regions whose exercises were narrowed. Select All Regions resets the group to ALL; choosing every region / exercise individually collapses to ALL but keeps narrowed exercise lists elsewhere. Stored JSON is canonical (library order, ALL entries omitted). Exercises per region come from the library's explicit `targets` (`getExercisesForRegion`), never from secondary-muscle text. Legacy schedules (no selection fields) therefore show everything, exactly as before. `SplitEditor` renders groups and regions as accordions (collapsed by default) with Select All / Deselect All at both levels, per-group exercise search, and "n/N regions · n/N exercises" counts. Workout-day routes are guarded by the selection (`allowedExerciseIdsByRegion`): unselected regions / exercises are not listed and their URLs show "not found". The full library stays browsable at `#/profile/:id/library` (Overview shortcut and a link on each day page).

**Copy a day (Phase 7).** Each day in `SplitEditor` has **Copy From Another Day**: pick a source day, see "Monday → Thursday", and — if the destination already has a workout — a warning plus a **Replace Thursday** button (otherwise **Copy to Thursday**). `copyDayWorkout` (utils/workoutPlan.ts) deep-copies the whole day: workout name, rest flag, muscle groups and every `muscleGroupSelections` entry verbatim, so ALL stays ALL (never frozen into today's exercise ids), explicit empty CUSTOM lists stay empty, and missing selections stay missing (= ALL). The destination keeps its weekday, is replaced (never merged), the source and other days are untouched, a day cannot be copied onto itself. The copy lives in the editor draft until **Save split**.

**Form reference videos (Phase 7).** (The embeds and the preview described here are gone since 2026-12-25, see Videos below.) Exercise page: **Form** button next to **Target Muscles** → `…/exercise/:id/form` (day and library routes). `ExerciseFormVideosPage` lists every video of the active profile for that variation, with **Add Form Video**, and per video: platform icon (YouTube / Instagram / globe), title, readable URL, preview, **Open Video** (new tab, `rel="noopener noreferrer nofollow"`), Edit, Copy Link (Clipboard API with a fallback) and Delete (confirmation). `utils/formVideoLinks.ts` validates http(s) only (no `javascript:` / `data:`), auto-detects the platform (user can override), extracts YouTube ids from watch / youtu.be / shorts / embed / live and Instagram post / Reel codes. Previews: YouTube via the privacy embed `youtube-nocookie.com/embed/<id>?rel=0&autoplay=0` (sandboxed iframe, never autoplays); Instagram via its official `/embed/` page, loaded only when the user taps "Show Instagram preview"; everything else is a link card. Nothing is scraped and no HTML is injected. Storage: `formVideoService` → `profile_exercise_form_videos` (RLS via `owns_gym_profile`, Realtime, cascade on profile delete). The library's exercise id IS the stable variation id, so no separate variation column exists.

**Consistency + body weight (Phase 7).** `ConsistencySummary` shows two rows of three: Valid Gym Days, Went, Missed (selected month, `calculateRangeStats`) and Highest Streak, Current Streak, Consistency %. Highest Streak is the new `calculateLongestStreak` (same rules as `calculateCurrentStreak`: Sundays skipped, missed / unmarked break, today unmarked doesn't), the single implementation of the historical record (the leaderboard ranks by `calculateCurrentStreak` instead). The calendar header's visit count was replaced by an info button (`AttendanceColourInfo`) whose popover shows the unchanged legend (closes on ✕, Escape or outside click). The body-weight card no longer lists previous entries; it ends with **Weight Data** and **Monthly Statistics** buttons, opening `#/profile/:id/(overview|consistency)/weight-data` and `…/monthly-statistics` (Back returns to the opening screen). Weight Data is a Monday-first month calendar (`utils/weightCalendar.ts`): recorded dates are tinted with the theme and show the value (kg / lb from `useWeightUnitPreference`, a per-device display setting; weights stay stored in kg); tapping a past date opens the existing `WeightLogModal` (now with a start date and Delete + confirmation) — one entry per profile per date via the existing upsert. Monthly Statistics is the existing 12-month attendance breakdown (`MonthlyStatistics`, same maths) moved from a modal to a page; there were no separate monthly weight statistics to move.

**Custom colour (Phase 7).** Edit Profile → Colour theme shows the eight presets plus **Custom** (native colour input + HEX field, live preview, Cancel restores). `gym_profiles.custom_theme_color` stores the exact `#RRGGBB` (NULL = use `theme_key`); choosing a preset clears it. `utils/themeColor.ts` derives `--color-brand`, `--color-brand-hover`, `--color-brand-ink` and `--color-brand-rgb` from it, keeping hue / saturation and lightening only as much as needed for 4.5:1 contrast on GymTrack's dark surfaces, and picks dark or light button text by contrast (a hint says when the colour was lightened). `documentTheme` applies it to `<html data-theme="custom">` as inline variables; profile tiles get the same variables inline. The Profiles page itself stays neutral.

**Phase 9 (PWA, polish, accessibility).**
- *PWA:* `public/manifest.webmanifest` (relative `start_url` / `scope`), PNG icons in `public/icons/` (192, 512, maskable 512, apple-touch 180). `pwa/serviceWorker.ts` + a small plugin in `vite.config.ts` emit `dist/sw.js` with the exact built-file list and a version hash. The worker caches only same-origin GETs (app shell network-first with offline fallback, hashed assets cache-first); Supabase requests are never handled or cached. `src/lib/pwa.ts` registers it (production only), shows "Update available" (the new worker waits; Update switches only after in-flight saves finish — `src/lib/pendingWrites.ts` counts Supabase write requests via the client's `global.fetch`), and captures `beforeinstallprompt` for the Install button (Profile Overview → This device; iOS gets Share → Add to Home Screen guidance).
- *Offline:* the existing offline banner plus a short "back online" notice. **There is no offline write queue / IndexedDB layer**: while offline, saves fail with an error as before; the service worker only makes the app shell load offline.
- *Haptics* (`utils/haptics.ts`, Vibration API, per-device switch): primary buttons and tabs (global listener), attendance, completed sets, rest timer, quick actions. No-op on iOS / desktop.
- *Rest timer* (`utils/restTimer.ts` + `components/restTimer/*`): end-timestamp based (exact in background tabs), one timeout for completion, rAF only while the dialog is open, sessionStorage so a reload keeps it; presets, ±15 s, start / pause / resume / reset / done; completion announced to screen readers + haptic. Opened from the exercise page and the quick-action button.
- *Quick-action button* (`components/QuickActions.tsx`): contextual actions (rest timer on workout pages, Log today's data, Exercise library), hidden on Profiles / Today pages and while any dialog is open, above the bottom nav (beside the page column on desktop).
- *Exercise library:* search (name, equipment, muscles), muscle-group chips, category (machines / alternatives), favourites-only, Favourites and Recently viewed lists; favourites are synced (`profile_favorite_exercises`), recently viewed and filter choices are device-only. Star on the exercise page.
- *Summaries:* Profile Overview → Weekly / Monthly summary (`utils/progressSummary.ts`): attendance via `calculateRangeStats`, weight via `compareWeightPeriods`, logged exercises from daily selections; animated ring + 8-week / 6-month bars.
- *Animation intensity:* per profile (`gym_profiles.motion_preference`, Edit Profile → Animations) → `<html data-motion>`; device reduced-motion always wins over "Full".
- *Performance:* lazy-loaded pages (Overview, Today, Library, Form videos, Weight Data, Monthly Statistics, Migration); focus re-read throttled to 30 s (Realtime keeps data fresh).
- *Accessibility:* skip-to-content button, page-change announcements + tab titles, accessible names on every button (checked in the browser run), subtle text colour raised to ≥ 4.5:1.

**Phase 10 (navigation, layout, animations).**
- *Navigation:* the top header is gone. `BottomNav` is a floating pill with five tabs (Profiles, Weekly Plan, Consistency, Library, Profile Settings = picture + name, opening the `overview` route); a highlight pill glides between tabs (`--active-index`), can be dragged, and the bar can be swiped (`utils/navTabs.ts`). It is hidden on the Profiles page (no profile selected). The sync status and Log out sit at the right of the Leaderboard row. The Edit button on profile cards was removed (edit from Profile Settings); the streak chip sits right after the name.
- *Weekly plan:* the profile picture / name opens Profile Settings; the split dropdown shows only the split name, and Create Split is a full-width button inside the split dialog. Day page: one "Stretches" heading with Pre-Workout / Post-Workout. Muscle page: target regions beside the muscle image. Exercise list: category choice in the header beside the image.
- *Exercise page:* Today's Variation directly under the image (`belowFrame` slot of `ExerciseMediaViewer`); `InfoCarousel` (scroll-snap, depth effect, dots; Target muscles / PR (default) / Form videos); `CardStack` (one open card; Set Tracker open by default, then Steps, Mistakes, Details).
- *Library:* search behind a top-right button that expands (Escape closes and clears).
- *Consistency:* attendance Week / Month (default) / Year view; Went / Did Not Go beside Today on one row with a drawn check mark (`AnimatedCheck`); body weight Week / Month (default) / Year / Custom on one row with Log (short label on phones), chart replays its transition on range change.
- *Animations:* `AnimatedNumber` (odometer; digits drawn with CSS so text stays the real value), welcome wipe on open and when the connection returns (skipped when animations are off), page transitions, press effects, `SkeletonScreen` instead of spinners. All follow `data-motion` / reduced motion.
- *Optimistic updates:* attendance marks and favourites apply at once and roll back with an error toast if the save fails. **Still no offline queue / IndexedDB** (Section 11 of the audit, deferred).
- *Favicon:* black tile with a white dumbbell.
- *Glass theme (10b):* surfaces are translucent and tinted with the profile colour (`--color-surface*` via `color-mix`, opaque `-solid` tokens for overlapping layers), over a fixed ambient glow; floating layers (nav, dialogs, toasts) use a frosted `backdrop-filter`. `prefers-reduced-transparency` falls back to solid surfaces.
- *Split list (10b):* Edit / Duplicate / Delete are hidden behind each row and revealed by swiping left (`components/ui/SwipeRow.tsx`: follows the finger, rubber-band, snaps by position / flick speed, one row open, tap closes, first-open peek hint). Keyboard: Tab into a row opens it, Escape closes it.
- *Muscle page (10b):* target regions first, the muscle image below. Exercise list: no image beside Machines & Cable / Alternatives.
- *Attendance month view (10b):* full-width Monday-first calendar with dates (`AttendanceMonthGrid`); the week strip shows dates too.
- *Removed (10b):* the floating quick-action button (rest timer stays on the exercise page), the Profile Settings shortcuts (Weekly Plan / Consistency / Library are in the bottom nav) and metric-card reordering (no database change needed).

**Background gallery (Phase 8b).** `account_background_images` holds every uploaded background of the account with its uploading profile. Edit Background (profile card, or a split day inside the split editor) opens the gallery on **Choose / Replace Image**: groups "Uploaded by – <profile>" only for profiles that have uploaded something (acting profile open first when it has uploads, deleted-profile group last, one empty message when the account has no images), thumbnails, a selected mark, **Upload new image** (compressed, stored as the acting profile, auto-selected) and **Delete** only on the acting profile's own uploads, with a confirmation; since Phase 8c the uploader can delete an image even while it is used: the confirmation (thumbnail, uploader, where it is used) says every card using it returns to its default background; `delete_background_image()` resets all those cards / split days and removes the gallery row in one transaction, then the app deletes the Storage file (if that fails, `utils/pendingFileDeletes.ts` queues it and the gallery retries later), forgets its signed URL and resets the cards locally at once. Unsaved split-editor drafts using the image are dropped too. Selecting reuses the stored path, so nothing is uploaded again; removing or replacing a background never deletes the image. Database: `delete_background_image()` checks uploader + references; storage update / delete policies refuse gallery and in-use files; card / split rows may only reference gallery images. The settings summary ("Background: custom image · dim … · zoom …") appears only inside Edit Background. The split editor shows seven collapsed days (one open at a time, drafts kept); Copy Background was removed (pick the same gallery image instead); Copy Workouts is unchanged. Day cards show only the day and workout name at the bottom-left (Today badge top-right, no icon, no muscle groups). On the Consistency page the Weight Data button spans the full width.

**Split backgrounds (Phase 8).** Weekday backgrounds belong to the shared split: `account_split_day_backgrounds` (split + weekday, path, dim, blur, zoom, position; RLS = split owner, path inside the caller's folder). The split editor keeps them as drafts (`utils/splitBackgrounds.ts`): an image is either a stored path (reused, never re-uploaded) or a newly chosen blob (uploaded once on Save even if several days use it, to `<user>/splits/backgrounds/`). `planBackgroundChanges` decides uploads / upserts / deletes; files are deleted only when no split day, profile card or avatar still references them (`services/cloud/imageReferences.ts`), including after deleting a split or a profile. Duplicating a split (chooser or the list's copy icon) copies the rows with the same paths. Built-in PPL has no backgrounds (duplicate it to customise). Phase 7 weekday rows in `profile_card_backgrounds` were copied to each profile's active / remembered split by the migration and are no longer read.

**Shared form videos (Phase 8).** `exercise_form_videos` (exercise variation id, name, URL, platform, `created_by`): RLS lets every signed-in account read and add, and only the creator edit / delete (the UI hides Edit / Delete on others' videos and asks for confirmation with a global warning on your own). Hiding is private and per profile (`profile_hidden_form_videos`, `owns_gym_profile`); Hidden Videos lists and restores them. One copy per variation + URL. The Phase 7 per-profile table is kept but unused.

**Image caching (Phase 8).** Profile pictures and backgrounds are private, so they are shown through signed URLs. Signed URLs now live 24 h and are reused until less than 2 h remain (`utils/signedUrlCache.ts`): they are kept per user id in localStorage, only for paths inside that user's own folder, and cleared on sign-out. Reusing the same URL lets the browser's HTTP cache serve the image on later visits; uploads are sent with `Cache-Control: max-age=31536000` because files are immutable (every upload is a new path, so a replaced image is never served stale). No service worker is used.

**Card backgrounds (Phase 7).** Optional photo behind each profile tile (Edit Profile → Card background → **Customize Card Background**) and behind each weekday card of a profile's weekly plan (Day page → **Customize Card Background**). Stored per **profile + card** in `profile_card_backgrounds` (`card_key` = `profile` or `monday`…`sunday`), not in the shared split JSON — so Monday never changes Thursday, other profiles are unaffected, backgrounds survive switching splits, and **Copy From Another Day never touches backgrounds** (it only copies workout name + selections). The profile picture is separate and unchanged. Rendering (`CardBackgroundLayers`): an isolated card with three layers — (1) the image (`background-size: cover`, focal point → `background-position`, blur applied to this layer only, slightly scaled so blurred edges don't show), (2) a black overlay whose opacity is the dim %, (3) the unchanged card content, which gets white text with a soft shadow and darker chips while a background is set. No background = no extra markup or classes, so the existing design is untouched. Editor (`CardBackgroundEditor`): upload (JPG / PNG / WebP up to 20 MB; resized to ≤ 1600 px and re-encoded as WebP/JPEG under 950 KB in the browser), live preview of the real card, Dim 0–90 % (default 45), Blur 0–20 px (default 0), Position ↔ / ↕ 0–100 % (default 50), status messages while preparing / uploading, Save, Cancel (nothing is uploaded before Save, so the saved image and settings stay) and Remove Background (with confirmation). Files live in the existing private `gym-profile-photos` bucket at `<user>/<profile>/backgrounds/<card>-<time>.<ext>` and are shown through the same short-lived signed URLs as avatars. Replacing or removing deletes the old file only if no other card or avatar still references it; deleting a profile also deletes its `backgrounds/` folder (the profile-delete cleanup now lists that sub-folder too).

**Leaderboard (Phase 7).** `ProfileLeaderboard` above the Profiles grid: one horizontally scrolling row of avatar + ordinal rank + **current ongoing streak** 🔥 (0 when there is none). `rankByCurrentStreak` uses competition ranking (12, 12, 8, 5 → 1st, 1st, 3rd, 4th; ties keep profile order); a broken streak drops a profile immediately. Highest Streak is not used here — it stays the historical record on the Consistency page; every first-place profile with a streak above zero gets a crown. Values come from `useProfileStreaks` (attendance slice + `calculateCurrentStreak`, the same calculation as the Current Streak stat), so they update with Realtime attendance / profile changes and only include the signed-in account's profiles.

**Profile themes (Phase 6).** `gym_profiles.theme_key` (lime, blue, purple, crimson, amber, teal, rose, slate; default lime). Colour VALUES exist only in the "Profile themes" block of `index.css` (`[data-theme='…']` sets `--color-brand`, `--color-brand-hover`, `--color-brand-ink`, `--color-brand-rgb`); every former hard-coded lime / green accent now uses those tokens (buttons, focus, selected states, anatomy highlight, heatmap "went", attendance toggles, sync pill, chart line, stat icons, today's card). `constants/profileThemes.ts` holds keys / labels; `services/documentTheme.ts` sets `<html data-theme>` from the open profile (none on the Profiles page) plus a preview layer for Edit Profile (cleared on Save / Cancel). Profile tiles carry their own `data-theme` for a subtle accent only. Day cards are neutral; only today's card (local date via `useToday`) is highlighted in the theme colour.

**Profile PIN lock (Phase 6).** Optional, per profile. Server side (`supabase/migrations/20261109_…`): bcrypt via pgcrypto `crypt(pin, gen_salt('bf', 10))` in `profile_pin_security` (no API grants, not in Realtime, never in profile rows). SECURITY DEFINER functions with `search_path` pinned and `owns_gym_profile` checks: `list_locked_profiles()`, `verify_profile_pin`, `set_profile_pin` (current PIN required to change), `remove_profile_pin` (current PIN required), `reset_profile_pin_after_reauth` (Forgot PIN: allowed only if the JWT `amr` shows a sign-in within the last 10 minutes; the app first re-checks the account password with `signInWithPassword`; the old PIN is never revealed). Lockout: 5 wrong PINs in a row → locked 1, 2, 4 … up to 60 minutes, counters reset on success; enforced in the database, so refreshing cannot bypass it. Client: `profilePinService`, `useProfileLocks`, `ProfilePinGatePage` (shown instead of every screen of a locked profile), `ProfileLockSettings` in Edit Profile. Lock state loads together with the data so a locked profile never flashes open. Unlocked profile ids (never PINs) are kept per tab in `sessionStorage` and cleared on logout.

**Saved splits (Phase 5, superseded).** Each profile has its own collection of saved splits (`workoutSplitTemplateService` create / update / duplicate / remove) and one active choice (`workoutPlanService.activatePpl` / `activateTemplate`). `resolveActiveSplit(plan, templates)` returns `PPL`, `CUSTOM` or `LEGACY_CUSTOM` (pre-migration), and `activeSplitDays` feeds the dashboard and day pages. UI: `WorkoutSplitSelector` ("[split ▼] [+ Create Split]"; list with type, active badge, Edit / Duplicate / Delete with in-dialog confirmation) and `SplitEditor` (create / edit all seven days, rest toggle, several groups per day). A new split is activated when created. Deleting the active split switches to PPL first. Switching never changes saved splits. Names are unique per profile, checked in the app and by a unique index. PPL ("Push Pull Legs") is built in, can be duplicated, never deleted.

**Profile Overview.** `ProfileOverviewPage`: picture, name, gender, age | height, BMI, latest weight; stats (this month's consistency, current streak, this month's visits, latest weight) from `consistencyUtils`; the reused `BodyWeightSection`; shortcuts to Weekly Plan and Consistency Tracker; Switch Profile (to `#/`, session kept) and Logout Account (confirmation, then `AuthProvider.signOut`: stops sync and Realtime, clears the remembered profile and route, signs out). Edit Profile (corner pencil) has age, height, a weight field (saved as today's `body_weight_entries` row only when changed) and a live BMI (`calculateBmi`, never stored), plus a Danger zone with Delete Profile and a confirmation step.

**Phase 6 UI.** Header: logo, "GymTrack", "App built by Biswanth CH" (`constants/maker.ts`) on the left; sync status (icon only on phones), signed-in email (≥ 640px), import, Logout Account and the profile name on the right; the landing hero was removed so "Your Profiles" follows the header. Profile tiles: "N 🔥" streak top-left (`useProfileStreaks`, same `calculateCurrentStreak` as the tracker), pencil top-right, lock icon before the name when PIN-locked, theme accent. Every streak uses `formatStreak` ("5 🔥"). Overview: picture left, name + gender and Age / Height / Weight / BMI on the right (two per row, one per row ≤ 440px). Weekly plan: smaller heading, larger "Eeroju Gym ki ellava?", training / rest day count removed. Weight graph X axis (`utils/weightAxis.ts`): weekday over date for 1–14 days, "Wk n" + start date for 15–90 days (Last Month), months for longer ranges; ≤ 7 labels; every point is placed at its real date.

**Navigation.** `AppHeader` (sticky) shows the brand and, on profile screens, the active profile name with ▼ (no picture); it opens Profile Overview. `BottomNav` (Profiles / Weekly Plan / Consistency) is kept. On the weekly plan, "Eeroju Gym ki ellava?" (✓ / ✕ / ○, `CompactAttendance`) sits on the same row as the profile name and gender; the large Consistency Tracker button was removed (Overview links to it).

**Day details.** Workout name + "Today", the day name, the assigned groups as text (`Chest • Triceps • Shoulders`), two collapsed stretch toggles (one open at a time), then "Choose Muscle Group" cards. Everything is derived from `day.muscleGroupIds`, so any custom split works. Muscle group pages show only the name, diagram and regions; region pages keep the anatomical name and the short emphasis line. Custom (GymTrack) illustrations have no caption; RepDB images keep their required credit link.

**Muscles.** `muscleGroups.ts`. Eight groups, 27 regions: chest 3, shoulders 3, triceps 3, biceps 3 (includes brachialis), back 4, forearms 3, legs 5 (includes adductors), abs 3. Diagrams: `MuscleAnatomyDiagram.tsx`.

**Library.** `exerciseLibrary.ts` — **139** exercises (53 `MACHINE`, 86 `ALTERNATIVE`). Equipment ids must exist in `gymEquipment.ts` (25 pieces: machines incl. the Phase 7 Plate-Loaded Back Machine, cable station, Smith, assisted pull-up/dip, benches incl. the Phase 7 Roman Chair, dumbbells, barbell, EZ bar, bands, bodyweight, treadmill, cycle). Machines reserved for the Machines section have `allowedInAlternatives: false`. `constants/exerciseLibrary.test.ts` enforces these rules. Load types: weighted (default), 15 bodyweight, 3 assisted, 5 band. Three exercises are timed (`SECONDS`). Difficulty defaults to beginner (29 intermediate, 1 advanced).

**Phase 7 exercises.** Grip choices follow the existing convention: each grip is its own exercise (= selectable variation with its own id, PRs, set plan and form videos), not a separate equipment record. `roman-chair-back-extension` (Alternatives, Back → Lower Back, primary erector spinae, secondary glutes / hamstrings, RepDB `back-extension`; the note says the lower back is emphasised, not isolated, and the mistakes warn against lumbar hyperextension). On the `plate-loaded-back-machine` (Machines): `plate-loaded-cross-lat-pulldown-overhand-grip` and `…-neutral-grip` (Lats; RepDB `lat-pulldown` shown as a close variant with an image note) and `plate-loaded-t-bar-row-wide-grip` (Mid Back) / `…-short-grip` (Lats + Mid Back) (RepDB `t-bar-row`, close variant). Both RepDB ids were checked against the free `exercises.json`. The cross-pulldown grip names (overhand / neutral) are an assumption about the machine — rename the two `name` fields if your handles differ (ids can stay or be renamed before any data exists). Recommended sets default to 3.

**Media.** `exerciseMedia.ts`. RepDB stills from `https://exercise-dataset.com/images/flat/<id>-start|peak|main.webp` (needs network). Custom SVGs are relative `exercise-images/custom/…` (16 exercises). `animationUrl` exists on the type; none are bundled. Attribution: `REPDB_ATTRIBUTION`.

**Stretches.** `stretches.ts` holds 37 stretches. `stretchPlan.ts` maps each muscle group to warm-ups and cooldowns. `DayDetailsPage` keeps those lists collapsed behind Pre-Workout and Post-Workout buttons and shows each shared stretch once. Rest days use `REST_DAY_RECOVERY`. `StretchSection` still renders the cards and the RepDB credit.

**Set tracker.** `SetTracker.tsx`. Default plan 3 × 12 (timed exercises use the recommended max seconds). Unit toggle converts from the original typed value (`workoutUtils.convertWeight`, 6 decimal places). Save is explicit (`exercise_set_templates`). Checkboxes are per local date only. Phase 5: focusing a weight or reps input offers "Apply Weight to All Sets" / "Apply Reps to All Sets" (`utils/setPlanDraft.ts`). It changes only the draft (ids, ticks and PRs untouched; KG/LB stays exact via the copied `weightSource`); the user still taps Save Set Plan.

**PRs.** Manual, one per profile + exercise. `prUtils.beatsRecord` suggests an update when a completed set ranks higher (Epley 1RM for weighted reps, least assistance, then added load, then reps/time). Accepting writes `exercise_personal_records`. The Phase 2 helper `personalRecords.ts` still derives a best set from **local** logs for migration only.

**Today’s variation.** `TodayVariationToggle` → `daily_exercise_selections`. Multiple exercises per date. Removing one date does not affect other dates.

## Environment

Expected variables (publishable only; Vite inlines `VITE_*` into `dist/` and therefore `docs/`):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

`.env.local` exists on this machine and is not tracked. `.gitignore` excludes `.env`, `.env.*`, and `node_modules/`. `.env.example` has empty placeholders. Never add a secret or service-role key under a `VITE_` name.

## Build and deploy

```bash
npm install
npm run build    # tsc --noEmit && vite build → dist/
```

`vite.config.ts` sets `base: './'` and splits `react`, `supabase`, and `icons` chunks.

Deploy (manual, no GitHub Action): delete stale `docs/assets/`, copy `dist/index.html`, `dist/favicon.svg`, `dist/assets/`, and `dist/exercise-images/` into `docs/`, commit, push `main`. Pages serves `/docs`.

Dev: `npm run dev` (Vite default `http://localhost:5173/`). Preview: `npm run preview`. Tests: `npm test`.

Hash routes are unchanged apart from the new `/overview`. The sticky header shows the active profile name top-right. A fixed bottom bar (`BottomNav`) jumps to Profiles, the last profile’s weekly plan, or that profile’s consistency tracker. It is hidden on auth and migration screens. The last profile id is `gymtrack-last-profile-id` in `sessionStorage`.

## Tests

`npm test` runs Vitest (`vitest.config.ts`) on `src/**/*.test.ts`: workout-plan and multi-split resolution, split names / duplicates, stretch mapping for all eight groups, body-weight comparisons, Set Tracker bulk apply, age / height / BMI parsing, the overview route and password-recovery URL parsing (37 tests). `npm run build` typechecks and builds.

Card backgrounds add `utils/cardBackground.test.ts` (settings limits, layer styles — blur only on the image — storage paths matching the database policy, row mapping, resize maths, copy-day independence): 103 unit tests in total at the time. A throw-away browser suite with a mocked Supabase Storage (real 2400×1600 PNG uploaded through the file input) passed 49 checks: cancel uploads nothing, save + persistence after refresh, compression under 1 MB, independent profiles and weekdays, copy-day keeps backgrounds, replace deletes the old file, remove with confirmation, sharp text over blurred images, no overflow at 375 / 390 / 430 / 1280 px. The Phase 7 PGlite run now has 39 checks (backgrounds + storage ownership).

Phase 7 adds `constants/exerciseLibrary.test.ts` (library integrity + the new exercises) and `utils/phase7.test.ts` (day copy semantics, form-video URL parsing / embeds, custom colour contrast, highest streak, current-streak leaderboard ranking (ties, zero streaks, attendance-driven re-ranking), weight calendar, routes): 93 tests in total. Throw-away (not in the tree) Phase 7 checks: Playwright-core in Edge against the production build with a mocked Supabase API (125 checks at 375 / 390 / 430 / 1280 px + 12 regression checks for shared splits, Set Tracker, PIN, logout and expired reset links) and PGlite with pgcrypto running `schema.sql` (fresh, twice) and the Phase 7 migration twice on a Phase 6 project with data (25 checks). None ran against the real Supabase project.

Phase 6 adds `workoutSelection.test.ts` (three-level defaults, Select / Deselect All, explicit empty CUSTOM, save → reopen, legacy = ALL, library mapping validation) and `phase6Misc.test.ts` (weight axis, PIN result mapping, themes, streak format, library routes): 64 tests in total. Throw-away (not in the tree) Phase 6 checks: Playwright-core in Edge against the production build with a mocked Supabase API and mocked PIN RPCs (149 checks at 375 / 390 / 430 / 1280 px), plus the Phase 5 recovery checks (19), and PGlite with pgcrypto running `schema.sql` + the Phase 6 migration on simulated Phase 5 and Phase 4 projects (62 checks: copy and ids, idempotence and no resurrection, cross-account RLS, ownership trigger, bcrypt hashing, lockout escalation, re-auth reset, Realtime). None of them ran against the real Supabase project.

Phase 5 was also checked with two throw-away scripts that are not in this tree (no new dependencies were added): a Playwright-core run in Microsoft Edge against the production build with a mocked Supabase API (135 checks at 375 / 390 / 430 / 1280 px: layout and overflow, splits, day page, set tracker, profile edit / delete / overview, logout, and the full recovery flow), and a PGlite run of `schema.sql` plus the Phase 5 migration (28 checks: idempotence, data migration, constraints, RLS isolation, cascade, Realtime). Neither ran against the real Supabase project.

## Conventions

Strict TypeScript (`noUnusedLocals`, `noUnusedParameters`). Avoid `any`. Keep Supabase calls in `src/services/cloud`. Map rows in `rows.ts`. Surface failures with `CloudError` / toasts; do not ignore failed writes. Reuse design classes in `index.css` (mobile-first, 44px targets, `prefers-reduced-motion`). Constants live next to the existing schedule, equipment, and library files.

## Known limitations

- No offline queue. Failed writes must be retried by the user.
- RepDB images need internet. Custom SVGs are on the site.
- No exercise GIF/video assets (`animationUrl` unused).
- Supabase free projects can pause after inactivity (platform limit, not an app flag).
- Daily set checkboxes are not a history log. The client only loads yesterday and today.
- Auth email uses Supabase’s built-in sender unless custom SMTP is configured (`SUPABASE_SETUP.md` §7). Confirmation links must open in the same browser (PKCE).
- Legacy workout sessions are not stored as cloud logs; only a derived PR and a set template survive import.
- Unit tests live in the repo; the browser and PGlite scripts used for Phase 5/6 verification are not committed.
- The profile PIN is a privacy lock inside an already signed-in account. The account owner can still read that profile's rows through the API with their own session; it does not protect data from the account owner.
- Unlocked profiles are remembered per browser tab (`sessionStorage`, ids only), so a refresh of the same tab stays unlocked; a new tab or browser session asks again.
- Lock state reaches other devices when the profile row's Realtime event arrives (PIN changes bump `gym_profiles.updated_at`).
- Shared splits migrated from several profiles may contain duplicate names; they are kept on purpose (no silent merge). New names must be unique.
- `.gitignore` excludes `.env`, `.env.*`, and `node_modules/`. `.env.example` has empty placeholders.

Phase 8 adds `utils/phase8.test.ts` (picture visibility mapping, zoom limits and layer styles, split-background copy / duplicate / save planning, ALL / CUSTOM / empty selections on Copy Workouts and duplicates, Today headings and status button, local-date weight lookup, signed-URL reuse / expiry / isolation, shared video hiding and warnings, Today route): 130 unit tests in total at the time. Throw-away (not in the tree) Phase 8 checks: a Playwright-core run in Edge against the production build with a mocked Supabase API and Storage (147 checks at 375 / 390 / 430 / 1280 px), the earlier regression set (12 checks), and PGlite runs of the Phase 8 migration (57 checks) and the Phase 7 migration (39 checks). None ran against the real Supabase project.

Phase 8b updates `utils/phase8.test.ts` (gallery paths, reference reuse without uploads, removal never releases images, gallery grouping incl. duplicates and deleted profiles, uploader-only delete rule, gallery row mapping, editor-only settings summary): 137 unit tests in total (Phase 8c adds the retry-queue tests). Throw-away browser run (mocked Supabase REST / RPC / Storage mirroring the 8b rules): 173 checks at 375 / 390 / 430 / 1280 px, plus the 12-check regression set; PGlite: Phase 8b 37, Phase 8 57, Phase 7 39 checks. None against the real project.

Phase 8c: PGlite 24 checks for the new delete function; browser run with a mocked Supabase mirroring it (including simulated database and storage failures): 187 checks, plus the 12-check regression set. None against the real project.

Phase 9 adds `utils/phase9.test.ts` (service-worker build, pending-write detection, rest timer, motion levels, library filters, recently viewed, summaries, quick actions): 153 unit tests in total. PGlite: Phase 9 migration 15 checks. Browser run against the production build with a mocked Supabase API (manifest, service worker, offline shell, back-online notice, update waiting for an in-flight save, simulated install prompt, haptics, rest timer with a controlled clock, library, summaries, motion, accessibility names, layouts at 375 / 390 / 430 / 1280 px). The earlier Phase 8 browser and SQL scripts were lost when the scratch folder was cleared and were not re-run. None against the real project.

Phase 10 adds `utils/phase10.test.ts` (nav tabs and swipe targets, odometer parts, week dates, month calendar layout): 160 unit tests in total. No database change in Phase 10. Browser runs against the production build with a mocked Supabase API: Phase 10 checks (navigation, pill drag / swipe, layouts, carousel, card stack, library search, attendance week / month calendar / year, weight ranges, optimistic save and rollback, odometer, check mark, skeletons, welcome wipe, motion off, no overflow at 375 / 390 / 430 / 1280 px), Phase 10b checks (glass surfaces, swipe rows with mouse, touch and keyboard, muscle layout) and the Phase 9 run again. PGlite: Phase 9 migration re-run on the schema. None against the real project.

## Liquid Glass revamp

`src/styles/liquid-glass.css` (imported after `index.css` in `main.tsx`) restyles the existing classes with an iOS "Liquid Glass" look: tinted see-through content glass (no blur on scrolling lists), real frosted blur only on floating layers (tab bar, sheets, toasts, menus), capsule controls, SF Pro on Apple devices, and a slowly drifting theme-coloured backdrop (`components/ui/LiquidBackdrop.tsx`, transform-only animation). Motion: spring curves (`linear()` with cubic-bezier fallback), push / pop / tab page transitions (`utils/routeMotion.ts` decides the direction from route depth; `data-direction` on `.page-transition`), staggered content, sheets that rise and sink (`Modal` keeps the sheet for 220 ms after closing), a droplet-stretch tab pill (`BottomNav` `is-moving`), a tab bar that shrinks while scrolling down, and a light spot under the finger (`hooks/useLiquidInteractions.ts`). The profile motion setting, `prefers-reduced-motion` and `prefers-reduced-transparency` turn the effects down or off. The Inter web font now loads without blocking first paint.

### Round 2: improvements list, ink intro, gestures

- Tabs are now Profiles / Plan / Track / Exercises / Profile. The nav pill follows the finger while dragging and selects the tab under it on release (`pillOffsetAt`, `nearestTabForOffset` in `src/utils/navTabs.ts`).
- Landing: `src/components/ui/InkIntro.tsx` (timings in `src/utils/inkIntro.ts`) spreads dark liquid ink over the screen with an SVG goo filter, then retracts to reveal the app. Reduced motion gets a fade; motion off skips it.
- Card opening: `src/utils/heroTransition.ts` morphs the tapped card into the next page with the View Transitions API (only with full motion and browser support).
- Gestures (`src/hooks/useGestures.ts`): left-edge swipe back, press and hold to lift a card. Sheets in `Modal.tsx` drag down to close.
- Profile page is a compact header plus grouped settings rows; Edit profile is split into Details / Body / Look steps. Track shows a consistency ring summary.
- Tab roots no longer show back buttons.

### Round 3: rest timer island, log-today effects, Track card

- `src/components/restTimer/RestTimerIsland.tsx`: when the rest timer runs, the card shrinks into a black pill at the top (like a dynamic island) about a second after Start, and again after 4 s without a touch when reopened. Tap or hold the pill to open it.
- The exercise page header has a PR button beside Rest timer (opens the PR editor).
- `src/utils/celebrate.ts`: confetti burst for "Went to gym", falling rose petals for "Did not go". Skipped when animations are off or reduced.
- Track: "Today" logging, the week/month numbers, the bar chart and Monthly statistics now sit in one card (`ProgressSummary`); the second ring and repeated missed/workout-day numbers were removed.

### Round 4: shared Profiles section, Track tiles, stopwatch

- With no profile open (`HubRoute` in `types/gym.ts`, `isHubRoute` in `utils/navTabs.ts`) the app is in the shared section: `html[data-section='hub']` switches to a black ink look and the bottom bar shows Profiles / Leaderboard / Exercises / Timer.
  - `#/leaderboard` → `pages/LeaderboardPage.tsx` (podium + ranked list by streak, best streak or this month; data from `useProfileStreaks`).
  - `#/exercises[/<id>]` → `ExerciseLibraryPage` with `shared` (no favourites or recents) and `pages/SharedExercisePage.tsx` (read-only).
  - `#/timer` → `pages/SharedTimerPage.tsx`: rest timer and a stopwatch with laps (`utils/stopwatch.ts`, in memory only).
- The Profiles page top shows the GymTrack mark and only the streak leader(s); tapping it opens the Leaderboard.
- The rest timer can be dismissed from the island (×) or the card ("Dismiss timer").
- Track: the ring shows only the percentage; Attended / Missed / Streak are three matching tiles. "Today" shows the date without the year.
- Opening a profile (from Profiles or the Leaderboard) calls `floodToPage` in `components/ui/InkIntro.tsx`: glossy dark ink wells up under the finger and floods the screen (`FLOOD_TIMING`), the page switches underneath, then the ink drains and the Plan page arrives piece by piece (`html[data-ink='flood']`). Full motion only; otherwise it opens straight away.
- Edit profile is a full page now (`#/profile/<id>/overview/edit`, `pages/EditProfilePage.tsx`). `Modal` has a `placement="page"` mode that renders the same content inline with a back button.
- App icon: `public/favicon.svg` and `public/icons/*.png` are the Profiles-page mark (white dumbbell on a glossy black tile). Theme colour is black.
- Day cards without a photo get a matte two-tone colour from the profile theme (`.day-card:not(.has-card-background)`, second tone turns round the colour wheel per weekday via `data-day`; rest days are quieter).
- Edit profile → Look: colour circles only (names kept for screen readers) in a wrapping grid, with the custom colour as the last circle (+).

### Bottom nav: no content behind or under the bar
- `.bottom-nav::before` paints a solid `var(--color-bg)` band (with a 28px fade above) under the floating bar, so scrolled content fades out before it reaches the nav.
- `.bottom-nav__inner` is now near-opaque: the page background mixed with a hint of the brand tint, plus blur. Applies to both the profile nav and the Profiles hub nav.

### Create / Edit split as a full page
- `SplitEditor` takes `presentation: 'dialog' | 'page'`; ProfileDashboard renders it as its own page (back button "Plan") instead of the Plan screen while it is open, and scrolls to the top on open/close.
- Each day is a glass card (one open at a time). Save / Cancel stay sticky above the bottom bar.
- "Copy from" is a grid of day chips (day + workout name) instead of a dropdown.
- Each open day starts with one row of three matching tiles: Rest day (toggle), Copy day, Background. Workout name and muscle chips follow, with even spacing.

### Improvements list: last items
- Set rows: tap a weight or reps box and a − / + stepper appears under the table (`stepDraftValue`, `stepSizeFor` in `utils/setPlanDraft.ts`: 2.5 kg / 5 lb, 1 rep, 5 s; reps never below 1, weight never below 0), next to "Apply … to all sets".
- Pull down to refresh: `components/ui/PullToRefresh.tsx` (tuning in `utils/pullToRefresh.ts`) calls `cloudStore.refreshAll()` when you pull down from the top of any page. Not while a pop-up is open, in an input, or in a list that is scrolled. `overscroll-behavior-y: contain` stops the browser's own reload.
- Loading: the exercise library data is its own cached chunk (`exercise-library-*.js`, see `vite.config.ts`), the split editor loads only when opened, and long exercise lists use `content-visibility: auto` so rows off screen aren't drawn.

### Leaderboard ranking, refresh colour, loading screens
- Ranking is dense now (`rankByValue`, `rankByCurrentStreak`): ties share a place and the next score takes the very next place (2, 2, 0 → 1st, 1st, 2nd).
- The pull-to-refresh button is black glass with a white arrow in every section.
- (Replaced on 2026-12-23, see One look.) Loading screens no longer showed placeholder blocks. `main.tsx` sets `data-section='hub'` before the first paint on shared routes, and `html[data-booting]` keeps the start-up screen plain black (no theme glow) until the data has loaded (`Loading` in `App.tsx` removes it).
- Leaderboard landing: podium bars rise one after another (3rd, 2nd, 1st) with names popping up on them and the place label fading in, then the cards below drop in one by one (`--i` stagger, `--lead` waits for the podium), each card's bar fills after it lands, and the month totals drop in last. Replays when you switch Streak / Best / This month. Off with reduced or no motion.
- Leaderboard has a fourth option, Year: gym days from 1 January to today (`yearVisits` / `yearPercentage` in `useProfileStreaks`), with the totals cards switching to "this year". "This month" is now labelled "Month" so four options fit.
- Leaderboard animations are slower (podium bars 1.5 s, staggered 0.3 s; cards drop 1.1 s, 0.2 s apart; bars fill 1.5 s; numbers on the podium and the cards roll up over 1.8 s as they appear).
- Edit profile → Look: the custom colour circle opens a colour wheel (`components/ui/ColorWheel.tsx`, maths in `utils/colorWheel.ts`): drag for hue and strength, slider for brightness (never fully black), HEX box below. The theme previews live while you drag.
- Exercises tab: the muscle-group pills and the Favourites pill were removed. Only one full-width All / Machines / Alternatives switch and the search button remain (old saved muscle / favourites filters are ignored). Favourites and Recent still show as sections on the page.
- Exercises tab: "Recently viewed" was removed. Favourites is a single card that opens a full page (`#/profile/<id>/library/favorites`, route `library-favorites`, back to Exercises) listing the favourite exercises with their stars.
- Exercises tab top bar (`components/workout/LibraryFilterBar.tsx`): three filters, Muscle (All), Equipment (All; or any machine, any alternative, or one piece of gym equipment via `equipmentId` in `utils/libraryFilters.ts`) and Favourites (off). Muscle and Equipment open a short bottom sheet of choices. Filters start on the defaults every visit (no longer remembered). The favourites card was removed in favour of the toggle; the `#/…/library/favorites` page still works if opened directly.
- Exercise list rows (filter / search results, favourites, shared Exercises) show the exercise picture on the left (same image as the region pages, `getExerciseImages`), with a dumbbell icon if the picture can't load.

### Performance pass (smooth at 60 Hz / low power mode)
- Opening a profile: `zoomIntoPage` (in `components/ui/InkIntro.tsx`) sets `html[data-enter='zoom']` and the new page zooms in from 90% (420 ms, transform + opacity). The ink flood was removed.
- Landing: no more SVG goo filter or per-frame drawing. One black ink layer with the mark; it lifts away by fading and swelling (1.18 s, transform + opacity only). It no longer replays when the connection comes back. `utils/inkIntro.ts` is kept only for its tests.
- No live blur while pages move: the bottom bar is solid (no backdrop-filter), the status-bar shade and the press-and-hold dim are plain tints, the background glow no longer drifts, floating glass blur is lighter (18 px).
- Page slides are 320 ms; the nav pill squash is 360 ms and promoted to its own layer.
- `useLiquidInteractions` only writes `data-scrolled` / `data-scroll-dir` on <html> when they change (every write restyled the whole page), and reads the page height only when needed.
- Leaderboard pace in between the first and the slow version: podium bars 1 s, cards 0.75 s and 0.12 s apart, bars 0.9 s, numbers 1.1 s.

### One transition everywhere
- Every page change uses the tab cross-fade (`lg-tab-in`, 320 ms). The card-to-page morph (View Transitions) is no longer triggered (`useHashRoute` applies routes directly) and opening a profile no longer zooms; they doubled up with the page animation and looked like a shake.
- Plan's day cards, month and stat grids drop in like the Profiles cards (`lg-card-drop`).
- Plan fills the screen: `.plan-page` is a full-height column and the week grid rows share the free space (min 120 px each).
- Leaderboard is quicker again (podium 0.68 s, cards 70 ms apart).
- Gym-day confetti lasts about 2–3 s (was 1.3–2 s). "Today I'm Doing This Variation" also bursts confetti when you add it.
- `package.json` has `build:pages` (builds into `docs/` for GitHub Pages).

## Batch: drag switches, hierarchical Back, profile/day cards (2026-12-19)
- `components/ui/DragSegmented.tsx`: segmented switch with a draggable glass pill (same drag logic as BottomNav). Used for Leaderboard metrics and Timer modes. Pills use `--bounce` easing; after a released drag they glide home with `.is-settling` (1100ms `--glide`, ~4% overshoot). The class is added to the DOM before the inline transform is cleared; otherwise the drag-time transition (none on transform) made the pill jump..
- Timer tab: description removed; Start/Pause buttons centred.
- Variation carousel: PR Edit and Open form videos buttons are `.card-bottom-action`, bottom centre.
- `ImageCredit` now renders nothing (RepDB caption hidden by request).
- Back follows the hierarchy: `utils/routeParent.ts` (`parentRoute`, `isParentOf`). `useHashRoute` keeps two history entries [parent, current] with pushState/replaceState, so the phone's Back and the swipe always land on the parent. Tabs (Plan, Track, Exercises, Profile, hub tabs) go to Profiles.
- Swipe back slides + fades + scales; the parent dissolves in via `html[data-enter='dissolve']` (also on the phone's Back) and card drop animations are skipped.
- Stretch sections: spacing under title and intro.
- Profile cards: no avatar. Background = card background, else profile photo, else a big initial on the theme colour. "Hide picture on card" option removed.
- Plan day cards without a photo: single tinted theme colour, centred day + workout, Today brighter.
- BMI chip (Profile) and the BMI readout in Edit profile are coloured by band via `data-bmi`: underweight blue, normal green, overweight amber, obese red.
- Height can be typed in cm or ft + in (toggle in Edit profile, Body step); saved in cm. The profile chip shows both ("175 cm · 5′ 9″"). Helpers in `utils/profileDetails.ts`, tests in `utils/heightUnits.test.ts`.
- Rest timer presets are 1, 1.5, 2, 2.5 and 3 min. When idle, one seconds ruler (step 5 s, up to 15 min; labels 0s, 30s, 1:00…) sets the length, read out as "1 min 20 sec" (`durationWords`). `components/ui/TickRuler.tsx` is pointer-driven (drag, momentum, snap) and only draws the ~27 ticks near the pointer; a native scroll ruler with 181 ticks failed to paint in Chrome. ±15 s stays while running or paused.
- Haptics: Android uses the Vibration API; iPhone (iOS 18+) uses a hidden native switch toggle (`iosTick` in utils/haptics.ts). iOS only allows it right after a touch, so ticks during a drag may be skipped there.
- Profile page facts: height + weight on the first line, age + BMI on the second (`.profile-head__facts-row`).
- Carousel card buttons are all full width (16px card padding), same height, bottom centre.
- Every segmented switch now uses DragSegmented (drag pill + bouncy glide): Track attendance range, This week period, Body weight range and unit, Weight data unit, Edit profile steps and height unit, set tracker and PR units, exercise and stretch pose switches.
- Leaderboard: the "Gym days this month / Average consistency" totals strip is removed from every section (by request).
- Variation carousel, Target muscles card: a View button (bottom centre) opens a sheet with the large anatomy diagram and legend.
- Shared Exercises (hub) exercise page: the Target muscles card also has a full-width View button opening the same sheet.

## Navigation history and swipe back (Dec 2026)
- History is now a real stack that mirrors the page hierarchy (`useHashRoute`): each entry stores the chain of pages beneath it. Opening a child pushes one entry; a tab switch or Back steps back to the deepest page both places share and replaces from there. Entries below are never rewritten, so the browser's back preview no longer shows a stale screen (e.g. Muscle group behind Track).
- Back targets (`routeParent.ts`): Plan, Leaderboard, Exercises (shared) and Timer go to Profiles; a profile's Track, Exercises and Profile tabs go to Plan; nested pages go up their own hierarchy.
- The edge swipe works on a tab's first page too (no Back button there): it dispatches `gymtrack:back` and goes to the page beneath, exactly like tapping that tab, so the bottom pill moves the same way.
- Pill timing is shared across the bottom nav and every drag switch: 500 ms move, 860 ms settle after a released drag (CSS vars `--pill-*`).
- Swipe back shows the real page beneath (Dec 2026): on edge-swipe start `useGestures` dispatches `gymtrack:peek`; `Routes` renders the page beneath as a second `PageLayer` (`.page-transition--under`, fixed, inert) that is drawn finished (`data-still`: no entrance, no card cascade; `PageLayer` also finishes late one-shot CSS animations for 3 s). When the swipe completes, `gymtrack:back` navigates with `restore`, and React keeps that same layer mounted as the page (same key), so nothing loads or animates again. The phone's own Back also lands on a still page. The in-app Back button is unchanged (normal transition).
- Old cause of the "loads twice" feel: `data-enter='dissolve'` was removed after 420 ms, which switched card animations back on mid-way.
- Swipe-back stuck fix (Dec 2026): if the system's own Back fired during an in-app swipe (iPhone Safari's edge swipe, or Back during the spring-home), the page beneath became the page but kept its half-swiped inline styles (offset left, dimmed). Now `PageLayer` clears swipe styles whenever a layer is not beneath another, `useGestures` ends a swipe at rest on popstate / pointercancel, numbers each swipe so a late timer never touches a newer one, and runs a short watchdog after a completed swipe. In Safari's own window on iPhone (not the installed app) the in-app edge swipe is off, so it never runs at the same time as Safari's own back swipe.

## Interface, function and speed round (2026-12-23)
Where this section and an older one differ (animation times, spacing, scrolling, fonts), this one is current.

### Font (the same as FinTrack)
- Manrope, two files in `src/fonts`, preloaded in `index.html` and part of the offline files. `inter-latin*.woff2` may still lie there and is not used.
- `styles/fonts.css` is the only place for the font, sizes (`--text-*`), weights (`--weight-*`), line height and letter spacing, and for titles, buttons and fields. Never write a size or weight in another file. 1rem is 15 px. Fields are 16 px, or an iPhone zooms in.
- Manrope has no Telugu letters. The Telugu fonts of iOS, Android and Windows follow it in `--font-sans`. The app's own Telugu phrases are written in Latin letters.
- `Manrope Fallback` has Manrope's measurements, so almost nothing moves if the font arrives late.
- Card titles are sentence case. Nothing is in capitals.

### Track
- `utils/smoothLine.ts` draws every line graph (monotone cubic). It meets every value and never overshoots. Don't replace it with a simple Bezier or Catmull-Rom curve. `heightOnLine` gives the height of the same curve.
- `ui/TrendBars.tsx` is "This week" and "This month": bars in front of what was possible. Week shows every week of this month as Week 1, Week 2 and so on, Month shows January to December of this year, the ones to come are empty (`summarizeCalendar`). `ui/TrendLine.tsx` is the smooth line of Body Weight. `utils/chartValues.ts` puts a number at every point when all of them fit and otherwise at none, `utils/weightScale.ts` the round values at its side.
- The Attendance title and its info button share `.heatmap-card__heading`. The colour panel is tied to the card header, so it always fits.

### Profile, Security and the PIN
- The first card has the photo, name, gender, streak and `OverviewFacts`: Weight, Height, Age and BMI in four equal columns. What is missing shows "Add". `#/profile/:id/overview/edit/body` opens Edit profile on Body.
- Profile is one `SettingsCard` per subject with `SettingsRow` and `SwitchRow` (`ui/SettingsRow.tsx`). Row icons are 20 px and have no box behind them.
- `SecurityPage` (`#/profile/:id/overview/security`) replaces Profile Lock in Edit profile. With a PIN set it always asks for the PIN first.
- `services/tabLocks.ts`: the PIN locks the whole profile, or only chosen tabs. The choice is kept on the device (tab names only, never a PIN) and read before the first screen. Missing or damaged means the whole profile. `ProfileScreens` is the only gate: it covers pages under a tab, reloads and direct links.
- An opened tab stays open for the visit, and locks again after a minute in the background. The lock on the whole profile works as before (open until the browser tab is closed).
- `#/profile/:id/overview/edit/look` opens Edit profile on Look.

### One look
- Every tab starts with `TabHeader`: the title in a 44 px row, with its button at the right. The Profiles page has the logo instead. On pages with a back button the title comes right below it and small lines stand under the title, never above.
- The Profile card shows the height in feet and inches only. The saved value stays in cm, and the form has both units. The pencil in its corner opens Edit profile on Body.
- Icons: Lucide, one line thickness, no filled boxes. 20 px in rows, 16 px beside text, 24 px in the bar.
- Cards: 16 px padding, 12 px to the next. Card titles use `.detail-card__title`, a value at the right goes in `.card-head`.
- Done is `--color-done` and missed is `--color-danger` in every theme. The accent is for what can be tapped.
- Small controls take taps from 44 px around their middle (end of `styles/forms.css`). Long names wrap onto a second line.
- `ui/Select.tsx` is the app's dropdown. Don't use a system `<select>`.
- `ui/Skeleton.tsx` shows grey shapes in the size of the page that loads. This replaces the older rule of an empty loading screen.

### Speed
- The font is self-hosted (see Font). There are no Google Fonts links.
- Pages load on demand (`pages.ts`) and are fetched when the app is idle. The sign-in state lives in `authStore` and is read with `useSyncExternalStore`, so no answer can be missed.
- `cloudStore` reads named columns only. The first screen shows as soon as its own tables are there. PIN locks are always known before any profile content is shown.
- Every request goes through `lib/withTimeout.ts` (20 s reading, 30 s saving, 90 s for pictures).
- Existing indexes cover what the app filters and sorts by, so none were added.

### Scrolling and the bottom bar
- The document never scrolls. `.page-transition` does. Use `utils/scroller.ts`, never `window.scrollY`.
- `--nav-height`, `--nav-gap` and `--nav-space` in `styles/shell.css` are the only sizes for the bar. `--nav-gap` is 16 px on an iPhone with a home indicator and 8 px elsewhere. Pages end with `--nav-space` + 12 px, and pop-ups and fixed form buttons use it too.
- With a finger on it the bar is 3.5% bigger (`data-touched`, set in `BottomNav`). It goes back when the finger lifts, slides off or the touch is cancelled. That comes from `setNavTouched`. Not with reduced motion.
- The bar's size follows a scroll by hand, pixel for pixel in both directions: nothing for the first 24 px, then 140 px down to 82%. Arriving at the end brings it back to full size with a bounce as strong as the arrival was fast. `utils/navSize.ts` works out the size and holds every value that decides the feel (`NAV_FEEL`), `utils/navMotion.ts` draws it with springs, and `useLiquidInteractions` feeds it. Page changes, saved positions and jumps don't count as scrolls. Don't put a CSS transition on the bar's `scale` or `translate`.
- Leaving a page keeps its scroll position for Back.
- `apple-mobile-web-app-status-bar-style` is `default` (WebKit bug 313800). iOS reads it only when the icon is added.

### Staying signed in, updates, offline
- `lib/keepSession.ts`: only a 400, 401 or 403 with an error code in JSON ends a session. Everything else counts as no connection.
- Sign out uses `scope: 'local'`, so other devices stay signed in.
- `components/Notices.tsx`: "Update available" (checked at start and every 15 min, held back while `entryInProgress()`), and the offline line at the top. Changes are not stored offline.

### Forms
- `useSave` + `SaveButton`: circle with spinner (at least 480 ms), then a check (560 ms), only after a real save. Blocks double taps.
- Attendance buttons are the exception: mark, haptic and confetti or petals come on the tap, and the save runs behind them (`useAttendanceButtons`). A failed save puts the mark back and shows a message. The day dialog closes on the tap.
- `useProblem` + `FieldError` + `utils/refuse.ts`: the form shakes once and the message stands next to its field.
- `NumberInput` + `utils/typedNumber.ts` for weight, reps, sets, age and height.
- `EmptyState` has `size: 'line'` for cards and `'section'`.
- `BodyWeightChart` is a slider: slide a finger, or use the arrow keys.
- Add new profile is a page (`NewProfilePage`). Saving without having opened Body or Look first suggests them, with "Save anyway".
- About card on the Profile page: GitHub and portfolio links, `src/constants/maker.ts` and `LinkRow` in `ui/SettingsRow.tsx`. Opens outside the app. Never an email address or phone number there.
- Feedback: `FeedbackPage`, `feedbackService`, setup steps in `notes/FEEDBACK_EMAIL.md`.

### Design rules
- All values are variables at the top of `index.css`. Spacing is in steps of 4 px.
- Nested corners: a box sets `--inner-radius` (`--radius-in-card`, `--radius-in-tight-card`, `--radius-in-sheet`) and what lies inside uses it.
- Four levels: page, cards (`--shadow-2`), floating bars (`--level-3`, `--shadow-3`), sheets and menus (`--level-4`, `--shadow-4`).
- The app is dark only. It has no light theme.

### Animation rules
- `--ease` or a spring, never linear. 200 to 300 ms. Lists come in 30 ms apart, six steps at most.
- Exceptions: spinners, confetti, petals and the attendance reactions, the opening logo, the swipe hint, the timer ring, the rest-done pulse, and anything dragged. A pill let go of after a drag still glides for 0.86 s. A tapped pill takes 0.3 s.
- `utils/press.ts` is the one press listener for every button and link (100 ms down, 240 ms back). The bar, the switches with a pill, inputs and `[data-no-press]` move by themselves and are left out. Don't add `:active { transform: scale() }`. A button whose tap area is stretched over a card must never be scaled itself: the tap area would shrink to the button and the tap would be lost, so the card is scaled (`isStretched`). It also remembers the last tap, and `growFromTap` opens dialogs from there. `useLeaving` plays the way back.
- Reduced motion shows only fades (end of `styles/shell.css`). Add new entrance animations to that list.

### Checked
221 unit tests. Browser scripts (not in this tree) ran against a local stand-in for Supabase at 320, 360, 375, 390, 412 and 430 px, and some widths between. The migration ran twice on a local PostgreSQL 16. Nothing ran against the live project, and nothing on a real iPhone.

## Touch fixes, Videos and themed cards (2026-12-25)

### Touch
- The app is used on phones only, so there are no `:hover` rules. A tapped row lights up through `utils/rowLight.ts` (class `row-light`) and the light goes when the finger moves on.

### Videos
- `components/videos/`: `VideoCarousel` (upright phones, a tap opens the YouTube or Instagram app through the video's normal link, there is no player inside GymTrack), `AddVideo` (muscle, region, variation, then the link), `useVideoDesk` (menu, hide, edit, delete for one place) and `VideoSection` (on muscle, region and exercise pages). `utils/videoPlaces.ts` sorts videos into places.
- Only the account that added a video can edit or delete it. Hiding works for the account, or for one profile.
- `components/ui/ActionMenu.tsx` is the three-dot menu. `ChartFilter` is the filter of a chart and `InfoHint` a hint that closes after 2 seconds.

### Calm surfaces and themes
- `styles/calm.css`: quiet borders, alternating rows, chart lines, no shine.
- `styles/things.css` and `components/art/`: a themed card has the class `thing` and a `CardArt` or `MuscleArt` behind its content. Its page shows the same thing with `PageArt`. A card with a custom background gets no drawing.
- `hooks/useFormVideos.ts` and `components/workout/MuscleCards.tsx` are empty and can be deleted. `useVideos.ts` took its place.

### Checked
224 unit tests, the type check and the build. Browser scripts against a local stand-in at 390 px, with a look at 320 px and at a phone set to light. The new migration ran twice on a local PostgreSQL. Nothing ran against the live project or on a real phone.

### Follow-up the same day (newer, so it wins)
- Profiles: without a chosen card background the profile picture fills the card (`profile-tile--photo`, shaded at the bottom). Without either the first letter of the name fills it (`firstLetter`, whole Telugu letters and emoji), in the profile's colour.
- Plan: bumper plates instead of the notebook (`CardArt kind="plate"`, `rest`). "Log today" is a loaded barbell in the colour of its state, in the row of the profile name. Today's card is filled with the theme colour, on a picture it has a ring and a badge.
- `gym-floor` draws rubber gym flooring behind Plan and Videos. The hub pages (Profiles, Leaderboard, Videos, Exercises, Timer) are black with a very dim white light from the top right and the bottom left corner. Profile pages keep the glow in their theme colour.
- This week and Body Weight share `hooks/useChartSlide.ts`: slide, tap or arrow keys pick a point. The numbers of the card follow.
- `workout/MuscleTile.tsx` is the card to choose a muscle group or region, two in a row (`.muscle-tiles`): Exercises, a workout day, the regions of a group and Videos. Lists of single exercises stay rows.
- Videos: the tab opens with the muscle groups (`countVideos`), a group shows "Overall Chest", "Upper Chest" and so on (`videoCategories`). A video card is a phone that stands upright on a gym bench. YouTube pictures are cropped to fill it, and wide ones are zoomed in so their black bars don't show (`fillsUpright`).
- 225 unit tests.

## Delete account and calmer cards (2026-12-26, newer, so it wins)
- Bottom bar of a profile: Profiles, Plan, Exercises, Track, Profile (`NAV_TABS`). `LOCKABLE_TABS` has the same order.
- Profile page: the Security and Feedback cards are plain settings cards. The drawings stay on the Security and Feedback pages.
- Leaderboard: below the top three every profile is its own card with a plain number. No scoreboard panel.
- Delete account (Profile, last card, and on the Profiles page when there is no profile): `DeleteAccountForm` asks for the account password, `authStore.deleteAccount` does the work in this order: `delete_account_data()`, all files in the account's Storage folder, `delete_account()`. The order matters: Storage protects a picture while a row uses it, and Supabase refuses to delete a login that still owns files. Every step can be repeated.
- `migrations/20261226_delete_account.sql`: both functions take no input, act on `auth.uid()` only and need a password sign-in from the last 10 minutes (`amr`). Everything else goes through ON DELETE CASCADE. A new table for an account must reference `auth.users` or `gym_profiles` with ON DELETE CASCADE, and be added to the list at the top of that file.
- Once the data is gone the app shows `DeletingAccountPage` (`deletion` in `authStore`), where a try that broke off can be finished.
- Shared form videos stay, without an owner. `forgetAccount` clears what the phone kept, and the data from before accounts if this account had imported it.
