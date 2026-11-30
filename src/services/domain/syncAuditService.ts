import { AppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import {
  assertAuthorized,
  SyncOperationInputSchema,
  validateInput,
  type ServiceContext,
} from './schemas.ts';

export interface ServerEntitySnapshot {
  entityId: string;
  version: number;
  status?: string;
  periodStatus?: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED';
}

export interface SyncProcessingResult {
  operationId: string;
  syncStatus: 'ACKED' | 'CONFLICT' | 'REJECTED';
  conflictStatus:
    | 'NONE'
    | 'STALE_VERSION'
    | 'POSTED_IMMUTABLE'
    | 'CLOSED_PERIOD'
    | 'PERMISSION_DENIED';
  message: string;
}

export const syncService = {
  /**
   * Processes an offline sync operation with strict idempotency, RBAC re-verification,
   * closed-period protection, and posted immutability (never Last-Write-Wins).
   */
  evaluateSyncOperation(
    ctx: ServiceContext,
    rawOperation: unknown,
    serverState: ServerEntitySnapshot | null,
    seenIdempotencyKeys: Set<string>
  ): SyncProcessingResult {
    assertAuthorized(ctx, 'financial:write');
    const op = validateInput(SyncOperationInputSchema, rawOperation);

    if (op.organizationId !== ctx.organizationId) {
      throw new AppError({
        category: 'AUTHORIZATION',
        code: 'SYNC_ORG_MISMATCH',
        userMessage: 'Sync operation organization does not match active tenant context.',
        technicalDetail: `Org mismatch: ${op.organizationId} vs ${ctx.organizationId}`,
      });
    }

    const dedupKey = `${op.organizationId}:${op.idempotencyKey}`;
    if (seenIdempotencyKeys.has(dedupKey)) {
      return {
        operationId: op.operationId,
        syncStatus: 'ACKED',
        conflictStatus: 'NONE',
        message: 'Duplicate idempotencyKey acknowledged safely without re-applying mutation.',
      };
    }

    if (serverState?.periodStatus === 'CLOSED') {
      return {
        operationId: op.operationId,
        syncStatus: 'REJECTED',
        conflictStatus: 'CLOSED_PERIOD',
        message: 'Target accounting period is CLOSED; offline posting rejected.',
      };
    }

    if (serverState?.status === 'POSTED') {
      return {
        operationId: op.operationId,
        syncStatus: 'CONFLICT',
        conflictStatus: 'POSTED_IMMUTABLE',
        message: 'Server record is already POSTED and immutable. Create an adjustment entry instead.',
      };
    }

    if (serverState && op.baseVersion < serverState.version) {
      return {
        operationId: op.operationId,
        syncStatus: 'CONFLICT',
        conflictStatus: 'STALE_VERSION',
        message: `Stale baseVersion (${op.baseVersion} < server ${serverState.version}). Manual reconciliation required.`,
      };
    }

    seenIdempotencyKeys.add(dedupKey);
    return {
      operationId: op.operationId,
      syncStatus: 'ACKED',
      conflictStatus: 'NONE',
      message: 'Sync operation accepted and queued for persistence.',
    };
  },
};

export const auditService = {
  recordAuditEvent(
    ctx: ServiceContext,
    params: {
      module: string;
      action: string;
      entityType: string;
      entityId?: string;
      resultStatus: 'SUCCESS' | 'DENIED' | 'FAILED';
      metadata?: Record<string, unknown>;
    }
  ) {
    return logEvent({
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      module: params.module,
      action: params.action,
      resultStatus: params.resultStatus,
      metadata: {
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        ...params.metadata,
      },
    });
  },
};
