import type { AppErrorCategory, AppErrorPayload } from '../types/domain.ts';

export class AppError extends Error {
  public readonly category: AppErrorCategory;
  public readonly code: string;
  public readonly userMessage: string;
  public readonly technicalDetail: string;
  public readonly recoveryGuidance?: string;
  public readonly requestId?: string;

  constructor(payload: AppErrorPayload) {
    super(payload.technicalDetail);
    this.name = 'AppError';
    this.category = payload.category;
    this.code = payload.code;
    this.userMessage = payload.userMessage;
    this.technicalDetail = payload.technicalDetail;
    this.recoveryGuidance = payload.recoveryGuidance;
    this.requestId = payload.requestId;
  }
}

export function toAppError(
  error: unknown,
  fallbackCategory: AppErrorCategory = 'UNEXPECTED',
  requestId?: string
): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const lowered = rawMessage.toLowerCase();

  if (lowered.includes('fetch') || lowered.includes('network') || lowered.includes('timeout')) {
    return new AppError({
      category: 'NETWORK',
      code: 'NET_CONNECTION_ERROR',
      userMessage: 'Unable to reach the service. Check your connection and try again.',
      technicalDetail: rawMessage,
      recoveryGuidance: 'Verify network connectivity or retry in a few moments.',
      requestId,
    });
  }

  if (lowered.includes('invalid login') || lowered.includes('jwt') || lowered.includes('unauthorized')) {
    return new AppError({
      category: 'AUTHENTICATION',
      code: 'AUTH_SESSION_INVALID',
      userMessage: 'Your session has expired or credentials could not be verified.',
      technicalDetail: rawMessage,
      recoveryGuidance: 'Sign in again to continue.',
      requestId,
    });
  }

  if (lowered.includes('permission') || lowered.includes('row-level security') || lowered.includes('forbidden')) {
    return new AppError({
      category: 'AUTHORIZATION',
      code: 'AUTHZ_ACCESS_DENIED',
      userMessage: 'You do not have permission to perform this action in the current organization.',
      technicalDetail: rawMessage,
      recoveryGuidance: 'Contact your Organization Admin if access is required.',
      requestId,
    });
  }

  return new AppError({
    category: fallbackCategory,
    code: `${fallbackCategory}_ERROR`,
    userMessage: 'The operation could not be completed. No financial records were altered.',
    technicalDetail: rawMessage,
    recoveryGuidance: 'Review your inputs or contact system support with the request ID.',
    requestId,
  });
}
