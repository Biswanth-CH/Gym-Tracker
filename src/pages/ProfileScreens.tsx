import type { ReactNode } from 'react';
import { DataGate } from '../components/DataGate';
import { EXERCISES_BY_ID, exerciseTargetsRegion } from '../constants/exerciseLibrary';
import { MUSCLE_GROUPS_BY_ID, getMuscleRegion, isMuscleGroupId } from '../constants/muscleGroups';
import { useProfileLocks } from '../hooks/useProfileLocks';
import { useWorkoutPlan } from '../hooks/useWorkoutPlan';
import {
  ConsistencyTrackerPage,
  DayDetailsPage,
  EditProfilePage,
  FeedbackPage,
  ExerciseDetailsPage,
  ExerciseFormVideosPage,
  ExerciseLibraryPage,
  MonthlyStatisticsPage,
  MuscleGroupPage,
  MuscleRegionPage,
  ProfileDashboard,
  ProfileOverviewPage,
  ProfilePinGatePage,
  SecurityPage,
  TodayLogPage,
  WeightDataPage,
} from '../pages';
import type { LockedArea } from '../services/tabLocks';
import { tablesFor } from '../store/routeTables';
import type { HubRoute, Profile, ProfileInput, Route } from '../types/gym';
import { activeNavTab } from '../utils/navTabs';
import { videosRoute } from '../utils/videoPlaces';
import { allowedExerciseIdsByRegion } from '../utils/workoutSelection';

/** The part of the profile a page belongs to, for the PIN lock. */
function areaOf(route: Exclude<Route, HubRoute>): LockedArea {
  if (route.name === 'security') return 'security';
  const tab = activeNavTab(route);
  return tab === 'profiles' ? 'weekly' : tab;
}

export type NotFoundRenderer = (title: string, message: string, actionLabel: string, onAction: () => void) => ReactNode;

/** The pages of one profile. */
export function ProfileScreens({
  profile,
  route,
  navigate,
  goHome,
  notFound,
  onUpdateProfile,
  onDeleteProfile,
}: {
  profile: Profile;
  route: Exclude<Route, HubRoute>;
  navigate: (route: Route, options?: { replace?: boolean }) => void;
  goHome: () => void;
  notFound: NotFoundRenderer;
  onUpdateProfile: (input: ProfileInput) => Promise<void>;
  onDeleteProfile: () => Promise<void>;
}) {
  const { activeDays } = useWorkoutPlan(profile.id);
  const { isAreaLockedNow, openArea } = useProfileLocks();
  const profileId = profile.id;
  const openDashboard = () => navigate({ name: 'dashboard', profileId });
  const openOverview = () => navigate({ name: 'overview', profileId });
  const openLibrary = () => navigate({ name: 'library', profileId });

  // What is locked shows nothing but the PIN screen, also when it is opened directly or after a reload.
  const area = areaOf(route);
  if (isAreaLockedNow(profileId, area)) {
    return (
      <ProfilePinGatePage
        key={`${profileId}:${area}`}
        profile={profile}
        area={area}
        backLabel={area === 'security' ? 'Profile' : 'Profiles'}
        onBack={area === 'security' ? openOverview : goHome}
        onUnlocked={() => openArea(profileId, area)}
      />
    );
  }

  return <DataGate page={route.name} needs={tablesFor(route)}>{page}</DataGate>;

  function page(): ReactNode {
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
          onOpenEdit={() => navigate({ name: 'profile-edit', profileId })}
          onSave={onUpdateProfile}
          onOpenBody={() => navigate({ name: 'profile-edit', profileId, step: 'body' })}
          onOpenLook={() => navigate({ name: 'profile-edit', profileId, step: 'look' })}
          onOpenSecurity={() => navigate({ name: 'security', profileId })}
          onOpenFeedback={() => navigate({ name: 'feedback', profileId })}
          onSwitchProfile={goHome}
        />
      );
    }

    if (route.name === 'feedback') return <FeedbackPage onBack={() => navigate({ name: 'overview', profileId })} />;

    if (route.name === 'security') return <SecurityPage key={profileId} profile={profile} onBack={openOverview} />;

    if (route.name === 'profile-edit') {
      return (
        <EditProfilePage
          key={profileId}
          profile={profile}
          step={route.step}
          onDone={() => navigate({ name: 'overview', profileId }, { replace: true })}
          onSave={onUpdateProfile}
          onDelete={onDeleteProfile}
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
      const backLabel = backToOverview ? 'Profile' : 'Track';
      const goBack = backToOverview ? openOverview : () => navigate({ name: 'consistency', profileId });
      return route.name === 'weight-data' ? (
        <WeightDataPage key={profileId} profile={profile} backLabel={backLabel} onBack={goBack} />
      ) : (
        <MonthlyStatisticsPage key={profileId} profile={profile} backLabel={backLabel} onBack={goBack} />
      );
    }

    /* ---------- Full exercise library (not limited by the active split) ---------- */
    if (route.name === 'library' || route.name === 'library-favorites') {
      return (
        <ExerciseLibraryPage
          key={route.name}
          profileId={profileId}
          view={route.name === 'library-favorites' ? 'favorites' : 'all'}
          backLabel={route.name === 'library-favorites' ? 'Exercises' : undefined}
          onBack={route.name === 'library-favorites' ? () => navigate({ name: 'library', profileId }) : undefined}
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
            profile={profile}
            onSeeVideos={() => navigate({ name: 'videos', muscleId: libraryMuscleId })}
            backLabel="Exercises"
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
            onSeeVideos={() => navigate({ name: 'videos', muscleId: libraryMuscleId, regionId: libraryRegionId })}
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
            onSeeAll={() => navigate(videosRoute({ kind: 'exercise', id: libraryExercise.id }))}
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
          profile={profile}
          onSeeVideos={() => navigate({ name: 'videos', muscleId })}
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
          onSeeVideos={() => navigate({ name: 'videos', muscleId, regionId })}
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
        <ExerciseFormVideosPage key={`${profileId}:${exercise.id}:form`} profile={profile} group={group} region={region} exercise={exercise} onBack={() => navigate(exerciseRoute)} onSeeAll={() => navigate(videosRoute({ kind: 'exercise', id: exercise.id }))} />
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
}
