import type { RoleCode } from '../../types/domain.ts';
import { toAppError, AppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import { getSupabaseClient, isSupabaseConfigured } from './client.ts';

export interface UserProfileRecord {
  id: string;
  fullName: string;
  email: string;
  defaultOrganizationId: string | null;
  locale: string;
  themePreference: 'dark' | 'light';
  isActive: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  baseCurrency: string;
  industry: string;
  scaleTier: 'SME' | 'ENTERPRISE';
}

export interface OrganizationMembershipSummary {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  baseCurrency: string;
  industry: string;
  roleId: string;
  roleCode: RoleCode;
  roleName: string;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  joinedAt: string | null;
}

export interface LiveOrganizationMemberRow {
  memberId: string;
  userId: string;
  fullName: string;
  email: string;
  roleId: string;
  roleCode: RoleCode;
  roleName: string;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  joinedAt: string | null;
}

export interface IdentityContextBundle {
  profile: UserProfileRecord | null;
  memberships: OrganizationMembershipSummary[];
  activeMembership: OrganizationMembershipSummary | null;
}

export const authProfileService = {
  async loadIdentityContext(
    userId: string,
    preferredOrganizationId?: string | null
  ): Promise<IdentityContextBundle> {
    if (!isSupabaseConfigured()) {
      return { profile: null, memberships: [], activeMembership: null };
    }

    const client = getSupabaseClient();
    const { data: profileRow, error: profileErr } = await client
      .from('user_profiles')
      .select('id, full_name, email, default_organization_id, locale, theme_preference, is_active')
      .eq('id', userId)
      .maybeSingle();

    if (profileErr) {
      throw toAppError(profileErr, 'DATABASE');
    }

    const profile: UserProfileRecord | null = profileRow
      ? {
          id: profileRow.id,
          fullName: profileRow.full_name,
          email: profileRow.email,
          defaultOrganizationId: profileRow.default_organization_id,
          locale: profileRow.locale,
          themePreference: profileRow.theme_preference,
          isActive: profileRow.is_active,
        }
      : null;

    const { data: memberRows, error: memberErr } = await client
      .from('organization_members')
      .select('id, organization_id, role_id, status, joined_at')
      .eq('user_id', userId)
      .eq('status', 'ACTIVE');

    if (memberErr) {
      throw toAppError(memberErr, 'DATABASE');
    }

    if (!memberRows || memberRows.length === 0) {
      return { profile, memberships: [], activeMembership: null };
    }

    const orgIds = Array.from(new Set(memberRows.map((m) => m.organization_id)));
    const roleIds = Array.from(new Set(memberRows.map((m) => m.role_id)));

    const [orgsRes, rolesRes] = await Promise.all([
      client
        .from('organizations')
        .select('id, name, slug, base_currency, industry')
        .in('id', orgIds)
        .is('deleted_at', null),
      client.from('roles').select('id, code, name').in('id', roleIds),
    ]);

    if (orgsRes.error) throw toAppError(orgsRes.error, 'DATABASE');
    if (rolesRes.error) throw toAppError(rolesRes.error, 'DATABASE');

    const orgMap = new Map((orgsRes.data ?? []).map((o) => [o.id, o]));
    const roleMap = new Map((rolesRes.data ?? []).map((r) => [r.id, r]));

    const memberships: OrganizationMembershipSummary[] = [];
    for (const m of memberRows) {
      const org = orgMap.get(m.organization_id);
      const role = roleMap.get(m.role_id);
      if (!org || !role) continue;
      memberships.push({
        id: m.id,
        organizationId: org.id,
        organizationName: org.name,
        organizationSlug: org.slug,
        baseCurrency: org.base_currency,
        industry: org.industry,
        roleId: role.id,
        roleCode: role.code as RoleCode,
        roleName: role.name,
        status: m.status,
        joinedAt: m.joined_at,
      });
    }

    const targetOrgId = preferredOrganizationId ?? profile?.defaultOrganizationId ?? null;
    const activeMembership =
      memberships.find((m) => m.organizationId === targetOrgId) ?? memberships[0] ?? null;

    return {
      profile,
      memberships,
      activeMembership,
    };
  },

  async ensureUserProfile(user: {
    id: string;
    email?: string | null;
    fullName?: string;
  }): Promise<UserProfileRecord> {
    const client = getSupabaseClient();
    const safeEmail = user.email ?? '';
    const safeName =
      user.fullName?.trim() || (safeEmail ? safeEmail.split('@')[0] : 'Workspace User');

    const { data, error } = await client
      .from('user_profiles')
      .upsert(
        {
          id: user.id,
          email: safeEmail,
          full_name: safeName,
        },
        { onConflict: 'id' }
      )
      .select('id, full_name, email, default_organization_id, locale, theme_preference, is_active')
      .single();

    if (error || !data) {
      throw toAppError(error ?? new Error('Unable to upsert user profile'), 'DATABASE');
    }

    return {
      id: data.id,
      fullName: data.full_name,
      email: data.email,
      defaultOrganizationId: data.default_organization_id,
      locale: data.locale,
      themePreference: data.theme_preference,
      isActive: data.is_active,
    };
  },

  async updateUserProfile(
    userId: string,
    patch: {
      fullName?: string;
      locale?: string;
      themePreference?: 'dark' | 'light';
      defaultOrganizationId?: string | null;
    }
  ): Promise<UserProfileRecord> {
    const client = getSupabaseClient();
    const updatePayload: {
      full_name?: string;
      locale?: string;
      theme_preference?: 'dark' | 'light';
      default_organization_id?: string | null;
    } = {};

    if (patch.fullName !== undefined) updatePayload.full_name = patch.fullName.trim();
    if (patch.locale !== undefined) updatePayload.locale = patch.locale.trim();
    if (patch.themePreference !== undefined) updatePayload.theme_preference = patch.themePreference;
    if (patch.defaultOrganizationId !== undefined) {
      updatePayload.default_organization_id = patch.defaultOrganizationId;
    }

    const { data, error } = await client
      .from('user_profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select('id, full_name, email, default_organization_id, locale, theme_preference, is_active')
      .single();

    if (error || !data) {
      throw toAppError(error ?? new Error('Failed to update user profile'), 'DATABASE');
    }

    logEvent({
      userId,
      module: 'identity',
      action: 'profile.update',
      resultStatus: 'SUCCESS',
    });

    return {
      id: data.id,
      fullName: data.full_name,
      email: data.email,
      defaultOrganizationId: data.default_organization_id,
      locale: data.locale,
      themePreference: data.theme_preference,
      isActive: data.is_active,
    };
  },

  async bootstrapOrganization(params: {
    name: string;
    slug?: string;
    baseCurrency?: string;
    industry?: string;
  }): Promise<{ organizationId: string; name: string; slug: string; baseCurrency: string }> {
    if (!params.name.trim() || params.name.trim().length < 2) {
      throw new AppError({
        category: 'VALIDATION',
        code: 'VAL_ORG_NAME_REQUIRED',
        userMessage: 'Organization name must be at least 2 characters.',
        technicalDetail: 'Invalid organization name passed to bootstrapOrganization.',
      });
    }

    const client = getSupabaseClient();
    const { data, error } = await client.rpc('bootstrap_tenant_organization', {
      p_org_name: params.name.trim(),
      p_slug: params.slug?.trim() || null,
      p_base_currency: (params.baseCurrency ?? 'IDR').toUpperCase(),
      p_industry: (params.industry ?? 'GENERAL').toUpperCase(),
    });

    if (error || !data) {
      throw toAppError(error ?? new Error('Organization bootstrap RPC failed'), 'DATABASE');
    }

    const res = data as Record<string, unknown>;
    return {
      organizationId: String(res.organization_id),
      name: String(res.name),
      slug: String(res.slug),
      baseCurrency: String(res.base_currency ?? 'IDR'),
    };
  },

  async listOrganizationMembers(organizationId: string): Promise<LiveOrganizationMemberRow[]> {
    const client = getSupabaseClient();
    const { data: members, error: mErr } = await client
      .from('organization_members')
      .select('id, user_id, role_id, status, joined_at')
      .eq('organization_id', organizationId);

    if (mErr) throw toAppError(mErr, 'DATABASE');
    if (!members || members.length === 0) return [];

    const userIds = Array.from(new Set(members.map((m) => m.user_id)));
    const roleIds = Array.from(new Set(members.map((m) => m.role_id)));

    const [profilesRes, rolesRes] = await Promise.all([
      client.from('user_profiles').select('id, full_name, email').in('id', userIds),
      client.from('roles').select('id, code, name').in('id', roleIds),
    ]);

    if (profilesRes.error) throw toAppError(profilesRes.error, 'DATABASE');
    if (rolesRes.error) throw toAppError(rolesRes.error, 'DATABASE');

    const profMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
    const roleMap = new Map((rolesRes.data ?? []).map((r) => [r.id, r]));

    return members.map((m) => {
      const p = profMap.get(m.user_id);
      const r = roleMap.get(m.role_id);
      return {
        memberId: m.id,
        userId: m.user_id,
        fullName: p?.full_name ?? 'Workspace Member',
        email: p?.email ?? '—',
        roleId: m.role_id,
        roleCode: (r?.code ?? 'VIEWER') as RoleCode,
        roleName: r?.name ?? 'Viewer',
        status: m.status,
        joinedAt: m.joined_at,
      };
    });
  },

  async updateMemberRole(params: {
    organizationId: string;
    memberId: string;
    roleCode: RoleCode;
  }): Promise<void> {
    const client = getSupabaseClient();
    const { data: roleRow, error: roleErr } = await client
      .from('roles')
      .select('id')
      .eq('code', params.roleCode)
      .single();

    if (roleErr || !roleRow) {
      throw toAppError(roleErr ?? new Error('Role code not found'), 'DATABASE');
    }

    const { error } = await client
      .from('organization_members')
      .update({ role_id: roleRow.id })
      .eq('id', params.memberId)
      .eq('organization_id', params.organizationId);

    if (error) throw toAppError(error, 'DATABASE');
  },
};
