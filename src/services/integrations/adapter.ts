import { AppError, toAppError } from '../../lib/errors.ts';
import { generateRequestId, logEvent } from '../../lib/logger.ts';

export interface ApiRequestOptions<TResponse> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  maxRetries?: number;
  validateResponse?: (payload: unknown) => TResponse;
}

export interface ExternalIntegrationAdapter<TInput, TOutput> {
  readonly adapterId: string;
  readonly providerName: string;
  readonly requiresServerProxy: boolean;
  execute(input: TInput): Promise<TOutput>;
}

/**
 * Offline synchronization outbox contract (Phase 1 architectural baseline).
 * Financial records explicitly prohibit blind Last-Write-Wins (LWW);
 * server acknowledgement validates idempotencyKey + baseVersion.
 */
export type OfflineSyncConflictStrategy = 'SERVER_VALIDATION_REJECT_ON_STALE';

export interface OfflineOutboxEntry<TPayload = Record<string, unknown>> {
  idempotencyKey: string;
  organizationId: string;
  entityType: string;
  operation: 'CREATE' | 'UPDATE';
  baseVersion: number;
  conflictStrategy: OfflineSyncConflictStrategy;
  payload: TPayload;
  createdAt: string;
  retryCount: number;
  status: 'PENDING' | 'SYNCING' | 'ACKED' | 'CONFLICT' | 'FAILED';
}

export function createOutboxEntry<TPayload>(params: {
  organizationId: string;
  entityType: string;
  operation: 'CREATE' | 'UPDATE';
  baseVersion: number;
  payload: TPayload;
}): OfflineOutboxEntry<TPayload> {
  return {
    idempotencyKey: generateRequestId(),
    organizationId: params.organizationId,
    entityType: params.entityType,
    operation: params.operation,
    baseVersion: params.baseVersion,
    conflictStrategy: 'SERVER_VALIDATION_REJECT_ON_STALE',
    payload: params.payload,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    status: 'PENDING',
  };
}

export async function apiRequest<TResponse>(
  url: string,
  options: ApiRequestOptions<TResponse> = {}
): Promise<TResponse> {
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 15000,
    maxRetries = 1,
    validateResponse,
  } = options;

  const requestId = generateRequestId();
  let lastError: AppError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': requestId,
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        throw new AppError({
          category: response.status === 401 ? 'AUTHENTICATION' : response.status === 403 ? 'AUTHORIZATION' : 'API',
          code: `HTTP_${response.status}`,
          userMessage: `Request failed with status ${response.status}.`,
          technicalDetail: `HTTP ${response.status} from ${url}`,
          requestId,
        });
      }

      const raw = (await response.json()) as unknown;
      const validated = validateResponse ? validateResponse(raw) : (raw as TResponse);

      logEvent({
        module: 'integrations',
        action: `api.${method}`,
        requestId,
        resultStatus: 'SUCCESS',
        metadata: { url, attempt },
      });

      return validated;
    } catch (err) {
      clearTimeout(timer);
      lastError = toAppError(err, 'API', requestId);
      const isRetryable = lastError.category === 'NETWORK';
      if (!isRetryable || attempt === maxRetries) {
        logEvent({
          module: 'integrations',
          action: `api.${method}`,
          requestId,
          errorCode: lastError.code,
          resultStatus: 'FAILED',
          metadata: { url, attempt },
        });
        throw lastError;
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }

  throw lastError ?? toAppError(new Error('Request failed'), 'API', requestId);
}
