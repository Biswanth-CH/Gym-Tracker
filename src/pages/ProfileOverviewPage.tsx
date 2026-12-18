import { useMemo, useState, type ReactNode } from 'react';
import { Dumbbell, Flame, Gauge, LogOut, Pencil, Scale, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { BackButton } from '../components/BackButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { ProfileModal } from '../components/ProfileModal';
import { Toast } from '../components/Toast';
import { BodyWeightSection } from '../components/consistency/BodyWeightSection';
import { getGenderLabel } from '../constants/profileOptions';
import { useAttendanceTracker } from '../hooks/useAttendanceTracker';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useToast } from '../hooks/useToast';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { Profile, ProfileInput } from '../types/gym';
import { calculateCurrentStreak, calculateMonthStats, formatPercentage, getTrackedMonths } from '../utils/consistencyUtils';
import { calculateBmi, formatBmi, formatHeightCm } from '../utils/profileDetails';
import { formatNumber } from '../utils/workoutUtils';
import { ProgressSummary } from '../components/consistency/ProgressSummary';
import { DeviceSettingsCard } from '../components/AppStatusNotices';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { formatStreak } from '../utils/streakDisplay';

interface ProfileOverviewPageProps {
  profile: Profile;
  onBack: () => void;
  onOpenWeightData: () => void;
  onOpenMonthlyStatistics: () => void;
  /** Back to the Profiles page. Keeps the Supabase session. */
  onSwitchProfile: () => void;
  onUpdateProfile: (input: ProfileInput) => Promise<void>;
  onDeleteProfile: () => Promise<void>;
}

/** Profile Settings for the active profile: details, key stats, summaries, body weight, device and account actions. */
export function ProfileOverviewPage({
  profile,
  onBack,
  onOpenWeightData,
  onOpenMonthlyStatistics,
  onSwitchProfile,
  onUpdateProfile,
  onDeleteProfile,
}: ProfileOverviewPageProps) {
  const { signOut } = useAuth();
  const { toast, showToast } = useToast();
  const { todayKey, attendance, context } = useAttendanceTracker(profile, showToast);
  const { entries } = useBodyWeight(profile.id);
  const [editorOpen, setEditorOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentMonth = useMemo(() => getTrackedMonths(todayKey, 1)[0], [todayKey]);
  const monthStats = useMemo(() => calculateMonthStats(currentMonth, attendance, context), [currentMonth, attendance, context]);
  const streak = useMemo(() => calculateCurrentStreak(attendance, context), [attendance, context]);
  const latestWeight = entries.length > 0 ? entries[entries.length - 1] : null;
  const latestWeightLabel = latestWeight ? `${formatNumber(Math.round(latestWeight.weightKg * 10) / 10)} kg` : '—';

  const details = [
    profile.ageYears !== null ? `Age: ${profile.ageYears}` : null,
    profile.heightCm !== null ? `Height: ${formatHeightCm(profile.heightCm)}` : null,
  ].filter((detail): detail is string => detail !== null);
  const bmi = calculateBmi(profile.heightCm, latestWeight?.weightKg ?? null);

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
    } catch (error) {
      // The account is signed out locally either way; tell the user if the server call failed.
      showToast(errorMessage(error, 'Signed out on this device.'), 'info');
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  return (
    <div className="page page--wide profile-overview" data-testid="profile-overview">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label="Weekly plan" onClick={onBack} />
      </nav>

      {/* Compact identity: picture on the left, details on the right (stacks on very narrow screens). */}
      <section className="overview-identity" aria-labelledby="overview-name">
        <button
          type="button"
          className="icon-button overview-identity__edit"
          onClick={() => setEditorOpen(true)}
          aria-label="Edit Profile"
          title="Edit Profile"
          data-testid="overview-edit"
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
        <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={72} className="overview-identity__avatar" />
        <div className="overview-identity__info">
          <div className="overview-identity__headline">
            <p className="eyebrow overview-identity__eyebrow">Profile settings</p>
            <h1 id="overview-name" className="overview-identity__name">
              {profile.name}
            </h1>
            <span className="overview-identity__gender">{getGenderLabel(profile.gender)}</span>
          </div>
          <dl className="overview-facts">
            <div className="overview-fact" data-testid="overview-details">
              <dt>Age</dt>
              <dd>{profile.ageYears !== null ? profile.ageYears : <span className="muted">—</span>}</dd>
            </div>
            <div className="overview-fact" data-testid="overview-height">
              <dt>Height</dt>
              <dd>{profile.heightCm !== null ? formatHeightCm(profile.heightCm) : <span className="muted">—</span>}</dd>
            </div>
            <div className="overview-fact" data-testid="overview-weight">
              <dt>Weight</dt>
              <dd>{latestWeight ? latestWeightLabel : <span className="muted">—</span>}</dd>
            </div>
            <div className="overview-fact" data-testid="overview-bmi">
              <dt>BMI</dt>
              <dd>{bmi ? formatBmi(bmi) : <span className="muted">—</span>}</dd>
            </div>
          </dl>
          {details.length === 0 && <p className="overview-identity__hint">Add age and height in Edit Profile.</p>}
        </div>
      </section>

      <h2 className="section__title overview-stats__title">Your metrics</h2>
      <div className="overview-stats" aria-label="Fitness statistics">
        <MetricCard id="consistency" label="Consistency" icon={<Gauge size={14} aria-hidden="true" />} value={formatPercentage(monthStats.percentage)} hint="This month" testId="overview-consistency" />
        <MetricCard id="streak" label="Streak" icon={<Flame size={14} aria-hidden="true" />} value={formatStreak(streak)} hint="Current" testId="overview-streak" />
        <MetricCard id="visits" label="Gym visits" icon={<Dumbbell size={14} aria-hidden="true" />} value={String(monthStats.visits)} hint={currentMonth.label} testId="overview-visits" />
        <MetricCard id="weight" label="Weight" icon={<Scale size={14} aria-hidden="true" />} value={latestWeightLabel} hint="Latest" />
      </div>

      <ProgressSummary profileId={profile.id} todayKey={todayKey} attendance={attendance} context={context} />

      <BodyWeightSection
        profile={profile}
        todayKey={todayKey}
        onToast={showToast}
        onOpenWeightData={onOpenWeightData}
        onOpenMonthlyStatistics={onOpenMonthlyStatistics}
      />

      <DeviceSettingsCard />

      <section className="overview-actions" aria-label="Profile and account">
        <button type="button" className="button button--ghost" onClick={onSwitchProfile} data-testid="overview-switch-profile">
          <Users size={18} aria-hidden="true" /> Switch Profile
        </button>
        <button type="button" className="button button--ghost button--danger-text" onClick={() => setLogoutOpen(true)} data-testid="overview-logout">
          <LogOut size={18} aria-hidden="true" /> Logout Account
        </button>
      </section>

      <ProfileModal
        isOpen={editorOpen}
        profile={profile}
        streakDays={streak}
        onClose={() => setEditorOpen(false)}
        onSave={async (input) => {
          await onUpdateProfile(input);
          setEditorOpen(false);
          showToast('Profile updated');
        }}
        onDelete={async () => {
          await onDeleteProfile();
        }}
      />
      <ConfirmDialog
        isOpen={logoutOpen}
        title="Log out of GymTrack?"
        description="You’ll be signed out of this account on this device. Your profiles and workouts stay saved in the cloud. To use another profile without logging out, choose Switch Profile instead."
        confirmLabel={loggingOut ? 'Logging out…' : 'Logout Account'}
        icon={<LogOut size={24} aria-hidden="true" />}
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void confirmLogout()}
      />
      <Toast toast={toast} />
    </div>
  );
}

interface MetricCardProps {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  hint: string;
  testId?: string;
}

function MetricCard({ id, label, icon, value, hint, testId }: MetricCardProps) {
  return (
    <div className="overview-stat" data-testid={`metric-${id}`}>
      <span className="overview-stat__label">
        {icon} {label}
      </span>
      <AnimatedNumber className="overview-stat__value" value={value} data-testid={testId} />
      <span className="overview-stat__hint">{hint}</span>
    </div>
  );
}
