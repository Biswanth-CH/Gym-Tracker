import { getSupabase } from '../../lib/supabaseClient';
import { CloudError, toCloudError } from './cloudErrors';

export const FEEDBACK_MAX_LENGTH = 2000;

export interface Feedback {
  /** Made on this device, once per feedback: sending the same one again can't store it twice. */
  id: string;
  rating: number;
  message: string;
}

/** The function comes with a migration that is run by hand, so it may not be there yet. */
function isMissing(error: { code?: string; message?: string }): boolean {
  return error.code === 'PGRST202' || error.code === '42883' || /could not find the function/i.test(error.message ?? '');
}

export async function sendFeedback({ id, rating, message }: Feedback): Promise<void> {
  const { error } = await getSupabase().rpc('submit_feedback', { p_id: id, p_rating: rating, p_message: message.trim() });
  if (!error) return;
  if (isMissing(error)) throw new CloudError('Feedback isn’t switched on yet', 'unknown', error.code);
  // 22023: the function's own words, such as too many in one day.
  if (error.code === '22023') throw new CloudError(error.message, 'validation', error.code);
  throw toCloudError(error, 'Could not send it. Try again.');
}
