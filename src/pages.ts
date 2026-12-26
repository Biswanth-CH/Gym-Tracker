import { lazyPage } from './utils/lazyPage';
import { whenIdle } from './utils/whenIdle';

/*
 * Every page is its own download. The first screen loads alone, and the others follow while the
 * app is idle (preloadPages), so a tap never waits for one.
 */

export const SignedInApp = lazyPage(() => import('./SignedInApp').then((module) => module.SignedInApp));
export const HubScreens = lazyPage(() => import('./pages/HubScreens').then((module) => module.HubScreens));
export const ProfileScreens = lazyPage(() => import('./pages/ProfileScreens').then((module) => module.ProfileScreens));
export const ProfileDashboard = lazyPage(() => import('./pages/ProfileDashboard').then((module) => module.ProfileDashboard));
export const ProfilePinGatePage = lazyPage(() => import('./pages/ProfilePinGatePage').then((module) => module.ProfilePinGatePage));
export const ConsistencyTrackerPage = lazyPage(() => import('./pages/ConsistencyTrackerPage').then((module) => module.ConsistencyTrackerPage));
export const ProfileOverviewPage = lazyPage(() => import('./pages/ProfileOverviewPage').then((module) => module.ProfileOverviewPage));
export const ExerciseLibraryPage = lazyPage(() => import('./pages/ExerciseLibraryPage').then((module) => module.ExerciseLibraryPage));
export const DayDetailsPage = lazyPage(() => import('./pages/DayDetailsPage').then((module) => module.DayDetailsPage));
export const MuscleGroupPage = lazyPage(() => import('./pages/MuscleGroupPage').then((module) => module.MuscleGroupPage));
export const MuscleRegionPage = lazyPage(() => import('./pages/MuscleRegionPage').then((module) => module.MuscleRegionPage));
export const ExerciseDetailsPage = lazyPage(() => import('./pages/ExerciseDetailsPage').then((module) => module.ExerciseDetailsPage));
export const TodayLogPage = lazyPage(() => import('./pages/TodayLogPage').then((module) => module.TodayLogPage));
export const LeaderboardPage = lazyPage(() => import('./pages/LeaderboardPage').then((module) => module.LeaderboardPage));
export const VideosPage = lazyPage(() => import('./pages/VideosPage').then((module) => module.VideosPage));
export const SharedExercisePage = lazyPage(() => import('./pages/SharedExercisePage').then((module) => module.SharedExercisePage));
export const SharedTimerPage = lazyPage(() => import('./pages/SharedTimerPage').then((module) => module.SharedTimerPage));
export const WeightDataPage = lazyPage(() => import('./pages/WeightDataPage').then((module) => module.WeightDataPage));
export const MonthlyStatisticsPage = lazyPage(() => import('./pages/MonthlyStatisticsPage').then((module) => module.MonthlyStatisticsPage));
export const NewProfilePage = lazyPage(() => import('./pages/NewProfilePage').then((module) => module.NewProfilePage));
export const EditProfilePage = lazyPage(() => import('./pages/EditProfilePage').then((module) => module.EditProfilePage));
export const SecurityPage = lazyPage(() => import('./pages/SecurityPage').then((module) => module.SecurityPage));
export const FeedbackPage = lazyPage(() => import('./pages/FeedbackPage').then((module) => module.FeedbackPage));
export const ExerciseFormVideosPage = lazyPage(() => import('./pages/ExerciseFormVideosPage').then((module) => module.ExerciseFormVideosPage));

/* Rarely needed: only loaded when shown. */
export const MigrationPage = lazyPage(() => import('./pages/MigrationPage').then((module) => module.MigrationPage));
export const DeletingAccountPage = lazyPage(() => import('./pages/DeletingAccountPage').then((module) => module.DeletingAccountPage));
export const SetupRequiredPage = lazyPage(() => import('./pages/SetupRequiredPage').then((module) => module.SetupRequiredPage));

/** Most likely next first. */
const NEXT = [
  ProfileScreens,
  ProfileDashboard,
  ProfilePinGatePage,
  ConsistencyTrackerPage,
  ProfileOverviewPage,
  ExerciseLibraryPage,
  DayDetailsPage,
  MuscleGroupPage,
  MuscleRegionPage,
  ExerciseDetailsPage,
  TodayLogPage,
  NewProfilePage,
  HubScreens,
  LeaderboardPage,
  VideosPage,
  SharedExercisePage,
  SharedTimerPage,
  WeightDataPage,
  MonthlyStatisticsPage,
  EditProfilePage,
  ExerciseFormVideosPage,
  SecurityPage,
  FeedbackPage,
];

/** Downloads the other pages one after the other while nothing else is going on. */
export function preloadPages(): void {
  let index = 0;
  const step = () => {
    const page = NEXT[index];
    index += 1;
    if (page) void page.preload().finally(() => whenIdle(step));
  };
  whenIdle(step);
}
