# GymTrack — full project context (handoff for another AI assistant)

This file explains what GymTrack is, how it is built, how Supabase is used, everything that was built phase by phase, and where development stands now. Read it fully before suggesting changes. The source of truth is always the code in `src/`, `supabase/schema.sql` and `supabase/migrations/`; the longer technical reference is `PROJECT_CONTEXT.md`, and the Supabase setup steps are in `SUPABASE_SETUP.md`.

---

## 1. What the app is

GymTrack is a **mobile-first personal gym tracker** used by one owner (and people they share an account with, e.g. a partner). One login (Supabase account) holds several **profiles** (people). Each profile has:

- a **weekly workout plan** (built-in Push/Pull/Legs or a custom split),
- **daily attendance** (went / didn't go), streaks and consistency stats,
- **set tracking** per exercise (weights, reps, completed sets), personal records,
- **body weight** logging with graphs,
- optional **profile PIN lock**, colour theme, profile picture, card background images.

Many labels are in a playful Telugu/English mix chosen by the owner (e.g. "Eeroju gym ki vellava?" = "Did you go to the gym today?", "Eeroju weight entha?" = "What is today's weight?"). Keep these exact strings.

- **Live site:** https://biswanth-ch.github.io/Gym-Tracker/
- **Repo:** https://github.com/Biswanth-CH/Gym-Tracker — branch `main`, GitHub Pages serves the `/docs` folder.

---

## 2. Tech stack

| Area | Choice |
|---|---|
| UI | React 18 + TypeScript (strict: `noUnusedLocals`, `noUnusedParameters`, no `any`) |
| Build | Vite 6, `base: './'` (works under the GitHub Pages sub-path), vendor chunks `react`, `supabase`, `icons` |
| Styling | One global stylesheet `src/index.css` (design tokens, dark theme only, mobile-first, 44px touch targets) |
| Icons | `lucide-react` |
| Backend | Supabase: Auth (email + password, PKCE), Postgres with RLS, private Storage bucket, Realtime |
| Routing | Custom hash router (`src/hooks/useHashRoute.ts`), **no React Router** (GitHub Pages needs no rewrites) |
| Tests | Vitest unit tests (`npm test`), plus throw-away browser/SQL test scripts (see §10) |
| Deploy | Manual: `npm run build` → copy `dist/` into `docs/` → commit/push `main` |

Only 4 runtime dependencies: `@supabase/supabase-js`, `lucide-react`, `react`, `react-dom`. Do not add dependencies without a strong reason.

Environment variables (publishable only, inlined into the build): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. They live in `.env.local` (never committed, never printed, never overwritten). The app refuses `sb_secret_` keys and `service_role` JWTs.

---

## 3. Architecture (layers)

1. **Pages / components** (`src/pages`, `src/components`) — UI only.
2. **Hooks** (`src/hooks`) — read the in-memory store, call services (`useCloud`, `useWorkoutPlan`, `useAttendanceTracker`, `useBodyWeight`, `useFormVideos`, `useSplitBackgrounds`, `useBackgroundGallery`, …).
3. **Store** `src/store/cloudStore.ts` — in-memory mirror of the signed-in account's data. Loads every table after sign-in, applies every successful write immediately, re-reads a table on each Realtime event, re-reads everything on focus/reconnect. Not persisted (Supabase is the source of truth). Also manages signed image URLs.
4. **Cloud services** (`src/services/cloud/*`) — the **only** place that calls Supabase (`getSupabase()`). Rows are mapped to domain types in `rows.ts`. Errors become `CloudError` (`cloudErrors.ts`).
5. **Database** `supabase/schema.sql` (+ incremental `supabase/migrations/*.sql`).

Entry: `src/main.tsx` → `src/App.tsx`. Missing env → setup page. `AuthProvider` restores the session then starts `cloudStore`. An empty cloud account with old LocalStorage data → one-time import page (from the original LocalStorage version of the app).

### Folder map (main parts)

```
src/
  App.tsx                      routes → pages, header, bottom nav
  auth/AuthProvider.tsx        session, password recovery
  store/cloudStore.ts          in-memory mirror + Realtime + signed URLs
  services/cloud/              all Supabase access (profiles, attendance, splits, backgrounds,
                               gallery, form videos, body weight, PIN, photos, migration import)
  hooks/                       data hooks + useHashRoute, useToday, useToast
  pages/                       ProfilesPage, ProfileDashboard (weekly plan), DayDetailsPage,
                               MuscleGroupPage, MuscleRegionPage, ExerciseDetailsPage,
                               ExerciseFormVideosPage, ExerciseLibraryPage, ConsistencyTrackerPage,
                               TodayLogPage, WeightDataPage, MonthlyStatisticsPage,
                               ProfileOverviewPage, ProfilePinGatePage, AuthPage, MigrationPage
  components/                  ProfileCard, DayCard, ProfileModal (edit profile), Modal (portal to body),
                               cardBackground/ (editor, gallery, layers), workout/ (SplitEditor,
                               WorkoutSplitSelector, CreateSplitChooser, SetTracker, …),
                               consistency/ (charts, attendance, TodayWeight, …), profileLock/
  constants/                   exerciseLibrary (139 exercises), muscleGroups (8 groups / 27 regions),
                               gymEquipment, workoutSchedule (built-in PPL), stretches (37)
  utils/                       pure logic + *.test.ts (workoutSelection, workoutPlan, splitBackgrounds,
                               backgroundGallery, signedUrlCache, pendingFileDeletes, todayStatus, …)
supabase/
  schema.sql                   full idempotent schema (all phases appended in order)
  migrations/                  incremental files for existing projects (see §7)
docs/                          built site served by GitHub Pages (generated; copy of dist/)
PROJECT_CONTEXT.md             detailed technical reference
SUPABASE_SETUP.md              step-by-step Supabase setup / migration guide (§8c … §8h)
```

### Routes (hash)

```
#/                                              Profiles page
#/profile/<id>                                  Weekly plan (dashboard)
#/profile/<id>/today                            Today's data (attendance + weight)
#/profile/<id>/consistency                      Consistency tracker
#/profile/<id>/overview                         Profile overview
#/profile/<id>/(overview|consistency)/weight-data
#/profile/<id>/(overview|consistency)/monthly-statistics
#/profile/<id>/day/<day>                        Day details
#/profile/<id>/day/<day>/muscle/<m>/region/<r>[/alternatives]
#/profile/<id>/day/<day>/muscle/<m>/region/<r>/exercise/<e>[/form]
#/profile/<id>/library[/muscle/<m>[/region/<r>[/alternatives | /exercise/<e>[/form]]]]
```

Bottom navigation (kept at the owner's request): **Profiles · Weekly Plan · Consistency**. Sticky header: logo + "GymTrack / Built by Bisss!" on the left; on profile screens the active profile's **name with its picture to the right** and ▼ (opens Profile Overview). The header **Logout** icon is shown only on the Profiles page (Profile Overview has its own Logout).

---

## 4. Supabase — data model

All tables have **RLS enabled**; policies are for `authenticated` only; `anon` has no access. Profile child tables use the SECURITY DEFINER helper `owns_gym_profile(profile_id)` (profile's `owner_id = auth.uid()`).

| Table | Purpose |
|---|---|
| `gym_profiles` | Profiles of an account (`owner_id = auth.uid()`). Name (unique per account), gender, `photo_path`, `tracking_start_date`, `age_years`, `height_cm` (P5), `theme_key` (P6, 8 presets), `custom_theme_color` (P7, `#RRGGBB`), `show_photo_on_card` (P8). |
| `attendance_records` | One row per profile + date, `ATTENDED` / `MISSED` (Sundays are rest days and can't be marked). |
| `daily_exercise_selections` | Which exercise variation was chosen on a date. |
| `exercise_set_templates` | Saved set plan per profile + exercise (jsonb: unit + sets of weight/reps). |
| `daily_set_tracker_states` | Completed set indexes per profile + exercise + date. |
| `exercise_personal_records` | One manual PR per profile + exercise. |
| `body_weight_entries` | One weight per profile + date (kg; UI converts to lb). Upsert on `(profile_id, recorded_date)`. |
| `profile_workout_plans` | The profile's ACTIVE plan: `PPL` (built-in) or `CUSTOM` + `active_account_split_id`. |
| `account_workout_split_templates` | **Account-wide shared split library** (P6). `weekly_schedule` jsonb holds 7 days with muscle groups and nested ALL/CUSTOM selections. |
| `account_split_day_backgrounds` | (P8) Background image per **split + weekday**: path, dim, blur, zoom, position. |
| `profile_card_backgrounds` | (P7) Background for a profile's card (`card_key = 'profile'`; old weekday rows are legacy). Dim, blur, zoom (P8), position. |
| `account_background_images` | (P8b) **Shared background gallery**: one row per uploaded image with `uploader_profile_id`. No UPDATE/DELETE grants; deleting only via function. |
| `exercise_form_videos` | (P8) Form-reference video links **shared by every account**, per exercise variation; `created_by` = adding account. |
| `profile_hidden_form_videos` | (P8) Private per-profile "Hide" of a shared video. |
| `profile_pin_security` | (P6) bcrypt PIN hash + lockout; no API grants, only SECURITY DEFINER functions. |
| Legacy, kept untouched | `profile_workout_split_templates` (P5 per-profile splits), `profile_exercise_form_videos` (P7 per-profile videos), weekday rows in `profile_card_backgrounds`. Data was copied forward; the app no longer reads them. |
| Internal | `local_data_backups` (one-time LocalStorage import), `workout_split_migration_log`, `phase8_migration_log` (copy logs so re-running a migration never re-creates deleted data). |

### Database functions (SECURITY DEFINER)

- `owns_gym_profile(profile_id)` — ownership helper used by RLS.
- `check_active_account_split()` — trigger: a profile can only activate a split of its own account.
- PIN: `set_profile_pin`, `verify_profile_pin`, `remove_profile_pin`, `reset_profile_pin_after_reauth`, `list_locked_profiles` (5-attempt lockout, server-side).
- Gallery: `is_own_background_image(path)`, `is_protected_background_file(path)`, `delete_background_image(image_id, acting_profile_id)` (see §6.9).

### Storage

One **private** bucket `gym-profile-photos` (1 MB limit, webp/jpeg/png). Every object lives under the owner's folder `<auth.uid()>/…`:
- avatars: `<user>/<profile>/<timestamp>.<ext>`
- gallery backgrounds: `<user>/<profile>/backgrounds/bg-<time>-<rand>.<ext>` (older ones also `<user>/splits/backgrounds/…`)

Policies: select/insert only inside the caller's own folder. Since 8b, **update and delete are refused for files that are in the gallery or used by a card/split day** (so files can only be deleted after their database rows are gone). Images are shown via **signed URLs** (24 h), reused across visits from a per-user localStorage cache so the browser HTTP cache works; uploads use `Cache-Control: max-age=31536000` (files are immutable — every upload is a new path). Cache is cleared on sign-out.

### Realtime

Every synced table is in the `supabase_realtime` publication (never the PIN table). The store re-reads a table when an event arrives, so two devices stay in sync.

### Security model limitation (important)

All profiles of one account share **one Supabase login**. The database can always prevent *other accounts* from reading/changing data, but "this profile is the uploader" (gallery delete) or "this profile is locked" are checks *within* the account; someone signed in to that account could hand-craft a request naming another profile. True per-profile security would need per-profile auth. This is documented in `SUPABASE_SETUP.md`.

---

## 5. Development phases (history)

- **Phases 1–2 (original):** LocalStorage-only app (profiles, attendance, workout logs). Keys like `gym-tracker-profiles` are still read once for import, never deleted.
- **Phase 3:** Moved to Supabase: auth, `schema.sql`, RLS, private photo bucket, Realtime, cloud store, one-time verified LocalStorage → cloud import.
- **Phase 4:** Per-profile workout plans (PPL or custom), muscle-based stretches, bottom tab bar, compact attendance, daily body weight + graph. Migration `20261107_workout_plans_and_body_weight.sql`.
- **Phase 5:** Fixed Forgot Password (PKCE + token-hash links), two-column profile grid, Delete Profile inside Edit Profile, age/height/BMI, sticky header with profile name, Profile Overview page, multiple saved splits per profile, compact day page, stretches, Set Tracker "apply to all sets". Migration `20261108_phase5_…`.
- **Phase 6:** Splits became an **account-wide shared library** (active split stays per profile); 3-level selection Muscle Group → Target Region → Exercise Variation with explicit **ALL / CUSTOM** modes (missing = ALL, empty CUSTOM = none); 8 colour themes; server-verified 4-digit **PIN lock**; full exercise library; streak 🔥 badges; weight-graph axis. Migration `20261109_phase6_…`.
- **Phase 7:** New equipment/exercises (Roman Chair; plate-loaded back machine with Cross Lat Pulldown overhand/neutral and T-Bar Row wide/short grips → 139 exercises), **Copy From Another Day** in the split editor, per-variation **form videos** (YouTube/Instagram/other), consistency stats (Valid days, Went, Missed, Highest/Current streak, %), **Weight Data** calendar and **Monthly Statistics** pages, exact **custom HEX colour**, profiles **Leaderboard** (ranked by *current ongoing* streak, competition ranking, crown for all firsts), and **card background images** (profile + day cards: upload, dim, blur, position). Migration `20261124_phase7_…`.
- **Phase 8:** Profile card without gender, name bottom-left, "hide picture on card" option; **Zoom** (100–300 %) for backgrounds; weekday backgrounds moved into the **split editor** (per shared split + weekday); **Create Split → Create from Scratch / Duplicate Existing Split** (copies days, selections, backgrounds by reference); Consistency page **Consistency Track** card holds Monthly Statistics; **Today page** (see §6.6); **shared form videos** across all accounts with per-profile Hide/Hidden Videos, preview hidden behind an eye icon, "Open" button, global warnings before Edit/Delete (creator only); signed-URL caching; modals render into `<body>` (fixed the bottom nav covering dialogs); header picture + Logout placement. Migration `20261125_phase8_…`.
- **Phase 8b:** Collapsible split-editor days (one open at a time, drafts kept), Copy Background removed; **shared background gallery** grouped "Uploaded by – <profile>" (only profiles that uploaded something), select any image by reference (no re-upload), upload new, delete only own uploads; settings summary shown only inside Edit Background; day cards show only day + workout name bottom-left (no icon, no muscle list, Today badge top-right); Weight Data button full width. Migration `20261126_phase8b_background_gallery.sql`.
- **Phase 8c (latest):** The uploader can **delete a gallery image even while it is in use**: confirmation dialog (thumbnail, uploader, where used, exact warning text); one database transaction resets every profile card and split day using it to the default look and removes the gallery row; then the app deletes the file (if that fails it is queued in localStorage and retried when the gallery opens). Migration `20261127_phase8c_background_delete_cleanup.sql` (only replaces `delete_background_image`).

---

## 6. Current functionality (how things work now)

### 6.1 Profiles page
Leaderboard row (current streak), two-column grid of profile cards: streak badge top-left, small edit icon top-right, picture (unless hidden for the card), name bottom-left, optional background image (image → dim overlay → content; blur only on the image layer). Add Profile. Edit Profile modal: picture (crop), hide-picture-on-card checkbox, name, gender, tracking start date, age, height, weight + live BMI, colour theme (8 presets or custom HEX with contrast-safe palette), PIN lock settings, **Customize Card Background** (gallery editor), Delete Profile (confirmation).

### 6.2 Weekly plan (`ProfileDashboard`)
Identity (picture, name, gender) + the **today's data status button** top-right: red "Log today's data" / yellow "Logged partially!" / green "Logged data" (only weight counts on non-markable days like Sunday) → opens the Today page. "Weekly Workout Plan" heading, split selector (built-in PPL + shared splits: activate, edit, duplicate, delete) and **Create Split** (scratch or duplicate). Seven day cards (day + workout name bottom-left, Today badge, optional background from the active split).

### 6.3 Split editor
Split name + seven **collapsed** day sections (header: day + workout summary). Expanding a day shows: **Copy Workouts** (exact copy incl. ALL/CUSTOM and empty selections), **Add/Edit Background** (gallery editor; drafts saved with the split), rest-day toggle, workout name, muscle-group chips, and accordions per group → regions → exercise variations with Select/Deselect All and search. Saving updates the shared split for every profile using it.

### 6.4 Day / muscle / exercise pages
Day details (workout name, muscles, pre/post stretches, muscle group cards filtered by the split's selections), region pages, exercise details with media, **Set Tracker** (plan sets, apply to all, complete sets, units), PRs, today's variation, **Form** videos page.

### 6.5 Form videos (shared)
Videos per exercise variation are visible to every signed-in account. Preview hidden until the eye icon is tapped (no autoplay; YouTube privacy embed, Instagram embed). Actions: Open, preview eye, Copy link, Hide (this profile only), Edit/Delete (creator account only, after "affects all users and profiles" warnings). "Hidden Videos" list with Unhide. Same URL can't be added twice for one variation.

### 6.6 Today page (`#/profile/<id>/today`)
- **"Eeroju gym ki vellava?"** with Went / Did Not Go / Clear Mark. Heading becomes green **"Eeroju Vella 🥳"** (went) or red **"Eeroju Vellala 😞"** (missed); white when nothing/cleared.
- **"Eeroju weight entha?"** with **"Log today's weight"** → after logging, green **"Eeroju weight"** + the value; tap the value to edit or delete (confirmation). Uses the existing weight dialog, kg/lb conversion and one-entry-per-day upsert; dates use the local calendar day.

### 6.7 Consistency page
Month summary cards (valid gym days, went, missed, highest streak, current streak, consistency %), 12-month attendance heat-map (tap a day to mark/clear), **Consistency Track** card (today's attendance + Monthly Statistics button), Body Weight card (log weight, week/month/custom range graph with comparison text, full-width Weight Data button). Weight Data = calendar of weights; Monthly Statistics = 12-month attendance breakdown.

### 6.8 Profile overview
Picture, name, details (age, height, BMI, latest weight), stats, body-weight section (with its own Monthly Statistics + Weight Data buttons), Logout.

### 6.9 Background images (gallery)
- Every background lives in the account gallery (`account_background_images`) with its uploading profile. Profile cards and split days store only a **reference** (path) + settings (dim 0–90 %, blur 0–20 px, zoom 100–300 %, position X/Y).
- Editor: preview of the real card, settings summary (only here), **Choose/Replace Image** opens the gallery: groups "Uploaded by – <profile>" (only profiles with uploads; acting profile's group opens first), thumbnails, selected mark, **Upload new image** (compressed ≤ 1600 px / < 950 KB, stored as the acting profile, auto-selected), **Delete** only on the acting profile's own uploads.
- Delete (8c): confirmation → `delete_background_image()` checks account + uploader, resets every card/split day using it, removes the gallery row (one transaction) → app deletes the file → affected cards immediately show the default look; signed URL forgotten. File-delete failures are queued and retried.
- Removing a background from a card or replacing it never deletes the image (it stays in the gallery).

### 6.10 PIN lock
Optional 4-digit PIN per profile (bcrypt, server-verified, 5-attempt lockout with growing wait); unlock lasts for the browser session; reset needs a recent re-authentication. It is a privacy lock between people sharing one account, not account security.

---

## 7. Migrations (order) and what must be run in Supabase

Run in the Supabase SQL Editor, in this order, each once (all idempotent, additive; none drop tables or delete user data):

1. `schema.sql` (fresh projects only — already contains every phase)
2. `20261107_workout_plans_and_body_weight.sql` (Phase 4)
3. `20261108_phase5_profile_details_and_workout_splits.sql` (Phase 5, optional once Phase 6 is applied)
4. `20261109_phase6_shared_splits_themes_pins.sql` (Phase 6)
5. `20261124_phase7_form_videos_custom_theme.sql` (Phase 7)
6. `20261125_phase8_shared_videos_split_backgrounds.sql` (Phase 8 — copies P7 videos and weekday backgrounds forward)
7. `20261126_phase8b_background_gallery.sql` (Phase 8b — gallery, backfill, stricter storage update/delete policies)
8. `20261127_phase8c_background_delete_cleanup.sql` (Phase 8c — delete-in-use behaviour)

Notes:
- Each later file checks that the previous phase exists and stops with a clear message otherwise.
- The Phase 7 and 8 files skip their older card/split policies once the 8b gallery exists, so re-running them never weakens 8b. If 8b is ever re-run after 8c, run 8c again (8b contains the older delete function).
- Read-only verification queries for each phase are at the end of each file and in `SUPABASE_SETUP.md` §8c–§8h.
- **Status:** the assistant never runs SQL against the live project. Phases 8, 8b and 8c were prepared and tested locally; **the owner must confirm which migrations are already applied** on the live Supabase project before deploying the latest `docs/` build. Until a migration runs, the app degrades gracefully (missing tables load as empty and show "run the Phase X SQL" messages).

---

## 8. Build and deploy

```bash
npm install
npm test          # Vitest unit tests (137 at the latest phase)
npm run build     # tsc --noEmit && vite build → dist/
# deploy: replace docs/ contents with dist/ (index.html, favicon.svg, assets/, exercise-images/), commit, push main
```

`docs/` is generated — never edit it by hand. After every change the build is regenerated and copied, and `docs/` is scanned to make sure no secret keys are present.

---

## 9. Working rules the owner has set (keep following them)

- Do **not** commit or push automatically.
- Do **not** run SQL against the live Supabase project; prepare migration files + manual steps instead.
- Never read out, print, modify or commit `.env.local`; never expose secret/service-role keys.
- Do not disable or weaken RLS; do not drop tables; do not reset or delete existing data; preserve all profiles, splits and history.
- Keep Supabase access inside `src/services/cloud`; map rows in `rows.ts`; use `CloudError`; avoid `any`; no unnecessary dependencies; keep GitHub Pages compatibility.
- Keep the bottom navigation and all existing features unless a change is explicitly requested.
- Report test results honestly and say clearly whether they ran against mocks, a local database simulation, or the real project (so far: never the real project).
- Mobile layouts must work at 375 / 390 / 430 px and desktop at 1280 px.

---

## 10. How things were tested

- **Unit tests (in the repo):** `src/**/*.test.ts` — 137 passing at Phase 8c (selection logic, plans, splits, backgrounds, gallery grouping, signed-URL cache, today headings/status, form-video visibility, streaks/leaderboard, routes, etc.).
- **Local database simulation (not in the repo):** PGlite (Postgres in WASM) runs `schema.sql` and each migration with stubbed `auth`/`storage` schemas: Phase 7 (39 checks), Phase 8 (57), Phase 8b (37), Phase 8c (24) — idempotence, data copy, RLS isolation between accounts, ownership rules, storage policies.
- **Browser tests (not in the repo):** Playwright driving Microsoft Edge against the production build with a **mocked** Supabase (REST, RPC, Storage, auth) at 375/390/430/1280 px: 187 checks for Phase 8–8c plus a 12-check regression set.
- **Nothing has been tested against the real Supabase project.** The owner tests live after running migrations.

---

## 11. Open items / known limitations

- Cross Lat Pulldown grip names ("Overhand"/"Neutral") were an assumption — confirm with the actual machine.
- Monthly Statistics shows attendance by month (weight-by-month was not built).
- Per-profile authority (gallery delete, PIN) is enforced within one account only (shared login) — see §4.
- No offline write queue (failed writes must be retried by the user), except the queued deletion of an already-unreferenced background file.
- Built-in PPL split has no weekday backgrounds (duplicate it into a custom split to customise).
- Legacy tables (`profile_exercise_form_videos`, `profile_workout_split_templates`, weekday rows of `profile_card_backgrounds`) are kept for safety and can be dropped later once the owner is satisfied.
- Exercise images come from an external image dataset and need internet.

---

## 12. Where we are now

The latest completed work is **Phase 8c** (delete a background image even when it is in use). All code changes are built into `docs/`, unit tests pass, the build is clean, and the docs (`PROJECT_CONTEXT.md`, `SUPABASE_SETUP.md`, `supabase/README.md`) are updated. **Nothing has been committed or pushed**, and the latest migrations (8, 8b, 8c — and 7 if not yet applied) still need to be run manually in Supabase before pushing the new build. Next steps for the owner: run the pending migrations in order (§7), run the read-only checks, push `main`, and test on the live site.
