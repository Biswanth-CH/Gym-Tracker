const VERSION = "414fd5bc";
const PRECACHE = ["./","./manifest.webmanifest","./favicon.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./assets/ActionMenu-BQXfCNuN.js","./assets/AnimatedCheck-kas2RviC.js","./assets/BackButton-BRC9l9Wb.js","./assets/BodyWeightSection-CuUx6OMc.js","./assets/CardArt-C6Xp4c9c.js","./assets/CardBackgroundEditor-B3vf3AC0.js","./assets/CardBackgroundLayers-BB-iTDHS.js","./assets/CardStack-BE8q4psT.js","./assets/ConsistencyTrackerPage-CrqtjLzh.js","./assets/DayDetailsPage-BhMsljdj.js","./assets/DeletingAccountPage-DB1c0Bca.js","./assets/EditProfilePage-D9NcRl6-.js","./assets/ExerciseCard-DS7wkC8W.js","./assets/ExerciseDetailsPage-tblKT6Mg.js","./assets/ExerciseFormVideosPage-QtZ4WHiP.js","./assets/ExerciseLibraryPage-CP5xE7s0.js","./assets/ExerciseMediaViewer-C8R9Ebpg.js","./assets/FeedbackPage-Cyj5ty4v.js","./assets/HubScreens-DlJeY-81.js","./assets/ImageCropper-BbysEX6v.js","./assets/InfoHint-jEUF3SzG.js","./assets/LeaderboardPage-DFLodNbB.js","./assets/MigrationPage-aZ7XrjXR.js","./assets/Modal-z9GoALzG.js","./assets/MonthlyStatisticsPage-BUMrGPBb.js","./assets/MuscleAnatomyDiagram-h5yTuwGc.js","./assets/MuscleGroupPage-v63JqsDA.js","./assets/MuscleRegionPage-DeTcuwrn.js","./assets/MuscleTile-B_dYZahA.js","./assets/NumberInput-mjje_bMQ.js","./assets/ProfileDashboard-DwMBg6-U.js","./assets/ProfileOverviewPage-BwSTC43r.js","./assets/ProfilePinGatePage-BV5bGLRR.js","./assets/ProfileScreens-DHkwWzXv.js","./assets/RestTimerProvider-61m-RkeX.js","./assets/SecurityPage-CYDCagi3.js","./assets/Select-D7QZ5z1V.js","./assets/SettingsRow-BZj_BOI4.js","./assets/SetupRequiredPage-BQ9u_W1f.js","./assets/SharedExercisePage-JK9oAU-C.js","./assets/SharedTimerPage-3h-SzJKI.js","./assets/SignedInApp-iq7rVTlY.js","./assets/SplitEditor-vHfocNoS.js","./assets/TodayLogPage-BwCxVsRa.js","./assets/VideoSection-DkINeJCI.js","./assets/VideosPage-CkDGGkNF.js","./assets/WeightDataPage-40d2MIUB.js","./assets/backend-CY-EJsTt.js","./assets/calendar-plus-Cnu4t3tK.js","./assets/cardBackgroundService-BPtRoxGc.js","./assets/celebrate-BjqqWK5X.js","./assets/chart-no-axes-column-increasing-CwMt8K9x.js","./assets/circle-DXTABLp1.js","./assets/circle-x-DF1fYtyk.js","./assets/copy-CZxj0h34.js","./assets/exercise-library-DzBO9WT_.js","./assets/exerciseMedia-CC4a0X_c.js","./assets/flame-DvsAaV4L.js","./assets/globe-D_KNaEUP.js","./assets/gymEquipment-Bcy_c1Cw.js","./assets/imageReferences-Oz-OEGqK.js","./assets/imageUtils-CekHw1-v.js","./assets/index-Ca9AsMFm.css","./assets/index-Djyk106R.js","./assets/leaderboard-CRU-8hjL.js","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/menuPlace-CJnw4r3c.js","./assets/moon-HI-8B2Ms.js","./assets/pause-DpskDszx.js","./assets/personalRecords-DBAUOZp7.js","./assets/play-DIi1cDli.js","./assets/profileDetails-DTWnqAI4.js","./assets/profileService-C466YUE5.js","./assets/react-C58kSzQO.js","./assets/star-Cvv3ChHE.js","./assets/supabase-D5xPhma_.js","./assets/timer-6XSwV0oF.js","./assets/trophy-DL5GJWhR.js","./assets/useCardBackgrounds-DA-lnb84.js","./assets/useFavoriteExercises-A0JUKXhm.js","./assets/useLatest-DHl9lm-b.js","./assets/useProfileStreaks-Cm0_vVGx.js","./assets/useSettled-CffSMYkH.js","./assets/useToast-ChgoXg7H.js","./assets/useVideos-Dx0CPYSm.js","./assets/useWorkoutPlan-Colc-hlg.js","./assets/user-round-Ct4jIbOi.js","./assets/users-CKQOXFrT.js","./assets/video-CZwBI5vQ.js","./assets/videoPlaces-BmnqBagF.js"];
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
