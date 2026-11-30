import { AppError, toAppError } from '../../lib/errors.ts';
import { logEvent } from '../../lib/logger.ts';
import { getSupabaseClient, isSupabaseConfigured } from './client.ts';

export const TX_ATTACHMENTS_BUCKET = 'transaction-attachments';
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MiB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
] as const;

export interface UploadedTransactionAttachment {
  id: string;
  bucketId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt?: string;
}

export function sanitizeStorageFileName(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? 'attachment';
  const sanitized = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return sanitized.slice(0, 120) || 'attachment';
}

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): { mimeType: string; safeName: string } {
  if (file.size <= 0) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_EMPTY_ATTACHMENT',
      userMessage: `File "${file.name}" is empty and cannot be uploaded.`,
      technicalDetail: 'Zero-byte attachment rejected.',
    });
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_ATTACHMENT_TOO_LARGE',
      userMessage: `File "${file.name}" exceeds the 10 MB limit.`,
      technicalDetail: `File size ${file.size} > ${MAX_ATTACHMENT_BYTES}`,
    });
  }

  const normalizedMime = (file.type || '').toLowerCase().trim();
  const isAllowed = (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(normalizedMime);

  if (!isAllowed) {
    throw new AppError({
      category: 'VALIDATION',
      code: 'VAL_UNSUPPORTED_MIME',
      userMessage: `File type "${file.type || 'unknown'}" for "${file.name}" is not permitted. Allowed types: PDF, PNG, JPG, WEBP, CSV, Excel.`,
      technicalDetail: `Rejected MIME type: ${file.type}`,
    });
  }

  return {
    mimeType: normalizedMime,
    safeName: sanitizeStorageFileName(file.name),
  };
}

export function buildTransactionAttachmentPath(
  organizationId: string,
  transactionId: string,
  fileName: string,
  uniqueToken: string = crypto.randomUUID().slice(0, 8)
): string {
  const safeName = sanitizeStorageFileName(fileName);
  return `${organizationId}/transactions/${transactionId}/${uniqueToken}-${safeName}`;
}

export const storageService = {
  async uploadTransactionAttachment(params: {
    organizationId: string;
    transactionId: string;
    userId: string;
    file: File;
  }): Promise<UploadedTransactionAttachment> {
    const { mimeType, safeName } = validateAttachmentFile(params.file);
    const storagePath = buildTransactionAttachmentPath(
      params.organizationId,
      params.transactionId,
      safeName
    );

    if (!isSupabaseConfigured()) {
      throw new AppError({
        category: 'AUTHENTICATION',
        code: 'SUPABASE_NOT_CONFIGURED',
        userMessage: 'Supabase Storage is unavailable until live environment keys are configured.',
        technicalDetail: 'uploadTransactionAttachment called without Supabase configuration.',
      });
    }

    const client = getSupabaseClient();
    const { error: uploadErr } = await client.storage
      .from(TX_ATTACHMENTS_BUCKET)
      .upload(storagePath, params.file, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadErr) {
      throw toAppError(uploadErr, 'DATABASE');
    }

    const { data: row, error: dbErr } = await client
      .from('transaction_attachments')
      .insert({
        organization_id: params.organizationId,
        transaction_id: params.transactionId,
        bucket_id: TX_ATTACHMENTS_BUCKET,
        storage_path: storagePath,
        file_name: safeName,
        mime_type: mimeType,
        size_bytes: params.file.size,
        uploaded_by: params.userId,
      })
      .select('id, bucket_id, storage_path, file_name, mime_type, size_bytes, created_at')
      .single();

    if (dbErr || !row) {
      // Roll back orphan storage object if metadata insert fails
      await client.storage.from(TX_ATTACHMENTS_BUCKET).remove([storagePath]);
      throw toAppError(dbErr ?? new Error('Failed to record attachment metadata'), 'DATABASE');
    }

    logEvent({
      userId: params.userId,
      organizationId: params.organizationId,
      module: 'financial',
      action: 'transaction.attachment.upload',
      resultStatus: 'SUCCESS',
      metadata: {
        transactionId: params.transactionId,
        fileName: safeName,
        sizeBytes: params.file.size,
      },
    });

    return {
      id: row.id,
      bucketId: row.bucket_id,
      storagePath: row.storage_path,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      createdAt: row.created_at,
    };
  },

  async createAttachmentSignedUrl(
    storagePath: string,
    expiresInSeconds = 300
  ): Promise<string> {
    if (!isSupabaseConfigured()) {
      throw new AppError({
        category: 'AUTHENTICATION',
        code: 'SUPABASE_NOT_CONFIGURED',
        userMessage: 'Signed file download URLs require an active Supabase connection.',
        technicalDetail: 'createAttachmentSignedUrl called without Supabase config.',
      });
    }

    const client = getSupabaseClient();
    const { data, error } = await client.storage
      .from(TX_ATTACHMENTS_BUCKET)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw toAppError(error ?? new Error('Failed to create signed URL'), 'DATABASE');
    }

    return data.signedUrl;
  },

  async deleteTransactionAttachment(params: {
    organizationId: string;
    attachmentId: string;
    storagePath?: string;
    userId: string;
  }): Promise<void> {
    if (!isSupabaseConfigured()) return;

    const client = getSupabaseClient();
    const { error: dbErr } = await client
      .from('transaction_attachments')
      .delete()
      .eq('id', params.attachmentId)
      .eq('organization_id', params.organizationId);

    if (dbErr) {
      throw toAppError(dbErr, 'DATABASE');
    }

    if (params.storagePath) {
      await client.storage.from(TX_ATTACHMENTS_BUCKET).remove([params.storagePath]);
    }

    logEvent({
      userId: params.userId,
      organizationId: params.organizationId,
      module: 'financial',
      action: 'transaction.attachment.delete',
      resultStatus: 'SUCCESS',
      metadata: { attachmentId: params.attachmentId },
    });
  },
};
