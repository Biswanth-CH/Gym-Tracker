import { DataGate } from '../components/DataGate';
import { EXERCISES_BY_ID } from '../constants/exerciseLibrary';
import { ExerciseLibraryPage, LeaderboardPage, SharedExercisePage, SharedTimerPage, VideosPage } from '../pages';
import { tablesFor } from '../store/routeTables';
import type { HubRoute, Profile, Route } from '../types/gym';

/** The shared Profiles section: leaderboard, exercise reference and a rest timer anyone can use. */
export function HubScreens({ route, profiles, navigate }: { route: Exclude<HubRoute, { name: 'profiles' | 'profile-new' }>; profiles: Profile[]; navigate: (route: Route) => void }) {
  if (route.name === 'leaderboard') {
    return (
      <DataGate page={route.name} needs={tablesFor(route)}>
        {() => <LeaderboardPage profiles={profiles} onOpenProfile={(profile) => navigate({ name: 'dashboard', profileId: profile.id })} />}
      </DataGate>
    );
  }
  if (route.name === 'videos') {
    return (
      <DataGate page={route.name} needs={tablesFor(route)}>
        {() => <VideosPage muscleId={route.muscleId} regionId={route.regionId} navigate={navigate} />}
      </DataGate>
    );
  }
  if (route.name === 'shared-timer') return <SharedTimerPage />;
  if (route.name === 'shared-exercise') {
    const exercise = EXERCISES_BY_ID.get(route.exerciseId);
    if (exercise) return <SharedExercisePage key={exercise.id} exercise={exercise} onBack={() => navigate({ name: 'shared-exercises' })} />;
  }
  return <ExerciseLibraryPage shared onSelectMuscleGroup={() => undefined} onSelectExercise={(exercise) => navigate({ name: 'shared-exercise', exerciseId: exercise.id })} />;
}
