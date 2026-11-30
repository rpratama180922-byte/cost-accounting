import { createClient, type AuthChangeEvent, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import { clientEnv } from '../../app/config/env.ts';
import { AppError, toAppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import type { Database } from '../../types/database.ts';

let supabaseInstance: SupabaseClient<Database> | null = null;

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailVerification: boolean;
}

export interface SupabaseConnectionDiagnostics {
  configured: boolean;
  urlValid: boolean;
  authReachable: boolean;
  databaseReachable: boolean;
  storageReachable: boolean | null;
  authenticatedEmail: string | null;
  checkedAt: string;
  latencyMs: number;
  issues: string[];
}

export function isSupabaseConfigured(): boolean {
  return clientEnv.isSupabaseConfigured;
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!clientEnv.isSupabaseConfigured) {
    throw new AppError({
      category: 'AUTHENTICATION',
      code: 'SUPABASE_NOT_CONFIGURED',
      userMessage: 'Supabase authentication and database are not yet configured for this environment.',
      technicalDetail: 'Missing or invalid VITE_SUPABASE_URL (must be HTTP/HTTPS) or VITE_SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY.',
      recoveryGuidance: 'Configure valid VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your environment secrets.',
    });
  }

  if (!supabaseInstance) {
    try {
      supabaseInstance = createClient<Database>(clientEnv.supabaseUrl, clientEnv.supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      });
    } catch (err) {
      throw toAppError(err, 'AUTHENTICATION');
    }
  }

  return supabaseInstance;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<Session> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });

  if (error || !data.session) {
    const mapped = toAppError(error ?? new Error('Invalid login response'), 'AUTHENTICATION');
    logEvent({
      module: 'identity',
      action: 'auth.signInWithPassword',
      resultStatus: 'FAILED',
      errorCode: mapped.code,
      metadata: { email },
    });
    throw mapped;
  }

  logEvent({
    userId: data.user?.id ?? null,
    module: 'identity',
    action: 'auth.signInWithPassword',
    resultStatus: 'SUCCESS',
  });
  return data.session;
}

export async function signUpWithEmailPassword(params: {
  email: string;
  password: string;
  fullName?: string;
  emailRedirectTo?: string;
}): Promise<SignUpResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      emailRedirectTo: params.emailRedirectTo,
      data: {
        full_name: params.fullName?.trim() || params.email.split('@')[0],
      },
    },
  });

  if (error) {
    const mapped = toAppError(error, 'AUTHENTICATION');
    logEvent({
      module: 'identity',
      action: 'auth.signUp',
      resultStatus: 'FAILED',
      errorCode: mapped.code,
      metadata: { email: params.email },
    });
    throw mapped;
  }

  logEvent({
    userId: data.user?.id ?? null,
    module: 'identity',
    action: 'auth.signUp',
    resultStatus: 'SUCCESS',
  });

  return {
    user: data.user ?? null,
    session: data.session ?? null,
    requiresEmailVerification: Boolean(data.user && !data.session),
  };
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.resend({
    type: 'signup',
    email,
  });
  if (error) {
    throw toAppError(error, 'AUTHENTICATION');
  }
}

export async function signOutSession(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const client = getSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) {
    throw toAppError(error, 'AUTHENTICATION');
  }
  logEvent({
    module: 'identity',
    action: 'auth.signOut',
    resultStatus: 'SUCCESS',
  });
}

export async function requestPasswordReset(email: string, redirectTo?: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
  if (error) {
    throw toAppError(error, 'AUTHENTICATION');
  }
  logEvent({
    module: 'identity',
    action: 'auth.resetPasswordForEmail',
    resultStatus: 'SUCCESS',
    metadata: { email },
  });
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw toAppError(error, 'AUTHENTICATION');
  }
  logEvent({
    module: 'identity',
    action: 'auth.updatePassword',
    resultStatus: 'SUCCESS',
  });
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) return null;
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getSession();
  if (error) {
    throw toAppError(error, 'AUTHENTICATION');
  }
  return data.session;
}

export function subscribeAuthChanges(
  callback: (event: AuthChangeEvent, session: Session | null) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }
  try {
    const client = getSupabaseClient();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(callback);
    return () => subscription.unsubscribe();
  } catch {
    return () => {};
  }
}

/**
 * Verifies live Supabase Auth, PostgreSQL PostgREST, and Private Storage availability
 * without revealing any credential values or internal stack traces.
 */
export async function verifySupabaseConnection(): Promise<SupabaseConnectionDiagnostics> {
  const startedAt = Date.now();
  const issues: string[] = [];

  if (!isSupabaseConfigured()) {
    issues.push('VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY is not configured.');
    return {
      configured: false,
      urlValid: false,
      authReachable: false,
      databaseReachable: false,
      storageReachable: null,
      authenticatedEmail: null,
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      issues,
    };
  }

  let authReachable = false;
  let databaseReachable = false;
  let storageReachable: boolean | null = null;
  let authenticatedEmail: string | null = null;

  try {
    const client = getSupabaseClient();
    const { data: sessionRes, error: authErr } = await client.auth.getSession();
    if (authErr) {
      issues.push(`Auth probe failed: ${authErr.message}`);
    } else {
      authReachable = true;
      authenticatedEmail = sessionRes.session?.user?.email ?? null;
    }

    if (sessionRes.session) {
      const { error: dbErr } = await client.from('roles').select('id').limit(1);
      if (dbErr) {
        issues.push(`Database probe failed: ${dbErr.message}`);
      } else {
        databaseReachable = true;
      }

      const { error: stErr } = await client.storage
        .from('transaction-attachments')
        .list('', { limit: 1 });
      if (stErr) {
        storageReachable = false;
        issues.push(`Storage bucket probe failed: ${stErr.message}`);
      } else {
        storageReachable = true;
      }
    } else {
      issues.push('Sign in required to verify RLS-protected PostgreSQL tables and private Storage bucket.');
    }
  } catch (err) {
    issues.push(toAppError(err, 'DATABASE').userMessage);
  }

  return {
    configured: true,
    urlValid: true,
    authReachable,
    databaseReachable,
    storageReachable,
    authenticatedEmail,
    checkedAt: new Date().toISOString(),
    latencyMs: Date.now() - startedAt,
    issues,
  };
}
