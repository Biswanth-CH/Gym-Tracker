import { PROFILE_PHOTO_BUCKET, getSupabase } from '../../lib/supabaseClient';
import { CloudError, ensureOk, toCloudError } from './cloudErrors';
import { isMissingFunctionError } from './profileLockQueries';

/*
 * Deleting an account, in the only order that works: the data, then the pictures (the database
 * protects a picture while a card uses it), then the login (Supabase refuses to delete the login
 * of someone who still owns files). Every step can be repeated, so a try that broke off half-way
 * is finished by starting again.
 */

/** Supabase lists and deletes at most this many files at a time. */
const MAX_FILES = 1000;

async function run(name: 'delete_account_data' | 'delete_account'): Promise<void> {
  const { error } = await getSupabase().rpc(name);
  if (!error) return;
  if (isMissingFunctionError(error)) throw new CloudError('Deleting an account isn’t switched on yet', 'unknown', error.code);
  // 22023: the function's own words.
  if (error.code === '22023') throw new CloudError(error.message, 'validation', error.code);
  throw toCloudError(error, 'Could not delete the account. Try again.');
}

/** Profiles, workouts, weights and splits of the signed-in account. */
export const deleteAccountData = () => run('delete_account_data');

/** The login itself. The database refuses while there are pictures left. */
export const deleteLogin = () => run('delete_account');

/** Every file below a folder. A list isn't recursive, and folders in it have no id. */
async function filesBelow(folder: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += MAX_FILES) {
    const listed = await getSupabase().storage.from(PROFILE_PHOTO_BUCKET).list(folder, { limit: MAX_FILES, offset });
    const entries = (ensureOk(listed, 'Could not list your pictures.') ?? []) as Array<{ name: string; id: string | null }>;
    for (const { name, id } of entries) {
      const path = `${folder}/${name}`;
      if (id === null) files.push(...(await filesBelow(path)));
      else files.push(path);
    }
    if (entries.length < MAX_FILES) return files;
  }
}

/** Every picture of the account: all its files are below a folder named after its id. */
export async function deleteAccountPictures(userId: string): Promise<void> {
  const files = await filesBelow(userId);
  for (let start = 0; start < files.length; start += MAX_FILES) {
    ensureOk(await getSupabase().storage.from(PROFILE_PHOTO_BUCKET).remove(files.slice(start, start + MAX_FILES)), 'Could not delete your pictures.');
  }
}
