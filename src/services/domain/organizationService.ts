import { z } from 'zod';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase/client.ts';
import { toAppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import { assertAuthorized, validateInput, type ServiceContext } from './schemas.ts';

const CreateCostCenterSchema = z.object({
  departmentId: z.string().uuid().nullable().optional(),
  parentCostCenterId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  costCenterType: z.enum(['PRODUCTION', 'SERVICE', 'ADMINISTRATIVE', 'COMMERCIAL', 'SHARED']),
});

export const organizationService = {
  async listMyOrganizations(ctx: ServiceContext) {
    assertAuthorized(ctx, 'org:read');
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('organizations')
      .select('id, name, slug, base_currency, industry, scale_tier, is_active, created_at, updated_at')
      .is('deleted_at', null);

    if (error) throw toAppError(error, 'DATABASE');
    return data ?? [];
  },

  async updateSettings(
    ctx: ServiceContext,
    input: {
      defaultCostingMethod?: 'ACTUAL' | 'STANDARD' | 'ABC' | 'JOB' | 'PROCESS';
      requireApprovalBeforePost?: boolean;
      allowOfflineDraftEntry?: boolean;
    }
  ) {
    assertAuthorized(ctx, 'org:manage');
    const validated = validateInput(
      z.object({
        defaultCostingMethod: z.enum(['ACTUAL', 'STANDARD', 'ABC', 'JOB', 'PROCESS']).optional(),
        requireApprovalBeforePost: z.boolean().optional(),
        allowOfflineDraftEntry: z.boolean().optional(),
      }),
      input
    );

    if (isSupabaseConfigured()) {
      const client = getSupabaseClient();
      const { error } = await client.from('organization_settings').upsert(
        {
          organization_id: ctx.organizationId,
          ...(validated.defaultCostingMethod !== undefined
            ? { default_costing_method: validated.defaultCostingMethod }
            : {}),
          ...(validated.requireApprovalBeforePost !== undefined
            ? { require_approval_before_post: validated.requireApprovalBeforePost }
            : {}),
          ...(validated.allowOfflineDraftEntry !== undefined
            ? { allow_offline_draft_entry: validated.allowOfflineDraftEntry }
            : {}),
        },
        { onConflict: 'organization_id' }
      );
      if (error) throw toAppError(error, 'DATABASE');
    }

    logEvent({
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      module: 'organization',
      action: 'organization.settings.update',
      resultStatus: 'SUCCESS',
      metadata: validated,
    });

    return { organizationId: ctx.organizationId, ...validated };
  },
};

export const costCenterService = {
  buildCostCenterPayload(ctx: ServiceContext, rawInput: unknown) {
    assertAuthorized(ctx, 'master_data:write');
    const input = validateInput(CreateCostCenterSchema, rawInput);
    return {
      organization_id: ctx.organizationId,
      department_id: input.departmentId ?? null,
      parent_cost_center_id: input.parentCostCenterId ?? null,
      code: input.code.toUpperCase(),
      name: input.name,
      cost_center_type: input.costCenterType,
      is_active: true,
    };
  },
};
