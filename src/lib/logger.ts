import type { LogContext, ResultStatus } from '../types/domain.ts';

const SENSITIVE_KEY_PATTERN = /(password|token|secret|key|authorization|cookie|credential)/i;
const MAX_SESSION_LOGS = 250;

export function redactSensitiveFields(input: unknown): unknown {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map(redactSensitiveFields);
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveFields(v);
      }
    }
    return out;
  }
  return input;
}

export function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface LogRecord extends LogContext {
  level: 'INFO' | 'WARN' | 'ERROR';
}

const sessionLogBuffer: LogRecord[] = [];
const logSubscribers = new Set<(record: LogRecord) => void>();

export function getSessionLogs(): readonly LogRecord[] {
  return [...sessionLogBuffer];
}

export function clearSessionLogs(): void {
  sessionLogBuffer.length = 0;
}

export function subscribeLogs(listener: (record: LogRecord) => void): () => void {
  logSubscribers.add(listener);
  return () => {
    logSubscribers.delete(listener);
  };
}

export function logEvent(params: {
  level?: 'INFO' | 'WARN' | 'ERROR';
  userId?: string | null;
  organizationId?: string | null;
  module: string;
  action: string;
  requestId?: string;
  errorCode?: string;
  resultStatus: ResultStatus;
  metadata?: Record<string, unknown>;
}): LogRecord {
  const record: LogRecord = {
    level: params.level ?? (params.resultStatus === 'FAILED' ? 'ERROR' : params.resultStatus === 'DENIED' ? 'WARN' : 'INFO'),
    userId: params.userId ?? null,
    organizationId: params.organizationId ?? null,
    module: params.module,
    action: params.action,
    timestamp: new Date().toISOString(),
    requestId: params.requestId ?? generateRequestId(),
    errorCode: params.errorCode,
    resultStatus: params.resultStatus,
    metadata: params.metadata
      ? (redactSensitiveFields(params.metadata) as Record<string, unknown>)
      : undefined,
  };

  sessionLogBuffer.unshift(record);
  if (sessionLogBuffer.length > MAX_SESSION_LOGS) {
    sessionLogBuffer.length = MAX_SESSION_LOGS;
  }

  for (const subscriber of logSubscribers) {
    subscriber(record);
  }

  return record;
}
