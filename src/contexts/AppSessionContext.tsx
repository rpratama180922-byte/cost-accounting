import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { PermissionCode, RoleCode } from '../types/domain.ts';
import { hasPermission } from '../lib/rbac.ts';
import { AppError, toAppError } from '../lib/errors.ts';
import {
  getCurrentSession,
  isSupabaseConfigured,
  requestPasswordReset as requestPasswordResetApi,
  resendVerificationEmail as resendVerificationApi,
  signInWithEmailPassword,
  signOutSession,
  signUpWithEmailPassword,
  subscribeAuthChanges,
  updateUserPassword as updateUserPasswordApi,
} from '../services/supabase/client.ts';
import {
  authProfileService,
  type OrganizationMembershipSummary,
  type UserProfileRecord,
} from '../services/supabase/authProfileService.ts';
import {
  pinAuthService,
  type PublicPinUser,
} from '../services/auth/pinAuthService.ts';
import { indexedDbStore } from '../services/offline/indexedDbStore.ts';

interface AppSessionContextValue {
  supabaseConfigured: boolean;
  session: Session | null;
  pinUser: PublicPinUser | null;
  pinUsers: PublicPinUser[];
  isPinAuthenticated: boolean;
  activeUserId: string;
  authLoading: boolean;
  authError: AppError | null;
  isRecoveryMode: boolean;
  pendingVerificationEmail: string | null;
  userProfile: UserProfileRecord | null;
  memberships: OrganizationMembershipSummary[];
  activeMembership: OrganizationMembershipSummary | null;
  effectiveRole: RoleCode;
  previewRole: RoleCode;
  setPreviewRole: (role: RoleCode) => void;
  canAccess: (permission: PermissionCode) => boolean;
  loginWithPin: (username: string, pin: string) => Promise<PublicPinUser>;
  registerPinUser: (params: {
    username: string;
    displayName?: string;
    pin: string;
    roleCode?: RoleCode;
    autoLogin?: boolean;
  }) => Promise<PublicPinUser>;
  changeUserPin: (params: {
    userId: string;
    currentPin?: string;
    newPin: string;
    skipCurrentPinCheck?: boolean;
  }) => Promise<void>;
  updatePinUserRole: (userId: string, roleCode: RoleCode) => Promise<void>;
  deletePinUser: (userId: string) => Promise<void>;
  lockSession: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: { email: string; password: string; fullName?: string }) => Promise<{
    requiresEmailVerification: boolean;
  }>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateProfile: (patch: {
    fullName?: string;
    locale?: string;
    themePreference?: 'dark' | 'light';
  }) => Promise<void>;
  bootstrapOrganization: (params: {
    name: string;
    slug?: string;
    baseCurrency?: string;
    industry?: string;
  }) => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  refreshIdentityContext: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
  clearRecoveryMode: () => void;
}

const DEFAULT_WORKSPACE_USER_ID = '11111111-1111-4111-8111-111111111111';

const AppSessionContext = createContext<AppSessionContextValue | null>(null);

export function AppSessionProvider({ children }: { children: ReactNode }) {
  const supabaseConfigured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [pinUser, setPinUser] = useState<PublicPinUser | null>(null);
  const [pinUsers, setPinUsers] = useState<PublicPinUser[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<AppError | null>(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [memberships, setMemberships] = useState<OrganizationMembershipSummary[]>([]);
  const [activeMembership, setActiveMembership] = useState<OrganizationMembershipSummary | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);

  // Used for RBAC inspection & fallback
  const [previewRole, setPreviewRole] = useState<RoleCode>('FINANCE_MANAGER');

  const refreshPinUsers = useCallback(async () => {
    const [list, active] = await Promise.all([
      pinAuthService.listUsers(),
      pinAuthService.getActiveSessionUser(),
    ]);
    setPinUsers(list);
    setPinUser(active);
  }, []);

  const syncIdentityForSession = useCallback(
    async (nextSession: Session | null, preferredOrgId?: string | null) => {
      if (!nextSession?.user || !supabaseConfigured) {
        setUserProfile(null);
        setMemberships([]);
        setActiveMembership(null);
        return;
      }
      try {
        let bundle = await authProfileService.loadIdentityContext(
          nextSession.user.id,
          preferredOrgId ?? selectedOrgId
        );
        if (!bundle.profile) {
          const ensured = await authProfileService.ensureUserProfile({
            id: nextSession.user.id,
            email: nextSession.user.email,
            fullName:
              typeof nextSession.user.user_metadata?.full_name === 'string'
                ? nextSession.user.user_metadata.full_name
                : undefined,
          });
          bundle = { ...bundle, profile: ensured };
        }
        setUserProfile(bundle.profile);
        setMemberships(bundle.memberships);
        setActiveMembership(bundle.activeMembership);
        if (bundle.activeMembership) {
          setSelectedOrgId(bundle.activeMembership.organizationId);
        }
      } catch (err) {
        setAuthError(toAppError(err, 'DATABASE'));
      }
    },
    [supabaseConfigured, selectedOrgId]
  );

  useEffect(() => {
    let active = true;

    async function bootstrapAuth() {
      try {
        await refreshPinUsers();
        if (supabaseConfigured) {
          const s = await getCurrentSession();
          if (!active) return;
          setSession(s);
          await syncIdentityForSession(s);
        }
      } catch (err) {
        if (active) setAuthError(toAppError(err, 'AUTHENTICATION'));
      } finally {
        if (active) setAuthLoading(false);
      }
    }

    void bootstrapAuth();

    const unsubscribe = subscribeAuthChanges((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      }
      setSession(nextSession);
      void syncIdentityForSession(nextSession);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [supabaseConfigured, syncIdentityForSession, refreshPinUsers]);

  const toPinAppError = (err: unknown): AppError => {
    if (err instanceof AppError) return err;
    const msg = err instanceof Error ? err.message : 'Autentikasi PIN gagal.';
    return new AppError({
      category: 'AUTHENTICATION',
      code: 'PIN_AUTH_ERROR',
      userMessage: msg,
      technicalDetail: msg,
    });
  };

  const loginWithPin = async (username: string, pin: string): Promise<PublicPinUser> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const authenticated = await pinAuthService.authenticate(username, pin);
      await refreshPinUsers();
      setPinUser(authenticated);
      return authenticated;
    } catch (err) {
      const mapped = toPinAppError(err);
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const registerPinUser = async (params: {
    username: string;
    displayName?: string;
    pin: string;
    roleCode?: RoleCode;
    autoLogin?: boolean;
  }): Promise<PublicPinUser> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const created = await pinAuthService.createUser({
        ...params,
        autoLogin: params.autoLogin ?? true,
      });
      await refreshPinUsers();
      if (params.autoLogin !== false) {
        setPinUser(created);
      }
      return created;
    } catch (err) {
      const mapped = toPinAppError(err);
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const changeUserPin = async (params: {
    userId: string;
    currentPin?: string;
    newPin: string;
    skipCurrentPinCheck?: boolean;
  }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const updated = await pinAuthService.changePin(params);
      await refreshPinUsers();
      if (pinUser?.id === updated.id) {
        setPinUser(updated);
      }
    } catch (err) {
      const mapped = toPinAppError(err);
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const updatePinUserRole = async (userId: string, roleCode: RoleCode) => {
    setAuthError(null);
    try {
      const updated = await pinAuthService.updateUserRole(userId, roleCode);
      await refreshPinUsers();
      if (pinUser?.id === updated.id) {
        setPinUser(updated);
      }
    } catch (err) {
      const mapped = toPinAppError(err);
      setAuthError(mapped);
      throw mapped;
    }
  };

  const deletePinUser = async (userId: string) => {
    setAuthError(null);
    try {
      await pinAuthService.removeUser(userId);
      await refreshPinUsers();
    } catch (err) {
      const mapped = toPinAppError(err);
      setAuthError(mapped);
      throw mapped;
    }
  };

  const lockSession = () => {
    setAuthError(null);
    pinAuthService.setActiveSessionUserId(null);
    setPinUser(null);
  };

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const nextSession = await signInWithEmailPassword(email, password);
      setSession(nextSession);
      setPendingVerificationEmail(null);
      await syncIdentityForSession(nextSession);
    } catch (err) {
      const mapped = toAppError(err, 'AUTHENTICATION');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const signUp = async (params: { email: string; password: string; fullName?: string }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const redirectTo =
        typeof window !== 'undefined' ? window.location.origin : undefined;
      const result = await signUpWithEmailPassword({
        ...params,
        emailRedirectTo: redirectTo,
      });
      if (result.requiresEmailVerification) {
        setPendingVerificationEmail(params.email.trim());
      } else if (result.session) {
        setSession(result.session);
        await syncIdentityForSession(result.session);
      }
      return { requiresEmailVerification: result.requiresEmailVerification };
    } catch (err) {
      const mapped = toAppError(err, 'AUTHENTICATION');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const resendVerification = async (email: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await resendVerificationApi(email.trim());
    } catch (err) {
      const mapped = toAppError(err, 'AUTHENTICATION');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const requestPasswordReset = async (email: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/#settings` : undefined;
      await requestPasswordResetApi(email.trim(), redirectTo);
    } catch (err) {
      const mapped = toAppError(err, 'AUTHENTICATION');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const updatePassword = async (newPassword: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await updateUserPasswordApi(newPassword);
      setIsRecoveryMode(false);
    } catch (err) {
      const mapped = toAppError(err, 'AUTHENTICATION');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const updateProfile = async (patch: {
    fullName?: string;
    locale?: string;
    themePreference?: 'dark' | 'light';
  }) => {
    if (!session?.user) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const updated = await authProfileService.updateUserProfile(session.user.id, patch);
      setUserProfile(updated);
    } catch (err) {
      const mapped = toAppError(err, 'DATABASE');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const bootstrapOrganization = async (params: {
    name: string;
    slug?: string;
    baseCurrency?: string;
    industry?: string;
  }) => {
    if (!session?.user) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const created = await authProfileService.bootstrapOrganization(params);
      setSelectedOrgId(created.organizationId);
      await syncIdentityForSession(session, created.organizationId);
    } catch (err) {
      const mapped = toAppError(err, 'DATABASE');
      setAuthError(mapped);
      throw mapped;
    } finally {
      setAuthLoading(false);
    }
  };

  const switchOrganization = async (organizationId: string) => {
    setSelectedOrgId(organizationId);
    if (session?.user) {
      await authProfileService.updateUserProfile(session.user.id, {
        defaultOrganizationId: organizationId,
      });
      await syncIdentityForSession(session, organizationId);
    }
  };

  const refreshIdentityContext = async () => {
    await refreshPinUsers();
    if (session) {
      await syncIdentityForSession(session, selectedOrgId);
    }
  };

  const signOut = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const uid = session?.user?.id;
      await signOutSession();
      if (uid) {
        await indexedDbStore.clearSensitiveOfflineData(uid);
      }
      pinAuthService.setActiveSessionUserId(null);
      setPinUser(null);
      setSession(null);
      setUserProfile(null);
      setMemberships([]);
      setActiveMembership(null);
      setSelectedOrgId(null);
      setIsRecoveryMode(false);
    } catch (err) {
      setAuthError(toAppError(err, 'AUTHENTICATION'));
    } finally {
      setAuthLoading(false);
    }
  };

  const isPinAuthenticated = Boolean(pinUser || session);
  const activeUserId = session?.user?.id ?? pinUser?.id ?? DEFAULT_WORKSPACE_USER_ID;

  // Real DB role (when connected) or active PIN user role overrides previewRole
  const effectiveRole: RoleCode = activeMembership?.roleCode ?? pinUser?.roleCode ?? previewRole;

  const canAccess = (permission: PermissionCode): boolean => {
    return hasPermission(effectiveRole, permission);
  };

  return (
    <AppSessionContext.Provider
      value={{
        supabaseConfigured,
        session,
        pinUser,
        pinUsers,
        isPinAuthenticated,
        activeUserId,
        authLoading,
        authError,
        isRecoveryMode,
        pendingVerificationEmail,
        userProfile,
        memberships,
        activeMembership,
        effectiveRole,
        previewRole,
        setPreviewRole,
        canAccess,
        loginWithPin,
        registerPinUser,
        changeUserPin,
        updatePinUserRole,
        deletePinUser,
        lockSession,
        signIn,
        signUp,
        resendVerification,
        requestPasswordReset,
        updatePassword,
        updateProfile,
        bootstrapOrganization,
        switchOrganization,
        refreshIdentityContext,
        signOut,
        clearAuthError: () => setAuthError(null),
        clearRecoveryMode: () => setIsRecoveryMode(false),
      }}
    >
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession(): AppSessionContextValue {
  const ctx = useContext(AppSessionContext);
  if (!ctx) {
    throw new Error('useAppSession must be used within AppSessionProvider.');
  }
  return ctx;
}
