import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { SkeletonScreen, type SkeletonVariant } from './components/ui/Skeleton';
import { WelcomeWipe } from './components/ui/WelcomeWipe';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { useToast } from './hooks/useToast';
import { AlertTriangle, SearchX } from 'lucide-react';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { EmptyState } from './components/EmptyState';
import { AccountBar, SyncBanner } from './components/SyncStatus';
import { OnlineAgainNotice, UpdateBanner } from './components/AppStatusNotices';
import { RestTimerProvider } from './components/restTimer/RestTimerProvider';
import { setMotionPreference } from './utils/motion';
import { haptic } from './utils/haptics';
import { EXERCISES_BY_ID, exerciseTargetsRegion } from './constants/exerciseLibrary';
import { MUSCLE_GROUPS_BY_ID, getMuscleRegion, isMuscleGroupId } from './constants/muscleGroups';
import { useCloudSlice, useCloudStatus, useProfiles } from './hooks/useCloud';
import { useHashRoute } from './hooks/useHashRoute';
import { useWorkoutPlan } from './hooks/useWorkoutPlan';
import { SUPABASE_CONFIG } from './lib/supabaseConfig';
import { AuthPage, ResetPasswordPage } from './pages/AuthPage';
import { ConsistencyTrackerPage } from './pages/ConsistencyTrackerPage';
import { DayDetailsPage } from './pages/DayDetailsPage';
import { ExerciseDetailsPage } from './pages/ExerciseDetailsPage';
import { MuscleGroupPage } from './pages/MuscleGroupPage';
import { MuscleRegionPage } from './pages/MuscleRegionPage';
import { ProfileDashboard } from './pages/ProfileDashboard';
import { ProfilePinGatePage } from './pages/ProfilePinGatePage';
import { useProfileLocks } from './hooks/useProfileLocks';
import { allowedExerciseIdsByRegion } from './utils/workoutSelection';
import { setBaseTheme } from './services/documentTheme';
import { ProfilesPage } from './pages/ProfilesPage';
import { SetupRequiredPage } from './pages/SetupRequiredPage';
import { rememberActiveProfile, rememberedActiveProfileId } from './services/activeProfileSession';
import { getMigrationMarker, hasLocalProfiles } from './services/cloud/dataMigrationService';
import { cloudStore } from './store/cloudStore';
import type { Profile, ProfileInput, Route } from './types/gym';

// Phase 9: less-used pages load on demand (their own chunks), keeping the first load small.
const MigrationPage = lazy(() => import('./pages/MigrationPage').then((module) => ({ default: module.MigrationPage })));
const TodayLogPage = lazy(() => import('./pages/TodayLogPage').then((module) => ({ default: module.TodayLogPage })));
const ProfileOverviewPage = lazy(() => import('./pages/ProfileOverviewPage').then((module) => ({ default: module.ProfileOverviewPage })));
const ExerciseFormVideosPage = lazy(() => import('./pages/ExerciseFormVideosPage').then((module) => ({ default: module.ExerciseFormVideosPage })));
const WeightDataPage = lazy(() => import('./pages/WeightDataPage').then((module) => ({ default: module.WeightDataPage })));
const MonthlyStatisticsPage = lazy(() => import('./pages/MonthlyStatisticsPage').then((module) => ({ default: module.MonthlyStatisticsPage })));
const ExerciseLibraryPage = lazy(() => import('./pages/ExerciseLibraryPage').then((module) => ({ default: module.ExerciseLibraryPage })));

/** Skeleton in the shape of the page being loaded (Phase 10), instead of a blank screen / spinner. */
const PageLoading = ({ variant = 'page' }: { variant?: SkeletonVariant }) => <SkeletonScreen variant={variant} />;

/** Moves keyboard focus to the main content (a button, not a link: links would change the #/route). */
const SkipToContent = () => (
  <button type="button" className="skip-link" onClick={() => document.getElementById('main-content')?.focus()} data-testid="skip-link">
    Skip to main content
  </button>
);

const Shell = ({ children, withNav = false }: { children: ReactNode; withNav?: boolean }) => (
  <>
    <SkipToContent />
    <UpdateBanner />
    <main id="main-content" tabIndex={-1} className={withNav ? 'app app--with-nav' : 'app'}>
      {children}
    </main>
  </>
);

/**
 * Screen-reader page announcements (Phase 9): after each navigation, announce the new page's
 * heading and keep the browser tab title in sync.
 */
function useRouteAnnouncement(route: Route): string {
  const [message, setMessage] = useState('');
  const first = useRef(true);
  useEffect(() => {
    const frame = window.setTimeout(() => {
      const heading = document.querySelector('#main-content h1')?.textContent?.trim();
      document.title = heading ? `${heading} · GymTrack` : 'GymTrack';
      if (first.current) {
        first.current = false;
        return;
      }
      if (heading) setMessage(`${heading} page`);
    }, 150);
    return () => window.clearTimeout(frame);
  }, [route]);
  return message;
}

/** Light haptic tap for primary buttons and the bottom tabs (no-op where unsupported). */
function useGlobalTapHaptics(): void {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('.button--primary, .bottom-nav__item') : null;
      if (target && !(target as HTMLButtonElement).disabled) haptic('tap');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
}

const Loading = ({ label, variant = 'profiles' }: { label: string; variant?: SkeletonVariant }) => (
  <Shell>
    <SkeletonScreen variant={variant} label={label} />
  </Shell>
);

export default function App() {
  if (!SUPABASE_CONFIG.ok) {
    return (
      <Shell>
        <SetupRequiredPage problems={SUPABASE_CONFIG.problems} />
      </Shell>
    );
  }
  return (
    <AuthProvider>
      <WelcomeWipe />
      <AuthGate />
    </AuthProvider>
  );
}

function AuthGate() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Loading label="Restoring your session…" />;
  if (status === 'recovery') {
    return (
      <Shell>
        <ResetPasswordPage />
      </Shell>
    );
  }
  if (status === 'signed-out' || !user) {
    return (
      <Shell>
        <AuthPage />
      </Shell>
    );
  }
  return <CloudApp key={user.id} userId={user.id} />;
}

/** Signed-in app: waits for cloud data, offers the one-time import, then routes. */
function CloudApp({ userId }: { userId: string }) {
  const { phase, error } = useCloudStatus();
  const cloudProfiles = useCloudSlice((s) => s.profiles);
  const [migrationOpen, setMigrationOpen] = useState<boolean | null>(null);
  const localDataAvailable = hasLocalProfiles();
  const marker = getMigrationMarker(userId);
  // First sign-in on a device with old local data and an empty account → offer the import automatically.
  const autoOffer = phase === 'ready' && localDataAvailable && !marker && cloudProfiles.length === 0;

  // Keep the import screen open once shown — the import itself fills the cloud, which would
  // otherwise make `autoOffer` false and unmount the screen before it can show its result.
  useEffect(() => {
    if (migrationOpen === null && autoOffer) setMigrationOpen(true);
  }, [autoOffer, migrationOpen]);

  if (phase === 'loading' || phase === 'signed-out') return <Loading label="Loading your GymTrack data…" />;
  if (phase === 'error') {
    return (
      <Shell>
        <div className="page page--center">
          <EmptyState
            icon={<AlertTriangle size={28} aria-hidden="true" />}
            title="Couldn’t load your data"
            message={error ?? 'Something went wrong while contacting the server.'}
            action={
              <button type="button" className="button button--primary" onClick={() => void cloudStore.refreshAll()}>
                Try again
              </button>
            }
          />
        </div>
      </Shell>
    );
  }

  const showMigration = migrationOpen ?? autoOffer;
  if (showMigration) {
    return (
      <Shell>
        <Suspense fallback={<PageLoading />}>
          <MigrationPage userId={userId} cloudProfiles={cloudProfiles} onClose={() => setMigrationOpen(false)} />
        </Suspense>
      </Shell>
    );
  }

  return (
    <Shell withNav>
      <SyncBanner />
      <OnlineAgainNotice />
      <RestTimerProvider>
        <Routes onImport={localDataAvailable && marker?.status !== 'completed' ? () => setMigrationOpen(true) : undefined} />
      </RestTimerProvider>
    </Shell>
  );
}

/** Page-level transition key: a new key replays the enter animation (sub-pages of one screen share it). */
function routeTransitionKey(route: Route): string {
  if (route.name === 'profiles') return 'profiles';
  return `${route.name}:${route.profileId}`;
}

type NotFoundRenderer = (title: string, message: string, actionLabel: string, onAction: () => void) => ReactNode;

function Routes({ onImport }: { onImport?: () => void }) {
  const [route, navigate] = useHashRoute();
  const { profiles, addProfile, editProfile, removeProfile } = useProfiles();
  const { toast, showToast } = useToast();
  const goHome = () => navigate({ name: 'profiles' });

  // Bottom bar: Weekly Plan / Consistency / Library / Profile settings open the current (or last opened) profile.
  const openRemembered = (destination: 'dashboard' | 'consistency' | 'library' | 'overview') => {
    const profileId = route.name === 'profiles' ? rememberedActiveProfileId() : route.profileId;
    const profile = profiles.find((candidate) => candidate.id === profileId);
    if (!profile) {
      showToast('Select a profile first.', 'info');
      navigate({ name: 'profiles' });
      return;
    }
    navigate({ name: destination, profileId: profile.id });
  };

  useEffect(() => {
    if (route.name !== 'profiles') rememberActiveProfile(route.profileId);
  }, [route]);

  const activeProfile = route.name === 'profiles' ? null : profiles.find((candidate) => candidate.id === route.profileId) ?? null;
  const activeThemeKey = activeProfile?.themeKey ?? null;
  const activeMotion = activeProfile?.motionPreference ?? null;
  const routeAnnouncement = useRouteAnnouncement(route);
  useGlobalTapHaptics();

  // Phase 9: the open profile's animation setting (the Profiles page follows the device).
  useEffect(() => setMotionPreference(activeMotion), [activeMotion]);
  useEffect(() => () => setMotionPreference(null), []);
  const activeCustomThemeColor = activeProfile?.customThemeColor ?? null;

  // The open profile's theme (preset or custom colour) colours the whole app; the Profiles page stays neutral.
  useEffect(() => {
    setBaseTheme(activeThemeKey ? { themeKey: activeThemeKey, customThemeColor: activeCustomThemeColor } : null);
  }, [activeThemeKey, activeCustomThemeColor]);
  useEffect(() => () => setBaseTheme(null), []);

  const notFound: NotFoundRenderer = (title, message, actionLabel, onAction) => (
    <div className="page page--center">
      <EmptyState
        icon={<SearchX size={28} aria-hidden="true" />}
        title={title}
        message={message}
        action={
          <button type="button" className="button button--primary" onClick={onAction}>
            {actionLabel}
          </button>
        }
      />
    </div>
  );

  let page: ReactNode;
  if (route.name === 'profiles') {
    page = (
      <ProfilesPage
        profiles={profiles}
        onOpenProfile={(profile) => {
          rememberActiveProfile(profile.id);
          navigate({ name: 'dashboard', profileId: profile.id });
        }}
        onCreateProfile={addProfile}
        accountControls={<AccountBar onImport={onImport} />}
      />
    );
  } else if (activeProfile) {
    page = (
      <ProfileScreens
        profile={activeProfile}
        route={route}
        navigate={navigate}
        goHome={goHome}
        notFound={notFound}
        onUpdateProfile={(input) => editProfile(activeProfile, input)}
        onDeleteProfile={async () => {
          await removeProfile(activeProfile.id);
          goHome();
        }}
      />
    );
  } else {
    page = notFound('Profile not found', 'This profile may have been deleted or the link is out of date.', 'Back to profiles', goHome);
  }

  return (
    <>
      {/* Phase 10: no top header. Status + logout live on the Profiles page; settings in the last tab. */}
      <div className="page-transition" key={routeTransitionKey(route)}>
        <Suspense fallback={<PageLoading variant={route.name === 'library' ? 'list' : 'page'} />}>{page}</Suspense>
      </div>
      <p className="visually-hidden" role="status" aria-live="polite" data-testid="route-announcer">
        {routeAnnouncement}
      </p>
      <BottomNav
        route={route}
        profile={activeProfile}
        onSelect={(tab) => {
          if (tab === 'profiles') goHome();
          else if (tab === 'weekly') openRemembered('dashboard');
          else if (tab === 'consistency') openRemembered('consistency');
          else if (tab === 'library') openRemembered('library');
          else openRemembered('overview');
        }}
      />
      <Toast toast={toast} />
    </>
  );
}

function ProfileScreens({
  profile,
  route,
  navigate,
  goHome,
  notFound,
  onUpdateProfile,
  onDeleteProfile,
}: {
  profile: Profile;
  route: Exclude<Route, { name: 'profiles' }>;
  navigate: (route: Route, options?: { replace?: boolean }) => void;
  goHome: () => void;
  notFound: NotFoundRenderer;
  onUpdateProfile: (input: ProfileInput) => Promise<void>;
  onDeleteProfile: () => Promise<void>;
}) {
  const { activeDays } = useWorkoutPlan(profile.id);
  const { isProfileLockedNow } = useProfileLocks();
  const profileId = profile.id;
  const openDashboard = () => navigate({ name: 'dashboard', profileId });
  const openOverview = () => navigate({ name: 'overview', profileId });
  const openLibrary = () => navigate({ name: 'library', profileId });

  // A PIN-locked profile shows nothing but the PIN screen until it is unlocked in this session.
  if (isProfileLockedNow(profileId)) return <ProfilePinGatePage key={profileId} profile={profile} onCancel={goHome} />;

  if (route.name === 'dashboard') {
    return (
      <ProfileDashboard
        profile={profile}
        onBack={goHome}
        onSelectDay={(day) => navigate({ name: 'day', profileId, dayId: day.id })}
        onOpenToday={() => navigate({ name: 'today', profileId })}
        onOpenSettings={openOverview}
      />
    );
  }

  if (route.name === 'today') {
    return <TodayLogPage key={profileId} profile={profile} onBack={openDashboard} />;
  }

  if (route.name === 'overview') {
    return (
      <ProfileOverviewPage
        key={profileId}
        profile={profile}
        onBack={openDashboard}
        onOpenWeightData={() => navigate({ name: 'weight-data', profileId, from: 'overview' })}
        onOpenMonthlyStatistics={() => navigate({ name: 'monthly-statistics', profileId, from: 'overview' })}
        onSwitchProfile={goHome}
        onUpdateProfile={onUpdateProfile}
        onDeleteProfile={onDeleteProfile}
      />
    );
  }

  if (route.name === 'consistency') {
    return (
      <ConsistencyTrackerPage
        key={profileId}
        profile={profile}
        onBack={openOverview}
        onOpenWeightData={() => navigate({ name: 'weight-data', profileId, from: 'consistency' })}
        onOpenMonthlyStatistics={() => navigate({ name: 'monthly-statistics', profileId, from: 'consistency' })}
      />
    );
  }

  /* ---------- Body-weight detail views (Back returns to where they were opened) ---------- */
  if (route.name === 'weight-data' || route.name === 'monthly-statistics') {
    const backToOverview = route.from === 'overview';
    const backLabel = backToOverview ? 'Profile overview' : 'Consistency';
    const goBack = backToOverview ? openOverview : () => navigate({ name: 'consistency', profileId });
    return route.name === 'weight-data' ? (
      <WeightDataPage key={profileId} profile={profile} backLabel={backLabel} onBack={goBack} />
    ) : (
      <MonthlyStatisticsPage key={profileId} profile={profile} backLabel={backLabel} onBack={goBack} />
    );
  }

  /* ---------- Full exercise library (not limited by the active split) ---------- */
  if (route.name === 'library') {
    return (
      <ExerciseLibraryPage
        profileId={profileId}
        backLabel="Profile overview"
        onBack={openOverview}
        onSelectMuscleGroup={(group) => navigate({ name: 'library-muscle', profileId, muscleId: group.id })}
        onSelectExercise={(exercise) =>
          navigate({ name: 'library-exercise', profileId, muscleId: exercise.targets[0].muscleGroupId, regionId: exercise.targets[0].regionId, exerciseId: exercise.id })
        }
      />
    );
  }
  if (route.name === 'library-muscle' || route.name === 'library-region' || route.name === 'library-exercise') {
    const libraryGroup = isMuscleGroupId(route.muscleId) ? MUSCLE_GROUPS_BY_ID[route.muscleId] : undefined;
    if (!libraryGroup) return notFound('Muscle group not found', 'That muscle group doesn’t exist.', 'Exercise library', openLibrary);
    const libraryMuscleId = libraryGroup.id;
    const openLibraryGroup = () => navigate({ name: 'library-muscle', profileId, muscleId: libraryMuscleId });
    if (route.name === 'library-muscle') {
      return (
        <MuscleGroupPage
          backLabel="Exercise library"
          group={libraryGroup}
          regions={libraryGroup.regions}
          onBack={openLibrary}
          onSelectRegion={(region) => navigate({ name: 'library-region', profileId, muscleId: libraryMuscleId, regionId: region.id, category: 'MACHINE' })}
        />
      );
    }
    const libraryRegion = getMuscleRegion(route.regionId);
    if (!libraryRegion || libraryRegion.muscleGroupId !== libraryMuscleId) {
      return notFound('Region not found', `That region isn’t part of ${libraryGroup.name}.`, `Back to ${libraryGroup.name}`, openLibraryGroup);
    }
    const libraryRegionId = libraryRegion.id;
    const openLibraryRegion = (category: 'MACHINE' | 'ALTERNATIVE' = 'MACHINE') =>
      navigate({ name: 'library-region', profileId, muscleId: libraryMuscleId, regionId: libraryRegionId, category });
    if (route.name === 'library-region') {
      return (
        <MuscleRegionPage
          profile={profile}
          group={libraryGroup}
          region={libraryRegion}
          category={route.category}
          onBack={openLibraryGroup}
          onChangeCategory={(category) =>
            navigate({ name: 'library-region', profileId, muscleId: libraryMuscleId, regionId: libraryRegionId, category }, { replace: true })
          }
          onSelectExercise={(exercise) =>
            navigate({ name: 'library-exercise', profileId, muscleId: libraryMuscleId, regionId: libraryRegionId, exerciseId: exercise.id })
          }
        />
      );
    }
    const libraryExercise = EXERCISES_BY_ID.get(route.exerciseId);
    if (!libraryExercise || !exerciseTargetsRegion(libraryExercise, libraryMuscleId, libraryRegionId)) {
      return notFound('Exercise not found', `That exercise isn’t listed under ${libraryRegion.name}.`, `Back to ${libraryRegion.name}`, () => openLibraryRegion());
    }
    const libraryExerciseRoute = {
      name: 'library-exercise' as const,
      profileId,
      muscleId: libraryMuscleId,
      regionId: libraryRegionId,
      exerciseId: libraryExercise.id,
    };
    if (route.view === 'form') {
      return (
        <ExerciseFormVideosPage
          key={`${profileId}:${libraryExercise.id}:form`}
          profile={profile}
          group={libraryGroup}
          region={libraryRegion}
          exercise={libraryExercise}
          onBack={() => navigate(libraryExerciseRoute)}
        />
      );
    }
    return (
      <ExerciseDetailsPage
        key={`${profileId}:${libraryExercise.id}`}
        profile={profile}
        group={libraryGroup}
        region={libraryRegion}
        exercise={libraryExercise}
        onBack={() => openLibraryRegion(libraryExercise.category)}
        onOpenForm={() => navigate({ ...libraryExerciseRoute, view: 'form' })}
      />
    );
  }

  /* ---------- Workout day: limited to the active split's region / exercise selections ---------- */
  const day = activeDays.find((candidate) => candidate.id === route.dayId);
  if (!day) return notFound('Day not found', 'That day isn’t part of this workout plan.', 'Back to weekly plan', openDashboard);
  const dayId = day.id;
  const openDay = () => navigate({ name: 'day', profileId, dayId });

  if (route.name === 'day') {
    return (
      <DayDetailsPage
        key={`${profileId}:${dayId}:${day.title ?? day.category}`}
        profile={profile}
        day={day}
        onBack={openDashboard}
        onSelectMuscleGroup={(group) => navigate({ name: 'muscle', profileId, dayId, muscleId: group.id })}
        onOpenLibrary={openLibrary}
      />
    );
  }

  const group = isMuscleGroupId(route.muscleId) ? MUSCLE_GROUPS_BY_ID[route.muscleId] : undefined;
  if (!group || !day.muscleGroupIds.includes(group.id)) {
    return notFound('Muscle group not found', 'That muscle group isn’t on this day.', `Back to ${day.dayName}`, openDay);
  }
  const muscleId = group.id;
  const openGroup = () => navigate({ name: 'muscle', profileId, dayId, muscleId });
  const allowedByRegion = allowedExerciseIdsByRegion(day, muscleId);

  if (route.name === 'muscle') {
    return (
      <MuscleGroupPage
        backLabel={day.dayName}
        group={group}
        regions={group.regions.filter((region) => allowedByRegion.has(region.id))}
        allowedExerciseIdsByRegion={allowedByRegion}
        onBack={openDay}
        onSelectRegion={(region) => navigate({ name: 'region', profileId, dayId, muscleId, regionId: region.id, category: 'MACHINE' })}
      />
    );
  }

  const region = getMuscleRegion(route.regionId);
  const allowedExerciseIds = region ? allowedByRegion.get(region.id) : undefined;
  if (!region || region.muscleGroupId !== group.id || !allowedExerciseIds) {
    return notFound('Region not found', `That region isn’t selected for ${group.name} on ${day.dayName}.`, `Back to ${group.name}`, openGroup);
  }
  const regionId = region.id;

  if (route.name === 'region') {
    return (
      <MuscleRegionPage
        profile={profile}
        group={group}
        region={region}
        category={route.category}
        allowedExerciseIds={allowedExerciseIds}
        onBack={openGroup}
        onChangeCategory={(category) => navigate({ name: 'region', profileId, dayId, muscleId, regionId, category }, { replace: true })}
        onSelectExercise={(exercise) => navigate({ name: 'exercise', profileId, dayId, muscleId, regionId, exerciseId: exercise.id })}
      />
    );
  }

  const exercise = EXERCISES_BY_ID.get(route.exerciseId);
  const openRegion = (category: 'MACHINE' | 'ALTERNATIVE' = 'MACHINE') => navigate({ name: 'region', profileId, dayId, muscleId, regionId, category });
  if (!exercise || !exerciseTargetsRegion(exercise, muscleId, regionId) || !allowedExerciseIds.has(exercise.id)) {
    return notFound('Exercise not found', `That exercise isn’t selected under ${region.name} for this day.`, `Back to ${region.name}`, () => openRegion());
  }

  const exerciseRoute = { name: 'exercise' as const, profileId, dayId, muscleId, regionId, exerciseId: exercise.id };
  if (route.view === 'form') {
    return (
      <ExerciseFormVideosPage key={`${profileId}:${exercise.id}:form`} profile={profile} group={group} region={region} exercise={exercise} onBack={() => navigate(exerciseRoute)} />
    );
  }

  return (
    <ExerciseDetailsPage
      key={`${profileId}:${exercise.id}`}
      profile={profile}
      group={group}
      region={region}
      exercise={exercise}
      onBack={() => openRegion(exercise.category)}
      onOpenForm={() => navigate({ ...exerciseRoute, view: 'form' })}
    />
  );
}
