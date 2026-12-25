const VERSION = "7d334ca1";
const PRECACHE = ["./","./manifest.webmanifest","./favicon.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./assets/ActionMenu-Dzh1o3Wh.js","./assets/AnimatedCheck-BF0g1usg.js","./assets/BackButton-D9urHJot.js","./assets/BodyWeightSection-07Qp40-Z.js","./assets/CardArt-C6Xp4c9c.js","./assets/CardBackgroundEditor-4QQ3sSt8.js","./assets/CardBackgroundLayers-Bnm4_FWF.js","./assets/CardStack-7k46k9Kb.js","./assets/ConfirmDialog-V1AxLcqj.js","./assets/ConsistencyTrackerPage-J23ep4b5.js","./assets/DayDetailsPage-CmBVXmUv.js","./assets/DragSegmented-B1rNF4_N.js","./assets/EditProfilePage-CVJgKyqo.js","./assets/ExerciseCard-tSVUy3ek.js","./assets/ExerciseDetailsPage-DvpXVCf5.js","./assets/ExerciseFormVideosPage-B-xsek-a.js","./assets/ExerciseLibraryPage-KEcFAESB.js","./assets/ExerciseMediaViewer-Bv_f1ybo.js","./assets/FeedbackPage-B1XnCJgi.js","./assets/HubScreens-DR0yomU0.js","./assets/ImageCropper-CPVBpEYk.js","./assets/InfoHint-DTccNfEW.js","./assets/LeaderboardPage-BtizTniw.js","./assets/MigrationPage-BHTLE0ym.js","./assets/MonthlyStatisticsPage-BX6iCmhb.js","./assets/MuscleAnatomyDiagram-BD3C9EAz.js","./assets/MuscleGroupPage-3tN3wTzf.js","./assets/MuscleRegionPage-BUfHCAii.js","./assets/MuscleTile-C4UQZdpz.js","./assets/NumberInput-CBSNX_YF.js","./assets/ProfileDashboard-UtWCVNZU.js","./assets/ProfileOverviewPage-Dcka2nsh.js","./assets/ProfilePinGatePage-BQrvy0_Z.js","./assets/ProfileScreens-Bi3BcUBV.js","./assets/RestTimerProvider-xCaeuK6K.js","./assets/SecurityPage-DP7k2aND.js","./assets/Select-jz_1ODYQ.js","./assets/SettingsRow-DV199up6.js","./assets/SetupRequiredPage-3nwRp2LH.js","./assets/SharedExercisePage-BoDJYosH.js","./assets/SharedTimerPage-dGQedBWU.js","./assets/SignedInApp-CAVSywkv.js","./assets/SplitEditor-BB-MA_f6.js","./assets/TodayLogPage-d3qUMN2I.js","./assets/VideoSection-CcTdI35X.js","./assets/VideosPage-BepaP7aP.js","./assets/WeightDataPage-JzebRno1.js","./assets/calendar-plus-CyErEbJy.js","./assets/cardBackgroundService-DkW10vhT.js","./assets/celebrate-ndG1W9y2.js","./assets/chart-no-axes-column-increasing-Drxp0hOg.js","./assets/circle-Dj0LX-kU.js","./assets/circle-x-tV5Ibp4Y.js","./assets/copy-814A_cA4.js","./assets/exercise-library-DzBO9WT_.js","./assets/exerciseMedia-Cb8sxV4Q.js","./assets/flame-B7E5SF89.js","./assets/globe-Cs927ZzK.js","./assets/gymEquipment-Bcy_c1Cw.js","./assets/imageReferences-WKrLPaSD.js","./assets/imageUtils-DdzIqIFG.js","./assets/index-iFxfaPDj.js","./assets/index-ugH_5fCb.css","./assets/leaderboard-LrytIw6b.js","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/menuPlace-B6jnpn3n.js","./assets/migrationMarker-DeyjHLL2.js","./assets/moon-BZT7LOtS.js","./assets/pause-BNRSYxwz.js","./assets/personalRecords-DuVwrqVl.js","./assets/play-CmoL08ci.js","./assets/profileDetails-BEOt2KA7.js","./assets/profileService-BMly3ZtS.js","./assets/react-C58kSzQO.js","./assets/star-TZuKc8kz.js","./assets/supabase-D5xPhma_.js","./assets/timer-DswAuo5z.js","./assets/trophy-iL3REzEl.js","./assets/useCardBackgrounds-oWOsyVag.js","./assets/useFavoriteExercises-pLFDPMHn.js","./assets/useLatest-DzkJ-VyK.js","./assets/useProfileStreaks-DRBphv7e.js","./assets/useSettled-D7IHgaOA.js","./assets/useToast-BdVRDsDE.js","./assets/useVideos-CG87Dkn6.js","./assets/useWorkoutPlan-J2YHufoo.js","./assets/user-round-Dz1DphFH.js","./assets/users-C7sQllVy.js","./assets/video-Bf95i4Gv.js","./assets/videoPlaces-x7oCbNes.js"];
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
