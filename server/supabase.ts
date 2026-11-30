import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Request } from 'express';

function firstValid(...values: Array<string | undefined>): string {
  return values.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() ?? '';
}

// Read lazily: ESM imports evaluate before server.ts calls dotenv.config().
export const serverSupabaseEnv = {
  get url(): string {
    return firstValid(process.env.SUPABASE_URL, process.env.VITE_SUPABASE_URL, process.env.VITE_PUBLIC_SUPABASE_URL).replace(/\/+$/, '');
  },
  get anonKey(): string {
    return firstValid(
      process.env.SUPABASE_ANON_KEY,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      process.env.VITE_SUPABASE_ANON_KEY,
      process.env.VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      process.env.VITE_PUBLIC_SUPABASE_ANON_KEY
    );
  },
};

export function isServerSupabaseConfigured(): boolean {
  return /^https?:\/\//.test(serverSupabaseEnv.url) && serverSupabaseEnv.anonKey.length > 0;
}

/**
 * Creates a request-scoped client that carries the caller's JWT, so every query
 * and RPC runs as that user and stays subject to Row Level Security.
 */
export function createUserScopedClient(accessToken: string): SupabaseClient {
  return createClient(serverSupabaseEnv.url, serverSupabaseEnv.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export type AuthResolution =
  | { kind: 'anonymous' }
  | { kind: 'invalid'; reason: string }
  | { kind: 'authenticated'; user: User; client: SupabaseClient };

export async function resolveSupabaseUser(req: Request): Promise<AuthResolution> {
  const token = extractBearerToken(req);
  if (!token) return { kind: 'anonymous' };
  if (!isServerSupabaseConfigured()) return { kind: 'invalid', reason: 'Supabase belum dikonfigurasi di server.' };

  const client = createUserScopedClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { kind: 'invalid', reason: 'Sesi Supabase tidak valid atau sudah kedaluwarsa.' };
  }
  return { kind: 'authenticated', user: data.user, client };
}

export type OrgPermissionResult = 'granted' | 'denied' | 'schema_unavailable';

export async function checkOrgPermission(
  client: SupabaseClient,
  organizationId: string,
  permissionCode: string
): Promise<OrgPermissionResult> {
  const { data, error } = await client.rpc('has_org_permission', {
    target_org_id: organizationId,
    perm_code: permissionCode,
  });
  if (error) {
    // PGRST202: function not found; 22P02: org id is not a UUID (local/PIN workspace)
    if (error.code === 'PGRST202' || error.code === '42883' || error.code === '22P02') return 'schema_unavailable';
    return 'denied';
  }
  return data === true ? 'granted' : 'denied';
}

export async function probeSupabase(): Promise<{
  configured: boolean;
  authReachable: boolean;
  databaseReachable: boolean;
  latencyMs: number;
  issues: string[];
}> {
  const started = Date.now();
  const issues: string[] = [];
  if (!isServerSupabaseConfigured()) {
    return { configured: false, authReachable: false, databaseReachable: false, latencyMs: 0, issues: ['SUPABASE_URL / anon key belum diset.'] };
  }

  const headers = { apikey: serverSupabaseEnv.anonKey };
  const timeout = () => AbortSignal.timeout(5000);

  const [authRes, restRes] = await Promise.allSettled([
    fetch(`${serverSupabaseEnv.url}/auth/v1/health`, { headers, signal: timeout() }),
    fetch(`${serverSupabaseEnv.url}/rest/v1/`, { headers, signal: timeout() }),
  ]);

  const authReachable = authRes.status === 'fulfilled' && authRes.value.ok;
  const databaseReachable = restRes.status === 'fulfilled' && restRes.value.status < 500;
  if (!authReachable) issues.push('Supabase Auth tidak dapat dijangkau.');
  if (!databaseReachable) issues.push('Supabase REST/Database tidak dapat dijangkau.');

  return { configured: true, authReachable, databaseReachable, latencyMs: Date.now() - started, issues };
}
