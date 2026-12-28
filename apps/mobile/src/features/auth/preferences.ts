import type { User } from '@supabase/supabase-js';

import { CRASHES_POLICY_VERSION } from '@/features/privacy/policy';
import { supabase } from '@/lib/supabase';

// They live in the metadata of the account, which comes with the session: the
// app knows them as soon as it opens, without another request.
type Metadata = {
  /** When she finished the welcome. */
  welcomed_at?: string;
  /** Version of the privacy policy she accepted. */
  privacy_version?: string;
  shares_usage?: boolean;
};

export type Preferences = {
  isWelcomed: boolean;
  /** null while she hasn't been asked. */
  sharesUsage: boolean | null;
  /** Whether she agreed to share usage knowing that it includes crashes. */
  sharesCrashes: boolean;
};

export function readPreferences(user: User): Preferences {
  const { welcomed_at, privacy_version, shares_usage } = user.user_metadata as Metadata;
  return {
    isWelcomed: Boolean(welcomed_at),
    sharesUsage: shares_usage ?? null,
    // Versions are dates, so they compare as text.
    sharesCrashes: shares_usage === true && (privacy_version ?? '') >= CRASHES_POLICY_VERSION,
  };
}

/** The session updates by itself with what was saved. */
export async function savePreferences(changes: Metadata): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: changes });
  if (error) throw error;
}
