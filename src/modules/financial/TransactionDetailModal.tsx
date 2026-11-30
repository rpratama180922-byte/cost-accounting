import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { TextInput } from '../../components/ui/Input.tsx';
import { Alert, Modal } from '../../components/ui/Feedback.tsx';
import { formatTabularNumber } from '../../lib/decimal.ts';
import { toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';
import type {
  LedgerMasterCatalog,
  TransactionStatusHistoryItem,
} from '../../services/domain/transactionLedgerStore.ts';
import { transactionLedgerStore } from '../../services/domain/transactionLedgerStore.ts';
import type {
  DomainTransactionRecord,
  TransactionStatus,
} from '../../services/domain/transactionService.ts';
import { findTransactionClassification } from '../../services/domain/transactionClassifications.ts';
import { storageService } from '../../services/supabase/storageService.ts';

export function TransactionDetailModal({
  tx,
  history,
  isOpen,
  onClose,
  ctx,
  catalog,
  onUpdated,
}: {
  tx: DomainTransactionRecord | null;
  history: readonly TransactionStatusHistoryItem[];
  isOpen: boolean;
  onClose: () => void;
  ctx: ServiceContext;
  catalog: LedgerMasterCatalog;
  onUpdated: () => void;
}) {
  const [actionReason, setActionReason] = useState('');
  const [showReversalForm, setShowReversalForm] = useState(false);
  const [reversalNumber, setReversalNumber] = useState('');
  const [reversalAmount, setReversalAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!tx) return null;

  const classMeta = findTransactionClassification(tx.classificationCode, catalog.classifications);
  const txHistory = history.filter((h) => h.transactionId === tx.id);
  const scale = tx.currencyCode === 'IDR' || tx.currencyCode === 'JPY' ? 0 : 2;
  const funcScale =
    tx.functionalCurrencyCode === 'IDR' || tx.functionalCurrencyCode === 'JPY' ? 0 : 2;
  const isSelfApprovalBlocked =
    catalog.enforceSegregationOfDuties && tx.createdBy === ctx.userId && tx.status === 'SUBMITTED';

  const handleTransition = async (nextStatus: TransactionStatus) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await transactionLedgerStore.transitionTransactionStatus({
        ctx,
        catalog,
        tx,
        nextStatus,
        reason: actionReason.trim() || `Transition to ${nextStatus}`,
      });
      setActionReason('');
      onUpdated();
      onClose();
    } catch (err) {
      setErrorMsg(toAppError(err, 'VALIDATION').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateReversal = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const generatedNumber =
        reversalNumber.trim() || `REV-${tx.transactionNumber.replace(/^TRX-/, '')}`;
      await transactionLedgerStore.commitReversalTransaction({
        ctx,
        catalog,
        postedTx: tx,
        reversalNumber: generatedNumber,
        reversalDate: new Date().toISOString().slice(0, 10),
        reason: actionReason.trim() || 'Posted transaction correction reversal',
        adjustmentAmount: reversalAmount.trim() || undefined,
      });
      setShowReversalForm(false);
      setActionReason('');
      onUpdated();
      onClose();
    } catch (err) {
      setErrorMsg(toAppError(err, 'VALIDATION').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAttachment = async (storagePath: string | undefined, fileName: string) => {
    if (!storagePath) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const signedUrl = await storageService.createAttachmentSignedUrl(storagePath, 300);
      const anchor = document.createElement('a');
      anchor.href = signedUrl;
      anchor.download = fileName;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    } catch (err) {
      setErrorMsg(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string, storagePath?: string) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await storageService.deleteTransactionAttachment({
        organizationId: tx.organizationId,
        attachmentId,
        storagePath,
        userId: ctx.userId,
      });
      onUpdated();
      onClose();
    } catch (err) {
      setErrorMsg(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title={`Transaction ${tx.transactionNumber}`} onClose={onClose}>
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
        {errorMsg && (
          <Alert tone="negative" title="Action Blocked">
            {errorMsg}
          </Alert>
        )}

        {tx.status === 'POSTED' && (
          <Alert tone="info" title="Posted Record Immutable">
            Posted financial entries are locked from direct modification. Use Reversal & Adjustment
            to record traceable corrections.
          </Alert>
        )}

        {isSelfApprovalBlocked && (
          <Alert tone="warning" title="Segregation of Duties Active">
            You created this transaction ({tx.transactionNumber}). Organization policy prohibits
            self-approval — another authorized reviewer must approve it.
          </Alert>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-subtle rounded-md p-3.5 bg-elevated/30">
          <div>
            <span className="text-ink-muted block">Status</span>
            <span className="font-mono font-semibold text-ink-primary">{tx.status}</span>
          </div>
          <div>
            <span className="text-ink-muted block">Classification</span>
            <span className="font-medium text-ink-primary">
              {classMeta?.name ?? tx.classificationCode}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Source Channel</span>
            <span className="font-mono text-ink-primary">{tx.sourceChannel}</span>
          </div>
          <div>
            <span className="text-ink-muted block">Transaction Date</span>
            <span className="font-mono tabular-nums text-ink-primary">{tx.transactionDate}</span>
          </div>
          <div>
            <span className="text-ink-muted block">Posting Date</span>
            <span className="font-mono tabular-nums text-ink-primary">
              {tx.postingDate ?? 'Unposted'}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Payment · Approval</span>
            <span className="text-ink-primary">
              {tx.paymentStatus} · {tx.approvalStatus}
            </span>
          </div>
        </div>

        <div className="border border-subtle rounded-md p-3.5 space-y-1.5">
          <p className="text-ink-secondary">{tx.description}</p>
          {tx.reversedTransactionId && (
            <p className="font-mono text-[11px] text-warning">
              References Reversed Transaction ID: {tx.reversedTransactionId}
            </p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-subtle">
            <div>
              <span className="text-ink-muted block">Gross ({tx.currencyCode})</span>
              <span className="font-mono tabular-nums text-ink-primary">
                {formatTabularNumber(tx.grossAmount, scale)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">Discount</span>
              <span className="font-mono tabular-nums text-ink-primary">
                {formatTabularNumber(tx.discountAmount, scale)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">Tax</span>
              <span className="font-mono tabular-nums text-ink-primary">
                {formatTabularNumber(tx.taxAmount, scale)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">Net ({tx.currencyCode})</span>
              <span className="font-mono tabular-nums font-semibold text-ink-primary">
                {formatTabularNumber(tx.netAmount, scale)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">
                Base ({tx.functionalCurrencyCode} @ {Number(tx.exchangeRate).toFixed(2)})
              </span>
              <span className="font-mono tabular-nums font-semibold text-accent">
                {formatTabularNumber(tx.functionalAmount, funcScale)}
              </span>
            </div>
          </div>
        </div>

        {(tx.lines?.length ?? 0) > 0 && (
          <div className="space-y-1.5">
            <p className="font-semibold text-ink-primary">Transaction Lines ({tx.lines?.length})</p>
            <div className="border border-subtle rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-subtle bg-elevated/60 text-ink-secondary">
                    <th className="py-2 px-2.5">#</th>
                    <th className="py-2 px-2.5">Account</th>
                    <th className="py-2 px-2.5 text-right">Qty</th>
                    <th className="py-2 px-2.5 text-right">Unit Price</th>
                    <th className="py-2 px-2.5 text-right">Net ({tx.currencyCode})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  {tx.lines?.map((line) => (
                    <tr key={line.lineNumber}>
                      <td className="py-2 px-2.5 font-mono">{line.lineNumber}</td>
                      <td className="py-2 px-2.5">{line.accountLabel ?? line.accountId}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {line.quantity} {line.unitOfMeasure ?? ''}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {formatTabularNumber(line.unitPrice, scale)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-medium">
                        {formatTabularNumber(line.originalLineAmount, scale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(tx.attachments?.length ?? 0) > 0 && (
          <div className="space-y-1.5">
            <p className="font-semibold text-ink-primary">
              Supporting Attachments ({tx.attachments?.length})
            </p>
            <div className="border border-subtle rounded-md divide-y divide-subtle">
              {tx.attachments?.map((att) => (
                <div key={att.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-medium text-ink-primary truncate block">
                      {att.fileName}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {att.mimeType} · {Math.ceil(att.sizeBytes / 1024)} KB
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {att.storagePath && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleDownloadAttachment(att.storagePath, att.fileName)}
                      >
                        Signed Download
                      </Button>
                    )}
                    {att.storagePath && tx.status === 'DRAFT' && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => void handleDeleteAttachment(att.id, att.storagePath)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {txHistory.length > 0 && (
          <div className="space-y-1.5">
            <p className="font-semibold text-ink-primary">Status History</p>
            <div className="border border-subtle rounded-md divide-y divide-subtle">
              {txHistory.map((h) => (
                <div key={h.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span>
                    <span className="font-mono text-ink-primary">
                      {h.fromStatus ?? 'NEW'} {'->'} {h.toStatus}
                    </span>
                    {h.reason ? <span className="text-ink-secondary"> · {h.reason}</span> : null}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted shrink-0">
                    {h.changedAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showReversalForm && tx.status === 'POSTED' && (
          <div className="border border-warning/40 bg-warning/5 rounded-md p-3 space-y-2.5">
            <p className="font-semibold text-ink-primary">
              Create Reversal / Adjustment Entry
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <TextInput
                label="Reversal Transaction Number"
                placeholder={`REV-${tx.transactionNumber.replace(/^TRX-/, '')}`}
                value={reversalNumber}
                onChange={(e) => setReversalNumber(e.target.value)}
              />
              <TextInput
                label={`Adjustment Amount (${tx.currencyCode}, optional)`}
                placeholder={tx.netAmount}
                value={reversalAmount}
                onChange={(e) => setReversalAmount(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
            </div>
            <TextInput
              label="Audit Reason for Reversal"
              placeholder="e.g., Supplier credit note issued or wrong cost center allocation"
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setShowReversalForm(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="primary" disabled={busy} onClick={handleCreateReversal}>
                Confirm Reversal Draft
              </Button>
            </div>
          </div>
        )}

        {tx.status !== 'POSTED' &&
          tx.status !== 'REVERSED' &&
          tx.status !== 'VOIDED' &&
          tx.status !== 'CANCELLED' && (
            <div className="space-y-2.5 border-t border-subtle pt-3">
              <TextInput
                label="Workflow Audit Note / Reason (Optional)"
                placeholder="Verification note or rejection justification"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
              />
              <div className="flex flex-wrap justify-end gap-2">
                {tx.status === 'DRAFT' && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => handleTransition('CANCELLED')}
                    >
                      Cancel Draft
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy}
                      onClick={() => handleTransition('SUBMITTED')}
                    >
                      Submit for Approval
                    </Button>
                  </>
                )}
                {tx.status === 'SUBMITTED' && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => handleTransition('REJECTED')}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy || isSelfApprovalBlocked}
                      onClick={() => handleTransition('APPROVED')}
                    >
                      Approve Transaction
                    </Button>
                  </>
                )}
                {tx.status === 'APPROVED' && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() => handleTransition('POSTED')}
                  >
                    Post to General Ledger
                  </Button>
                )}
                {tx.status === 'REJECTED' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleTransition('DRAFT')}
                  >
                    Reopen as Draft
                  </Button>
                )}
              </div>
            </div>
          )}

        {tx.status === 'POSTED' && !showReversalForm && (
          <div className="flex justify-end border-t border-subtle pt-3">
            <Button size="sm" variant="secondary" onClick={() => setShowReversalForm(true)}>
              Create Reversal / Adjustment
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
