import { useMemo, useState, type ReactNode } from 'react';
import { BarChart3, ChevronRight, Flame, LogOut, Pencil, Plus, Scale, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { Toast } from '../components/Toast';
import { useAttendanceTracker } from '../hooks/useAttendanceTracker';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useToast } from '../hooks/useToast';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { Profile } from '../types/gym';
import { calculateCurrentStreak, calculateMonthStats, formatPercentage, getTrackedMonths } from '../utils/consistencyUtils';
import { calculateBmi, formatBmi, formatHeightBoth } from '../utils/profileDetails';
import { formatNumber } from '../utils/workoutUtils';
import { DeviceSettingsCard } from '../components/AppStatusNotices';

interface ProfileOverviewPageProps {
  profile: Profile;
  /** Profile is a tab root: no back button (kept for callers). */
  onBack?: () => void;
  onOpenWeightData: () => void;
  onOpenMonthlyStatistics: () => void;
  /** Opens Edit profile as its own page. */
  onOpenEdit: () => void;
  /** Back to the Profiles page. Keeps the Supabase session. */
  onSwitchProfile: () => void;
}

/** Profile Settings for the active profile: details, key stats, summaries, body weight, device and account actions. */
export function ProfileOverviewPage({
  profile,
  onOpenWeightData,
  onOpenMonthlyStatistics,
  onOpenEdit,
  onSwitchProfile,
}: ProfileOverviewPageProps) {
  const { signOut } = useAuth();
  const { toast, showToast } = useToast();
  const { todayKey, attendance, context } = useAttendanceTracker(profile, showToast);
  const { entries } = useBodyWeight(profile.id);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentMonth = useMemo(() => getTrackedMonths(todayKey, 1)[0], [todayKey]);
  const monthStats = useMemo(() => calculateMonthStats(currentMonth, attendance, context), [currentMonth, attendance, context]);
  const streak = useMemo(() => calculateCurrentStreak(attendance, context), [attendance, context]);
  const latestWeight = entries.length > 0 ? entries[entries.length - 1] : null;
  const latestWeightLabel = latestWeight ? `${formatNumber(Math.round(latestWeight.weightKg * 10) / 10)} kg` : '—';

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

  type Fact = { key: string; label: string; testId: string; tone?: string };
  const keep = (list: Array<Fact | null>) => list.filter((fact): fact is Fact => fact !== null);
  // Two lines: height and weight, then age and BMI.
  const factRows = [
    keep([
      profile.heightCm !== null ? { key: 'height', label: formatHeightBoth(profile.heightCm), testId: 'overview-height' } : null,
      latestWeight ? { key: 'weight', label: latestWeightLabel, testId: 'overview-weight' } : null,
    ]),
    keep([
      profile.ageYears !== null ? { key: 'age', label: `${profile.ageYears} yrs`, testId: 'overview-details' } : null,
      bmi ? { key: 'bmi', label: `BMI ${formatBmi(bmi)}`, testId: 'overview-bmi', tone: bmi.category.toLowerCase() } : null,
    ]),
  ].filter((row) => row.length > 0);

  return (
    <div className="page profile-overview" data-testid="profile-overview">
      {/* Liquid Glass: compact header (picture, name, facts as chips) then an iOS-style grouped list. */}
      <section className="profile-head" aria-labelledby="overview-name">
        <button type="button" className="profile-head__avatar" onClick={() => onOpenEdit()} aria-label="Edit profile picture and details">
          <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={76} />
        </button>
        <div className="profile-head__text">
          <h1 id="overview-name" className="page-title profile-head__name">
            {profile.name}
          </h1>
          <div className="profile-head__facts">
            {factRows.map((row) => (
              <div key={row[0].key} className="profile-head__facts-row">
                {row.map((fact) => (
                  <span key={fact.key} className={`fact-chip${fact.tone ? ' fact-chip--bmi' : ''}`} data-bmi={fact.tone} data-testid={fact.testId}>
                    {fact.label}
                  </span>
                ))}
              </div>
            ))}
            {(profile.ageYears === null || profile.heightCm === null) && (
              <button type="button" className="fact-chip fact-chip--add" onClick={() => onOpenEdit()}>
                <Plus size={12} aria-hidden="true" /> {profile.ageYears === null && profile.heightCm === null ? 'Add age and height' : profile.ageYears === null ? 'Add age' : 'Add height'}
              </button>
            )}
          </div>
          <p className="profile-head__month" data-testid="overview-consistency">
            <Flame size={13} aria-hidden="true" /> {streak === 1 ? '1 day' : `${streak} days`} streak · {formatPercentage(monthStats.percentage)} this month
          </p>
        </div>
      </section>

      <div className="settings-group" role="group" aria-label="Profile">
        <SettingsRow icon={<Pencil size={18} aria-hidden="true" />} label="Edit profile" hint="Photo, name, body, theme, PIN" onClick={() => onOpenEdit()} testId="overview-edit" />
        <SettingsRow icon={<Scale size={18} aria-hidden="true" />} label="Weight history" hint={latestWeight ? `Latest ${latestWeightLabel}` : 'No entries yet'} onClick={onOpenWeightData} />
        <SettingsRow icon={<BarChart3 size={18} aria-hidden="true" />} label="Monthly statistics" onClick={onOpenMonthlyStatistics} />
      </div>

      <DeviceSettingsCard />

      <div className="settings-group" role="group" aria-label="Profile and account">
        <SettingsRow icon={<Users size={18} aria-hidden="true" />} label="Switch profile" onClick={onSwitchProfile} testId="overview-switch-profile" />
        <SettingsRow icon={<LogOut size={18} aria-hidden="true" />} label="Log out" tone="danger" onClick={() => setLogoutOpen(true)} testId="overview-logout" />
      </div>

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

interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  hint?: string;
  tone?: 'danger';
  onClick: () => void;
  testId?: string;
}

/** One row of a grouped settings list: icon, label, optional hint, chevron. */
function SettingsRow({ icon, label, hint, tone, onClick, testId }: SettingsRowProps) {
  return (
    <button type="button" className={`settings-row${tone === 'danger' ? ' settings-row--danger' : ''}`} onClick={onClick} data-testid={testId}>
      <span className="settings-row__icon">{icon}</span>
      <span className="settings-row__text">
        <span className="settings-row__label">{label}</span>
        {hint && <span className="settings-row__hint">{hint}</span>}
      </span>
      {tone !== 'danger' && <ChevronRight size={18} className="settings-row__chevron" aria-hidden="true" />}
    </button>
  );
}
