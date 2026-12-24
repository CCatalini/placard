import { withSupabase } from '@supabase/server';

import { deletePhotos } from './photos.ts';

/**
 * Deletes the account of whoever calls it, with everything in it.
 * GET answers { available: true }, so the app knows that it is published.
 */
export default {
  fetch: withSupabase({ auth: 'user' }, async (request, { supabaseAdmin, userClaims }) => {
    if (request.method === 'GET') return Response.json({ available: true });
    if (request.method !== 'POST') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }
    // Only ever the caller's own id: nothing of the request is read.
    const userId = userClaims!.id;
    try {
      // First the photos, which the database doesn't delete by itself. If something
      // fails halfway, the account is still there to try again.
      await deletePhotos(supabaseAdmin.storage.from('garment-photos'), userId);
      // Every table goes with the user: on delete cascade.
      const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
      // Already gone: an earlier try worked, but its answer got lost.
      if (error && error.code !== 'user_not_found') throw error;
      return Response.json({ deleted: true });
    } catch (error) {
      console.error('delete-account', error);
      return Response.json({ error: 'unavailable' }, { status: 500 });
    }
  }),
};
