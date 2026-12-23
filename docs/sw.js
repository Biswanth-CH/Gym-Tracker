const VERSION = "722dba12";
const PRECACHE = ["./","./manifest.webmanifest","./favicon.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./assets/AnimatedCheck-DOx7D_mY.js","./assets/BodyWeightSection-8V0CSjFw.js","./assets/CardBackgroundEditor-BxPmROKP.js","./assets/CardBackgroundLayers-BJhr9-8O.js","./assets/ConfirmDialog-CcdrUyn7.js","./assets/ConsistencyTrackerPage-B9ee8KZL.js","./assets/DayDetailsPage-FtnxI0PO.js","./assets/DragSegmented-DF7ZgMvY.js","./assets/EditProfilePage-D6VqUuKY.js","./assets/ExerciseCard-DSbLSKXo.js","./assets/ExerciseDetailsPage-t3quHRXz.js","./assets/ExerciseFormVideosPage-BAOQEUAG.js","./assets/ExerciseLibraryPage-C5QTToPq.js","./assets/ExerciseMediaViewer-C8GnOg8h.js","./assets/FeedbackPage-CuNUCH2n.js","./assets/HubScreens-BaPcDD8Y.js","./assets/LeaderboardPage-rHS0_-2h.js","./assets/MigrationPage-COGNR4uF.js","./assets/MonthlyStatisticsPage-DdgorzFE.js","./assets/MuscleAnatomyDiagram-D3qqZhL8.js","./assets/MuscleCards-B2yHp-D9.js","./assets/MuscleGroupPage-QlHiBeIR.js","./assets/MuscleRegionPage-OgblljWI.js","./assets/ProfileDashboard-C4bwuv6T.js","./assets/ProfileOverviewPage-ChVyhQSK.js","./assets/ProfileScreens-DfMZ4quq.js","./assets/RestTimerProvider-pqNFVsXF.js","./assets/SaveButton-Kdc_Eo2e.js","./assets/SecurityPage-yG1PPkYO.js","./assets/Select-Xg-ZD4sI.js","./assets/SetupRequiredPage-iEkA75qS.js","./assets/SharedExercisePage-V4bm_onS.js","./assets/SharedTimerPage-DlMNgfGp.js","./assets/SignedInApp-BzBfUn2I.js","./assets/SplitEditor-DppQ9HoA.js","./assets/TodayLogPage-CmrfWo9T.js","./assets/WeightDataPage-kxsL_Gc0.js","./assets/calendar-plus-DYnVxzQt.js","./assets/cardBackgroundService-CpvfWXxO.js","./assets/chart-no-axes-column-increasing-BfnZ9yNH.js","./assets/chevron-down-DF7TQRCZ.js","./assets/circle-7htkLvPg.js","./assets/circle-x-DU8BEXQP.js","./assets/copy-BSVzBPfu.js","./assets/exercise-library-DzBO9WT_.js","./assets/exerciseMedia-C_3WL_6q.js","./assets/flame-fOkWEHnC.js","./assets/gymEquipment-Bcy_c1Cw.js","./assets/imageReferences-C1sgkWq2.js","./assets/index-CzE76VIV.css","./assets/index-k2K4LDZE.js","./assets/leaderboard-B96Q2VHN.js","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/migrationMarker-DLHBTdKh.js","./assets/moon-63OvYn7d.js","./assets/palette-9HQylOMM.js","./assets/pencil--NwGb7JY.js","./assets/personalRecords-levsaNeY.js","./assets/play-BsaK_aAH.js","./assets/profileDetails-BJ2-bZwR.js","./assets/profileService-B1tNlZOc.js","./assets/react-C58kSzQO.js","./assets/scale-B3huhFp_.js","./assets/star-BTriLOTK.js","./assets/supabase-D5xPhma_.js","./assets/target-RK2sJLPc.js","./assets/timer-CHBWsEd6.js","./assets/todayStatus-DkpngkrB.js","./assets/triangle-alert-CQ3-I1Ip.js","./assets/trophy-Bjyc1PkG.js","./assets/useAttendanceTracker-BBFF1Sv5.js","./assets/useBodyWeight-Dy_feNW1.js","./assets/useCardBackgrounds-DY5s8lN_.js","./assets/useFavoriteExercises-Ck7ra4az.js","./assets/useFormVideos-DjQSx7RC.js","./assets/useLatest-DzlgCkPM.js","./assets/useSettled-Dz120hsw.js","./assets/useWorkoutPlan-Ccb9SPyx.js","./assets/user-round-Cbi_rYOi.js","./assets/users-DKEbmiTM.js","./assets/workoutSelection-DyZIYujn.js"];
const SHELL_CACHE = `gymtrack-shell-${VERSION}`;
const RUNTIME_CACHE = 'gymtrack-runtime-v1';
const RUNTIME_MAX_ENTRIES = 120;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('gymtrack-shell-') && key !== SHELL_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function trimRuntimeCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  for (let index = 0; index < keys.length - RUNTIME_MAX_ENTRIES; index += 1) await cache.delete(keys[index]);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase, fonts, exercise images: browser handles them
  if (url.pathname.endsWith('/sw.js')) return;

  // Page loads: fresh when online, the cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put('./', copy));
          }
          return response;
        })
        .catch(() => caches.match('./', { cacheName: SHELL_CACHE }).then((cached) => cached || caches.match(request))),
    );
    return;
  }

  // Built files and other same-origin files: cache first, then network (and remember it).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          void caches
            .open(RUNTIME_CACHE)
            .then((cache) => cache.put(request, copy))
            .then(trimRuntimeCache);
        }
        return response;
      });
    }),
  );
});
