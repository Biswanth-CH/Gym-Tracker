import type { Route } from '../types/gym';
import type { LoadKey } from './cloudStore';

/** What a page needs before it can be drawn without showing something as empty that is only not here yet. */
export function tablesFor(route: Route): readonly LoadKey[] {
  switch (route.name) {
    case 'dashboard':
      return ['attendance_records', 'body_weight_entries', 'profile_workout_plans', 'account_workout_split_templates', 'account_split_day_backgrounds'];
    case 'today':
    case 'overview':
      return ['attendance_records', 'body_weight_entries', 'profile_workout_plans'];
    case 'profile-edit':
      return ['attendance_records', 'body_weight_entries', 'account_background_images'];
    case 'consistency':
      return ['attendance_records:all', 'body_weight_entries', 'daily_exercise_selections', 'profile_workout_plans'];
    case 'leaderboard':
    case 'monthly-statistics':
      return ['attendance_records:all'];
    case 'videos':
      return ['exercise_form_videos', 'account_hidden_form_videos'];
    case 'weight-data':
      return ['body_weight_entries:all'];
    case 'day':
    case 'muscle':
      return ['profile_workout_plans', 'account_workout_split_templates', 'account_split_day_backgrounds'];
    case 'library':
    case 'library-favorites':
      return ['profile_favorite_exercises'];
    case 'region':
    case 'library-region':
      return ['profile_workout_plans', 'profile_favorite_exercises', 'daily_exercise_selections', 'exercise_personal_records'];
    case 'exercise':
    case 'library-exercise':
      return ['profile_workout_plans', 'profile_favorite_exercises', 'daily_exercise_selections', 'exercise_personal_records', 'exercise_set_templates', 'daily_set_tracker_states'];
    default:
      return [];
  }
}
