const VERSION = "65bd60c3";
const PRECACHE = ["./","./manifest.webmanifest","./favicon.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./assets/AnimatedCheck-CCN35wuK.js","./assets/BodyWeightSection-BHftswX_.js","./assets/CardBackgroundEditor-Co7qXnVg.js","./assets/CardBackgroundLayers-ewquTeY7.js","./assets/ConfirmDialog-CNXLSE1L.js","./assets/ConsistencyTrackerPage-McEzz3pG.js","./assets/DayDetailsPage-y-hp3m2G.js","./assets/DragSegmented-CwqF2ci3.js","./assets/EditProfilePage-ccGGzFtq.js","./assets/ExerciseCard-C8vdJJ70.js","./assets/ExerciseDetailsPage-DJTB0zIm.js","./assets/ExerciseFormVideosPage-4Yoi0hbW.js","./assets/ExerciseLibraryPage-O9vQqkYR.js","./assets/ExerciseMediaViewer-BTPXEdqW.js","./assets/FeedbackPage-BkoV0mhW.js","./assets/HubScreens-DUZkp_eQ.js","./assets/LeaderboardPage-Bk9nesD2.js","./assets/MigrationPage-D7sb5z_5.js","./assets/MonthlyStatisticsPage-89iUnKRo.js","./assets/MuscleAnatomyDiagram-DeG-bLeP.js","./assets/MuscleCards-7QED8n2N.js","./assets/MuscleGroupPage-DrmiKOdx.js","./assets/MuscleRegionPage-CvGejU3y.js","./assets/NumberInput-B2WJuY2y.js","./assets/ProfileDashboard-BwktTyYx.js","./assets/ProfileOverviewPage-DkUiku1Q.js","./assets/ProfileScreens-Bgm1dpFK.js","./assets/RestTimerProvider-CvDcA9zS.js","./assets/SecurityPage-CHzXvOTy.js","./assets/Select-DVxenMSi.js","./assets/SetupRequiredPage-CLuyNQas.js","./assets/SharedExercisePage-CnCr43jW.js","./assets/SharedTimerPage-D_inMbu_.js","./assets/SignedInApp-D2_lH89p.js","./assets/SplitEditor-0y3hnJ4w.js","./assets/TodayLogPage-BDBCZKVc.js","./assets/WeightDataPage-QNu3BmoZ.js","./assets/calendar-plus-M5JG22H2.js","./assets/cardBackgroundService-u04T38yn.js","./assets/chart-no-axes-column-increasing-DX2fhEQQ.js","./assets/chevron-down-Bfw0jdmN.js","./assets/circle-BMJyS9E7.js","./assets/circle-x-BgQRDpwA.js","./assets/copy-Bwc6Q9k1.js","./assets/exercise-library-DzBO9WT_.js","./assets/exerciseMedia-RzGKFSEy.js","./assets/flame-G5-JRxdH.js","./assets/gymEquipment-Bcy_c1Cw.js","./assets/imageReferences-CCCuP3PL.js","./assets/index-CVT_890A.css","./assets/index-CVrU7LjX.js","./assets/leaderboard-BP_EivcU.js","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/migrationMarker-OV4bSQlV.js","./assets/moon-BPIq7_N-.js","./assets/palette-CYMe-cOr.js","./assets/pencil-BkVqkLZn.js","./assets/personalRecords-BOnj8Vu8.js","./assets/play-Ce6SQVXm.js","./assets/profileDetails-D4RkTdsn.js","./assets/profileService-DiBdBacI.js","./assets/react-C58kSzQO.js","./assets/scale-2cuwByG1.js","./assets/star-BSF_ZEeT.js","./assets/supabase-D5xPhma_.js","./assets/target-DyJO7-n7.js","./assets/timer-Cs73kAIP.js","./assets/todayStatus-CVT3ratY.js","./assets/triangle-alert-Dc3ZE08D.js","./assets/trophy-FNLEzbbs.js","./assets/useAttendanceTracker-CK46nW-P.js","./assets/useBodyWeight-D8U7xOo5.js","./assets/useCardBackgrounds-2e3PwZGs.js","./assets/useFavoriteExercises-C4OGZ0O1.js","./assets/useFormVideos-Cu4Aso4R.js","./assets/useLatest-CAqs8wlj.js","./assets/useSettled-s5UEH2j2.js","./assets/useWorkoutPlan-alAX8kRG.js","./assets/user-round-Npi-HjUx.js","./assets/users-DJhsWMJF.js","./assets/workoutSelection-CtjzqknP.js"];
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
