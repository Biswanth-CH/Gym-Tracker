import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, SearchX } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { EmptyState } from './components/EmptyState';
import { PageBoundary } from './components/PageBoundary';
import { PageLayer } from './components/PageLayer';
import { Loading, Shell } from './components/Shell';
import { AccountBar, SyncNotice } from './components/SyncStatus';
import { Toast } from './components/Toast';
import { RestTimerProvider } from './components/restTimer/RestTimerProvider';
import { PullToRefresh } from './components/ui/PullToRefresh';
import { SkeletonScreen } from './components/ui/Skeleton';
import { useCloudSlice } from './hooks/useCloudStore';
import { PEEK_EVENT, routeToHash, useHashRoute } from './hooks/useHashRoute';
import { useProfiles } from './hooks/useProfiles';
import { useToast } from './hooks/useToast';
import { HubScreens, MigrationPage, NewProfilePage, ProfileScreens, preloadPages } from './pages';
import type { NotFoundRenderer } from './pages/ProfileScreens';
import { ProfilesPage } from './pages/ProfilesPage';
import { rememberActiveProfile, rememberedActiveProfileId } from './services/activeProfileSession';
import { getMigrationMarker, hasLocalProfiles } from './services/cloud/migrationMarker';
import { tabLocks } from './services/tabLocks';
import { setBaseTheme } from './services/documentTheme';
import { cloudStore } from './store/cloudStore';
import type { HubRoute, Route } from './types/gym';
import { haptic } from './utils/haptics';
import { setMotionPreference } from './utils/motion';
import { isHubRoute, type HubTabId, type NavTabId } from './utils/navTabs';
import { rememberedScroll } from './utils/scroller';
import { routeDirection, type RouteDirection } from './utils/routeMotion';
import { parentRoute } from './utils/routeParent';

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

/** Signed-in app: waits for cloud data, offers the one-time import, then routes. */
export function SignedInApp({ userId }: { userId: string }) {
  const phase = useCloudSlice((s) => s.phase);
  const error = useCloudSlice((s) => (s.phase === 'error' ? s.error : null));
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

  // The other pages, once the first one is on screen.
  useEffect(() => {
    if (phase === 'ready') preloadPages();
  }, [phase]);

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
        <Suspense fallback={<SkeletonScreen page="profile-new" />}>
          <MigrationPage userId={userId} cloudProfiles={cloudProfiles} onClose={() => setMigrationOpen(false)} />
        </Suspense>
      </Shell>
    );
  }

  return (
    <>
      <SyncNotice />
      <PullToRefresh />
      <RestTimerProvider>
        <Routes onImport={localDataAvailable && marker?.status !== 'completed' ? () => setMigrationOpen(true) : undefined} />
      </RestTimerProvider>
    </>
  );
}

/** Page-level transition key: a new key replays the enter animation (sub-pages of one screen share it). */
function routeTransitionKey(route: Route): string {
  if (route.name === 'shared-exercise') return `shared-exercise:${route.exerciseId}`;
  if (route.name === 'videos') return `videos:${route.muscleId ?? ''}:${route.regionId ?? ''}`;
  if (isHubRoute(route)) return route.name;
  return `${route.name}:${route.profileId}`;
}

/**
 * Liquid Glass: the direction of the latest page change (push, pop or tab switch). Computed while
 * rendering from the previous route so the new page's very first frame already animates the right way.
 */
function useRouteDirection(route: Route): RouteDirection {
  const previous = useRef<Route | null>(null);
  const direction = useRef<RouteDirection>('tab');
  const key = routeTransitionKey(route);
  const lastKey = useRef<string | null>(null);
  if (lastKey.current !== key) {
    direction.current = routeDirection(previous.current, route);
    lastKey.current = key;
  }
  useEffect(() => {
    previous.current = route;
  }, [route]);
  return direction.current;
}

function Routes({ onImport }: { onImport?: () => void }) {
  const [route, navigate, { below, arrival, scrollTop }] = useHashRoute();
  // A swipe back in progress: the page beneath, drawn under the current one.
  const [peek, setPeek] = useState<Route | null>(null);
  const stillKeys = useRef(new Set<string>());
  useEffect(() => {
    const onPeek = (event: Event) => setPeek((event as CustomEvent<'start' | 'end'>).detail === 'start' ? below() : null);
    window.addEventListener(PEEK_EVENT, onPeek);
    return () => window.removeEventListener(PEEK_EVENT, onPeek);
  }, [below]);
  // The swipe finished: the page beneath is now the page.
  useEffect(() => setPeek(null), [route]);
  const { profiles, addProfile, editProfile, removeProfile } = useProfiles();
  const { toast, showToast } = useToast();
  const goHome = () => navigate({ name: 'profiles' });

  // Bottom bar: Weekly Plan / Consistency / Library / Profile settings open the current (or last opened) profile.
  const openRemembered = (destination: 'dashboard' | 'consistency' | 'library' | 'overview') => {
    const profileId = isHubRoute(route) ? rememberedActiveProfileId() : route.profileId;
    const profile = profiles.find((candidate) => candidate.id === profileId);
    if (!profile) {
      showToast('Select a profile first.', 'info');
      navigate({ name: 'profiles' });
      return;
    }
    navigate({ name: destination, profileId: profile.id });
  };

  useEffect(() => {
    if (!isHubRoute(route)) rememberActiveProfile(route.profileId);
    if (route.name !== 'security') tabLocks.closeSecurity();
  }, [route]);

  const hub = isHubRoute(route);
  const activeProfile = isHubRoute(route) ? null : profiles.find((candidate) => candidate.id === route.profileId) ?? null;
  const activeThemeKey = activeProfile?.themeKey ?? null;
  const activeMotion = activeProfile?.motionPreference ?? null;
  const routeAnnouncement = useRouteAnnouncement(route);
  const direction = useRouteDirection(route);
  useGlobalTapHaptics();

  // Pages with a page beneath them (every page but Profiles) take an edge swipe back.
  const canBack = parentRoute(route) !== null;
  useEffect(() => {
    const root = document.documentElement;
    if (canBack) root.dataset.canBack = '';
    else delete root.dataset.canBack;
  }, [canBack]);

  // The shared Profiles section has its own dark ink look, whatever profile was open last.
  useEffect(() => {
    const root = document.documentElement;
    if (hub) root.dataset.section = 'hub';
    else delete root.dataset.section;
  }, [hub]);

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

  const pageFor = (at: Route): ReactNode => {
    if (at.name === 'profiles') {
      return (
        <ProfilesPage
          profiles={profiles}
          onOpenProfile={(profile) => {
            rememberActiveProfile(profile.id);
            navigate({ name: 'dashboard', profileId: profile.id });
          }}
          onAddProfile={() => navigate({ name: 'profile-new' })}
          accountControls={<AccountBar onImport={onImport} />}
          onOpenLeaderboard={() => navigate({ name: 'leaderboard' })}
        />
      );
    }
    if (at.name === 'profile-new') {
      return (
        <NewProfilePage
          onDone={goHome}
          onCreate={addProfile}
          onCreated={() => {
            showToast('Profile created');
            goHome();
          }}
        />
      );
    }
    if (isHubRoute(at)) return <HubScreens route={at} profiles={profiles} navigate={navigate} />;
    const owner = profiles.find((candidate) => candidate.id === at.profileId);
    if (!owner) return notFound('Profile not found', 'This profile may have been deleted or the link is out of date.', 'Back to profiles', goHome);
    return (
      <ProfileScreens
        profile={owner}
        route={at}
        navigate={navigate}
        goHome={goHome}
        notFound={notFound}
        onUpdateProfile={(input) => editProfile(owner, input)}
        onDeleteProfile={async () => {
          await removeProfile(owner.id);
          goHome();
        }}
      />
    );
  };

  /*
   * Pages are layers keyed by page. During a swipe back the page beneath is drawn under the
   * current one, finished (no entrance). When the swipe completes, that same layer simply becomes
   * the page: React keeps it mounted, so nothing loads or animates a second time.
   */
  const key = routeTransitionKey(route);
  const peekKey = peek ? routeTransitionKey(peek) : null;
  const still = stillKeys.current;
  if (arrival === 'restore') still.add(key);
  if (peekKey && peekKey !== key) still.add(peekKey);
  const layers: Array<{ at: Route; key: string; under: boolean }> = [];
  if (peek && peekKey && peekKey !== key) layers.push({ at: peek, key: peekKey, under: true });
  layers.push({ at: route, key, under: false });
  useEffect(() => {
    for (const k of [...stillKeys.current]) if (k !== key && k !== peekKey) stillKeys.current.delete(k);
  });

  return (
    <Shell
      nav={
        <>
          <BottomNav
            route={route}
            profile={activeProfile}
            onSelectHub={(tab: HubTabId) => navigate({ name: tab } as HubRoute)}
            onSelect={(tab: NavTabId) => {
              if (tab === 'profiles') goHome();
              else if (tab === 'weekly') openRemembered('dashboard');
              else if (tab === 'consistency') openRemembered('consistency');
              else if (tab === 'library') openRemembered('library');
              else openRemembered('overview');
            }}
          />
          <Toast toast={toast} />
        </>
      }
    >
      {/* Phase 10: no top header. Status + logout live on the Profiles page; settings in the last tab. */}
      {layers.map((layer) => (
        <PageLayer
          key={layer.key}
          under={layer.under}
          still={still.has(layer.key)}
          direction={still.has(layer.key) ? undefined : direction}
          page={routeToHash(layer.at)}
          scrollTop={layer.under ? rememberedScroll(routeToHash(layer.at)) : scrollTop}
        >
          <PageBoundary>
            <Suspense fallback={<SkeletonScreen page={layer.at.name} />}>{pageFor(layer.at)}</Suspense>
          </PageBoundary>
        </PageLayer>
      ))}
      <p className="visually-hidden" role="status" aria-live="polite" data-testid="route-announcer">
        {routeAnnouncement}
      </p>
    </Shell>
  );
}
