import { createClient as createSupabaseClient } from '@supabase/supabase-js';

let client: ReturnType<typeof createSupabaseClient> | null = null;

/**
 * Get a singleton Supabase client for the SuperWorld game server.
 * Uses the same Sparktory Supabase project with the `superworld` schema.
 */
export function getSupabase() {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables'
    );
  }

  client = createSupabaseClient(url, key, {
    db: { schema: 'superworld' },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return client;
}

/**
 * Get a client scoped to the public schema (for profiles, subscriptions, etc.)
 */
export function getPublicSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables'
    );
  }

  return createSupabaseClient(url, key, {
    db: { schema: 'public' },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Create a user-scoped client (for RLS-enforced queries from player context).
 * Pass the user's JWT access token from their session.
 */
export function getUserSupabase(accessToken: string) {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables'
    );
  }

  return createSupabaseClient(url, anonKey, {
    db: { schema: 'superworld' },
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}
