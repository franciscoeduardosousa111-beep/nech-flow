import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DatabaseStatus } from '../src/types';

/**
 * Server-only Supabase client factory.
 * Never import this module in frontend (`src/components/*` or `src/App.tsx`).
 * Never simulates a database connection when environment variables are absent.
 */

export function getSupabaseStatus(): DatabaseStatus {
  const missingEnvVars: string[] = [];

  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const encryptionKey = process.env.NECH_ENCRYPTION_KEY?.trim();

  if (!url) missingEnvVars.push('SUPABASE_URL');
  if (!anonKey) missingEnvVars.push('SUPABASE_ANON_KEY');
  if (!serviceRoleKey) missingEnvVars.push('SUPABASE_SERVICE_ROLE_KEY');

  const configured = missingEnvVars.length === 0;

  return {
    provider: 'supabase_postgres',
    configured,
    mode: configured ? 'supabase_ready' : 'unconfigured_sandbox',
    missingEnvVars,
    encryptionConfigured: Boolean(encryptionKey && encryptionKey.length >= 16),
  };
}

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Administrative server-side Supabase client (bypasses RLS ONLY for trusted
 * backend operations such as AI webhook ingestion and global SuperAdmin tasks).
 * All tenant queries MUST still enforce company_id explicitly via tenantRepository.ts.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  const status = getSupabaseStatus();
  if (!status.configured) {
    throw new Error(
      `DATABASE_NOT_CONFIGURED: Variáveis ausentes no servidor (${status.missingEnvVars.join(', ')}).`
    );
  }

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(
      process.env.SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }

  return cachedAdminClient;
}

/**
 * Per-request user-scoped Supabase client using the user's Bearer JWT.
 * All queries executed through this client enforce PostgreSQL Row Level Security (RLS).
 */
export function getSupabaseUserClient(accessToken: string): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      'DATABASE_NOT_CONFIGURED: SUPABASE_URL e SUPABASE_ANON_KEY são obrigatórios.'
    );
  }

  if (!accessToken || !accessToken.trim()) {
    throw new Error('AUTH_TOKEN_REQUIRED: Token JWT de usuário não fornecido.');
  }

  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken.trim()}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
