import { Suspense } from 'react';
import { useAuth } from './auth/AuthProvider';
import { Loading, Shell } from './components/Shell';
import { ConnectionNotice, UpdatePopup } from './components/Notices';
import { PageBoundary } from './components/PageBoundary';
import { InkIntro } from './components/ui/InkIntro';
import { LiquidBackdrop } from './components/ui/LiquidBackdrop';
import { useGestures } from './hooks/useGestures';
import { useLiquidInteractions } from './hooks/useLiquidInteractions';
import { SUPABASE_CONFIG } from './lib/supabaseConfig';
import { DeletingAccountPage, SetupRequiredPage, SignedInApp } from './pages';
import { AuthPage, ResetPasswordPage } from './pages/AuthPage';

/** The first download: the sign-in screen and the frame around everything. The rest is in pages.ts. */
export default function App() {
  useLiquidInteractions();
  useGestures();
  return (
    <>
      <LiquidBackdrop />
      <ConnectionNotice />
      <UpdatePopup />
      {SUPABASE_CONFIG.ok && <InkIntro />}
      <PageBoundary>
        <Suspense fallback={<Loading label="Loading GymTrack…" />}>
          {SUPABASE_CONFIG.ok ? (
            <AuthGate />
          ) : (
            <Shell>
              <SetupRequiredPage problems={SUPABASE_CONFIG.problems} />
            </Shell>
          )}
        </Suspense>
      </PageBoundary>
    </>
  );
}

function AuthGate() {
  const { status, user, deletion } = useAuth();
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
  if (deletion) {
    return (
      <Shell>
        <DeletingAccountPage problem={deletion.problem} />
      </Shell>
    );
  }
  return <SignedInApp key={user.id} userId={user.id} />;
}
