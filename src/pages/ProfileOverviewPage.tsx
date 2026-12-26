import { useMemo, useState } from 'react';
import { BarChart3, Flame, Github, Globe, Lock, LogOut, Palette, Pencil, Scale, Star, Trash2, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DeleteAccountDialog } from '../components/DeleteAccountForm';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { ProfilePhotoViewer } from '../components/ProfilePhotoViewer';
import { Toast } from '../components/Toast';
import { useAttendanceTracker } from '../hooks/useAttendanceTracker';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useToast } from '../hooks/useToast';
import { errorMessage } from '../services/cloud/cloudErrors';
import type { Profile, ProfileInput } from '../types/gym';
import { calculateCurrentStreak, calculateMonthStats, formatPercentage, getTrackedMonths } from '../utils/consistencyUtils';
import { calculateBmi, formatFeetInches } from '../utils/profileDetails';
import { formatNumber } from '../utils/workoutUtils';
import { DeviceSettingsCard } from '../components/AppStatusNotices';
import { OverviewFacts, type OverviewFact } from '../components/OverviewFacts';
import { getGenderLabel } from '../constants/profileOptions';
import { LinkRow, SettingsCard, SettingsRow } from '../components/ui/SettingsRow';
import { MAKER } from '../constants/maker';
import { TabHeader } from '../components/TabHeader';
import { DEFAULT_PROFILE_THEME, getProfileTheme } from '../constants/profileThemes';
import { useProfileLocks } from '../hooks/useProfileLocks';

interface ProfileOverviewPageProps {
  profile: Profile;
  /** Profile is a tab root: no back button (kept for callers). */
  onBack?: () => void;
  onOpenWeightData: () => void;
  onOpenMonthlyStatistics: () => void;
  /** Opens Edit profile as its own page. */
  onOpenEdit: () => void;
  /** Saves a new profile picture, or none. */
  onSave: (input: ProfileInput) => Promise<void>;
  /** Opens Edit profile on its Body step: age and height. */
  onOpenBody: () => void;
  /** Opens Edit profile on its Look step. */
  onOpenLook: () => void;
  onOpenSecurity: () => void;
  onOpenFeedback: () => void;
  /** Back to the Profiles page. Keeps the Supabase session. */
  onSwitchProfile: () => void;
}

/** Longer names don't fit between the picture and the pencil on a small phone. */
const LONG_NAME = 12;

/** Profile Settings for the active profile: details, key stats, summaries, body weight, device and account actions. */
export function ProfileOverviewPage({
  profile,
  onOpenWeightData,
  onOpenMonthlyStatistics,
  onOpenEdit,
  onSave,
  onOpenBody,
  onOpenLook,
  onOpenSecurity,
  onOpenFeedback,
  onSwitchProfile,
}: ProfileOverviewPageProps) {
  const { signOut } = useAuth();
  const { isProfileLocked } = useProfileLocks();
  const { toast, showToast } = useToast();
  const { todayKey, attendance, context } = useAttendanceTracker(profile, showToast);
  const { entries } = useBodyWeight(profile.id);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentMonth = useMemo(() => getTrackedMonths(todayKey, 1)[0], [todayKey]);
  const monthStats = useMemo(() => calculateMonthStats(currentMonth, attendance, context), [currentMonth, attendance, context]);
  const streak = useMemo(() => calculateCurrentStreak(attendance, context), [attendance, context]);
  const latestWeight = entries.length > 0 ? entries[entries.length - 1] : null;
  const latestWeightLabel = latestWeight ? `${formatNumber(Math.round(latestWeight.weightKg * 10) / 10)} kg` : '-';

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

  // What is missing says "Add" and opens where it is entered. BMI follows from height and weight.
  const facts: OverviewFact[] = [
    { label: 'Weight', value: latestWeight && latestWeightLabel, onAdd: onOpenWeightData, testId: 'overview-weight' },
    {
      label: 'Height',
      value: profile.heightCm !== null && formatFeetInches(profile.heightCm),
      onAdd: onOpenBody,
      testId: 'overview-height',
    },
    { label: 'Age', value: profile.ageYears !== null && `${profile.ageYears} yrs`, onAdd: onOpenBody, testId: 'overview-details' },
    { label: 'BMI', value: bmi ? bmi.value.toFixed(1) : '-', note: bmi?.category, tone: bmi?.category.toLowerCase(), testId: 'overview-bmi' },
  ];

  return (
    <div className="page profile-overview" data-testid="profile-overview">
      <TabHeader title="Profile" />
      <SettingsCard label="You">
        <div className={`profile-head${profile.name.length > LONG_NAME ? ' is-long' : ''}`}>
          <button type="button" className="profile-head__avatar" onClick={() => setPhotoOpen(true)} aria-label="Open the profile picture" data-testid="overview-photo">
            <ProfileAvatar seed={profile.id} name={profile.name} photoUrl={profile.photoUrl} size={76} />
          </button>
          <div className="profile-head__text">
            <h2 className="profile-head__name">{profile.name}</h2>
            {profile.gender !== 'PREFER_NOT_TO_SAY' && (
              <p className="profile-head__gender" data-testid="overview-gender">
                {getGenderLabel(profile.gender)}
              </p>
            )}
            <p className="profile-head__month" data-testid="overview-consistency">
              <Flame size={16} aria-hidden="true" /> 
              <span>
                <span className="keep-together">{streak === 1 ? '1 day' : `${streak} days`} streak ·</span> <span className="keep-together">{formatPercentage(monthStats.percentage)} this month</span>
              </span>
            </p>
          </div>
          <button type="button" className="profile-head__edit" onClick={onOpenBody} aria-label="Edit age and height" data-testid="overview-edit-body">
            <Pencil size={16} aria-hidden="true" />
          </button>
        </div>
        <OverviewFacts items={facts} />
      </SettingsCard>

      <SettingsCard title="General">
        <SettingsRow icon={<Pencil size={20} />} label="Edit profile" onClick={onOpenEdit} testId="overview-edit" />
        <SettingsRow icon={<Scale size={20} />} label="Weight history" value={latestWeight ? latestWeightLabel : 'None yet'} onClick={onOpenWeightData} testId="overview-weight-history" />
        <SettingsRow icon={<BarChart3 size={20} />} label="Monthly statistics" onClick={onOpenMonthlyStatistics} testId="overview-statistics" />
      </SettingsCard>

      <SettingsCard title="Appearance">
        <SettingsRow
          icon={<Palette size={20} />}
          label="Theme"
          value={profile.customThemeColor ? 'Custom' : getProfileTheme(profile.themeKey ?? DEFAULT_PROFILE_THEME).label}
          onClick={onOpenLook}
          testId="overview-theme"
        />
      </SettingsCard>

      <DeviceSettingsCard />

      <SettingsCard title="Security">
        <SettingsRow icon={<Lock size={20} />} label="PIN and tabs" value={isProfileLocked(profile.id) ? 'On' : 'Off'} onClick={onOpenSecurity} testId="overview-security" />
      </SettingsCard>

      <SettingsCard title="Feedback">
        <SettingsRow icon={<Star size={20} />} label="Rate and suggest" onClick={onOpenFeedback} testId="overview-feedback" />
      </SettingsCard>

      <SettingsCard title="About" value={MAKER.credit} testId="overview-about">
        <LinkRow icon={<Github size={20} />} label="GitHub" hint={MAKER.githubName} href={MAKER.github} testId="overview-github" />
        <LinkRow icon={<Globe size={20} />} label="Portfolio" hint="My work" href={MAKER.portfolio} testId="overview-portfolio" />
      </SettingsCard>

      <SettingsCard label="Account">
        <SettingsRow icon={<Users size={20} />} label="Switch profile" onClick={onSwitchProfile} testId="overview-switch-profile" />
        <SettingsRow icon={<LogOut size={20} />} label="Log out" tone="danger" onClick={() => setLogoutOpen(true)} testId="overview-logout" />
        <SettingsRow icon={<Trash2 size={20} />} label="Delete account" tone="danger" onClick={() => setDeleteOpen(true)} testId="overview-delete-account" />
      </SettingsCard>

      <ConfirmDialog
        isOpen={logoutOpen}
        title="Log out of GymTrack?"
        description="You sign out on this device only. Your profiles and workouts stay saved."
        confirmLabel={loggingOut ? 'Logging out…' : 'Log out'}
        icon={<LogOut size={24} aria-hidden="true" />}
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void confirmLogout()}
      />
      <DeleteAccountDialog isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} />
      <ProfilePhotoViewer
        profile={profile}
        isOpen={photoOpen}
        onClose={() => setPhotoOpen(false)}
        onSave={onSave}
        onSaved={(message) => {
          setPhotoOpen(false);
          showToast(message);
        }}
      />
      <Toast toast={toast} />
    </div>
  );
}
