import { useMemo, useState } from 'react';
import { FileUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button.tsx';
import { CurrencyInput, SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, Modal } from '../../components/ui/Feedback.tsx';
import { d, roundAmount, sumDecimals } from '../../core/calculation/precision.ts';
import { formatTabularNumber } from '../../lib/decimal.ts';
import { toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';
import type { LedgerMasterCatalog } from '../../services/domain/transactionLedgerStore.ts';
import { transactionLedgerStore } from '../../services/domain/transactionLedgerStore.ts';
import type { DomainTransactionRecord, PaymentStatus } from '../../services/domain/transactionService.ts';
import { findTransactionClassification } from '../../services/domain/transactionClassifications.ts';
import { validateAttachmentFile } from '../../services/supabase/storageService.ts';

interface DraftLineState {
  key: string;
  accountId: string;
  costCenterId: string;
  unitOfMeasure: string;
  quantity: string;
  unitPrice: string;
  discountAmount: string;
  taxAmount: string;
  costBehaviorOverride: '' | 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE';
  directnessOverride: '' | 'DIRECT' | 'INDIRECT';
  description: string;
}

function computeLineNet(line: DraftLineState): string {
  try {
    const qty = d(line.quantity || '0');
    const price = d(line.unitPrice || '0');
    const disc = d(line.discountAmount || '0');
    const tax = d(line.taxAmount || '0');
    return roundAmount(qty.times(price).minus(disc).plus(tax));
  } catch {
    return '0.000000';
  }
}

export function TransactionEntryDrawer({
  isOpen,
  onClose,
  ctx,
  catalog,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  ctx: ServiceContext;
  catalog: LedgerMasterCatalog;
  onCreated: (tx: DomainTransactionRecord) => void;
}) {
  const defaultPeriod = catalog.periods.find((p) => p.status === 'OPEN') ?? catalog.periods[0];
  const defaultAcct = catalog.accounts[0]?.id ?? '';

  const [transactionNumber, setTransactionNumber] = useState(
    () => `TRX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [transactionDate, setTransactionDate] = useState(
    defaultPeriod?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [accountingPeriodId, setAccountingPeriodId] = useState(defaultPeriod?.id ?? '');
  const [classificationCode, setClassificationCode] = useState('DIRECT_MATERIAL_COST');
  const [description, setDescription] = useState('');
  const [currencyCode, setCurrencyCode] = useState(catalog.functionalCurrency || 'IDR');
  const [exchangeRate, setExchangeRate] = useState('1');
  const [branchId, setBranchId] = useState(catalog.branches[0]?.id ?? '');
  const [departmentId, setDepartmentId] = useState(catalog.departments[0]?.id ?? '');
  const [costCenterId, setCostCenterId] = useState(catalog.costCenters[0]?.id ?? '');
  const [projectId, setProjectId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('UNPAID');
  const [offlineModeEntry, setOfflineModeEntry] = useState(false);

  const [lines, setLines] = useState<DraftLineState[]>([
    {
      key: 'line-1',
      accountId: defaultAcct,
      costCenterId: catalog.costCenters[0]?.id ?? '',
      unitOfMeasure: 'UNIT',
      quantity: '1',
      unitPrice: '0',
      discountAmount: '0',
      taxAmount: '0',
      costBehaviorOverride: '',
      directnessOverride: '',
      description: '',
    },
  ]);

  const [attachments, setAttachments] = useState<
    Array<{ fileName: string; mimeType: string; sizeBytes: number }>
  >([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const classMeta = findTransactionClassification(classificationCode, catalog.classifications);

  const totals = useMemo(() => {
    try {
      const gross = sumDecimals(
        lines.map((l) => d(l.quantity || '0').times(d(l.unitPrice || '0')))
      );
      const discount = sumDecimals(lines.map((l) => d(l.discountAmount || '0')));
      const tax = sumDecimals(lines.map((l) => d(l.taxAmount || '0')));
      const net = gross.minus(discount).plus(tax);
      const rate = d(exchangeRate || '1');
      const functional = net.times(rate);
      return {
        grossAmount: roundAmount(gross),
        discountAmount: roundAmount(discount),
        taxAmount: roundAmount(tax),
        netAmount: roundAmount(net),
        functionalAmount: roundAmount(functional),
        valid: net.gte(0) && rate.gt(0),
      };
    } catch {
      return {
        grossAmount: '0.000000',
        discountAmount: '0.000000',
        taxAmount: '0.000000',
        netAmount: '0.000000',
        functionalAmount: '0.000000',
        valid: false,
      };
    }
  }, [lines, exchangeRate]);

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrencyCode(nextCurrency);
    const rate = catalog.fxRatesToFunctional[nextCurrency] ?? '1';
    setExchangeRate(rate);
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length + 1}`,
        accountId: defaultAcct,
        costCenterId,
        unitOfMeasure: 'UNIT',
        quantity: '1',
        unitPrice: '0',
        discountAmount: '0',
        taxAmount: '0',
        costBehaviorOverride: '',
        directnessOverride: '',
        description: '',
      },
    ]);
  };

  const removeLine = (key: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== key) : prev));
  };

  const updateLine = (key: string, patch: Partial<DraftLineState>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSave = async (submitImmediately: boolean) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const preparedPayload = {
        organizationId: catalog.organizationId,
        accountingPeriodId,
        branchId: branchId || null,
        departmentId: departmentId || null,
        costCenterId: costCenterId || null,
        projectId: projectId || null,
        customerId: customerId || null,
        vendorId: vendorId || null,
        transactionNumber: transactionNumber.trim(),
        transactionType: classMeta?.baseTransactionType ?? 'EXPENSE',
        classificationCode,
        transactionDate,
        currencyCode,
        functionalCurrencyCode: catalog.functionalCurrency,
        grossAmount: totals.grossAmount,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        netAmount: totals.netAmount,
        originalAmount: totals.netAmount,
        exchangeRate,
        paymentStatus,
        approvalStatus: submitImmediately ? 'PENDING' : 'NOT_REQUIRED',
        description: description.trim(),
        sourceChannel: offlineModeEntry ? 'OFFLINE_SYNC' : 'MANUAL',
        idempotencyKey: `manual-${transactionNumber.trim()}`,
        lines: lines.map((l, idx) => ({
          lineNumber: idx + 1,
          accountId: l.accountId,
          costCenterId: l.costCenterId || costCenterId || null,
          projectId: projectId || null,
          unitOfMeasure: l.unitOfMeasure || 'UNIT',
          quantity: l.quantity || '1',
          unitPrice: l.unitPrice || '0',
          discountAmount: l.discountAmount || '0',
          taxAmount: l.taxAmount || '0',
          originalLineAmount: computeLineNet(l),
          costBehaviorOverride: l.costBehaviorOverride || null,
          directnessOverride: l.directnessOverride || null,
          description: l.description || description.trim(),
        })),
      };

      const created = await transactionLedgerStore.createTransaction({
        ctx,
        catalog,
        rawInput: preparedPayload,
        submitImmediately,
        attachments,
        attachmentFiles,
      });

      onCreated(created);
      onClose();
    } catch (err) {
      setErrorMsg(toAppError(err, 'VALIDATION').userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Record Financial Transaction" onClose={onClose}>
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {errorMsg && (
          <Alert tone="negative" title="Validation Failed">
            {errorMsg}
          </Alert>
        )}

        {!previewMode ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInput
                id="tx-number"
                label="Transaction Number"
                value={transactionNumber}
                onChange={(e) => setTransactionNumber(e.target.value)}
                required
              />
              <SelectInput
                id="tx-classification"
                label="Transaction Classification"
                value={classificationCode}
                onChange={(e) => setClassificationCode(e.target.value)}
                options={catalog.classifications.map((c) => ({
                  value: c.code,
                  label: `${c.name} (${c.impactDirection})`,
                }))}
              />
              <SelectInput
                id="tx-period"
                label="Accounting Period"
                value={accountingPeriodId}
                onChange={(e) => setAccountingPeriodId(e.target.value)}
                options={catalog.periods.map((p) => ({
                  value: p.id,
                  label: `${p.name} · ${p.status}`,
                }))}
              />
              <TextInput
                id="tx-date"
                label="Transaction Date"
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
              />
            </div>

            <TextInput
              id="tx-description"
              label="Description / Business Purpose"
              placeholder="e.g., Raw material batch #204 for Surabaya Plant"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SelectInput
                id="tx-currency"
                label="Currency"
                value={currencyCode}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                options={['IDR', 'USD', 'SGD', 'EUR', 'JPY'].map((c) => ({ value: c, label: c }))}
              />
              <TextInput
                id="tx-fx-rate"
                label={`FX Rate to ${catalog.functionalCurrency}`}
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="text-right font-mono tabular-nums"
              />
              <SelectInput
                id="tx-payment-status"
                label="Payment Status"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                options={[
                  { value: 'UNPAID', label: 'Unpaid' },
                  { value: 'PARTIAL', label: 'Partial' },
                  { value: 'PAID', label: 'Paid' },
                  { value: 'OVERDUE', label: 'Overdue' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SelectInput
                id="tx-branch"
                label="Branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.branches.map((b) => ({ value: b.id, label: b.name })),
                ]}
              />
              <SelectInput
                id="tx-dept"
                label="Department"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.departments.map((dept) => ({ value: dept.id, label: dept.name })),
                ]}
              />
              <SelectInput
                id="tx-cc"
                label="Cost Center"
                value={costCenterId}
                onChange={(e) => setCostCenterId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.costCenters.map((cc) => ({ value: cc.id, label: cc.name })),
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SelectInput
                id="tx-project"
                label="Project (Optional)"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
              <SelectInput
                id="tx-customer"
                label="Customer (Optional)"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.customers.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
              <SelectInput
                id="tx-vendor"
                label="Vendor (Optional)"
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                options={[
                  { value: '', label: '— None —' },
                  ...catalog.vendors.map((v) => ({ value: v.id, label: v.name })),
                ]}
              />
            </div>

            <div className="border-t border-subtle pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Transaction Line Items ({lines.length})
                </span>
                <Button size="sm" variant="secondary" onClick={addLine}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Line
                </Button>
              </div>

              {lines.map((line, index) => (
                <div
                  key={line.key}
                  className="p-3 rounded-md border border-subtle bg-elevated/30 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span className="font-mono">Line #{index + 1}</span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        className="text-negative hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <SelectInput
                      label="Account / COA Mapping"
                      value={line.accountId}
                      onChange={(e) => updateLine(line.key, { accountId: e.target.value })}
                      options={catalog.accounts.map((a) => ({ value: a.id, label: a.name }))}
                    />
                    <TextInput
                      label="Unit of Measure"
                      value={line.unitOfMeasure}
                      onChange={(e) => updateLine(line.key, { unitOfMeasure: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <SelectInput
                      label="Line Cost Behavior Axis"
                      value={line.costBehaviorOverride}
                      onChange={(e) =>
                        updateLine(line.key, {
                          costBehaviorOverride: e.target.value as DraftLineState['costBehaviorOverride'],
                        })
                      }
                      options={[
                        {
                          value: '',
                          label: `Default (${classMeta?.defaultCostBehavior ?? 'FIXED'})`,
                        },
                        { value: 'FIXED', label: 'Fixed' },
                        { value: 'VARIABLE', label: 'Variable' },
                        { value: 'SEMI_VARIABLE', label: 'Semi-Variable' },
                      ]}
                    />
                    <SelectInput
                      label="Line Directness Axis"
                      value={line.directnessOverride}
                      onChange={(e) =>
                        updateLine(line.key, {
                          directnessOverride: e.target.value as DraftLineState['directnessOverride'],
                        })
                      }
                      options={[
                        {
                          value: '',
                          label: `Default (${classMeta?.defaultDirectness ?? 'INDIRECT'})`,
                        },
                        { value: 'DIRECT', label: 'Direct (Traceable)' },
                        { value: 'INDIRECT', label: 'Indirect (Pool / Shared)' },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <TextInput
                      label="Quantity"
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      className="text-right font-mono tabular-nums"
                    />
                    <CurrencyInput
                      currency={currencyCode}
                      label="Unit Price"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                    />
                    <CurrencyInput
                      currency={currencyCode}
                      label="Discount"
                      value={line.discountAmount}
                      onChange={(e) => updateLine(line.key, { discountAmount: e.target.value })}
                    />
                    <CurrencyInput
                      currency={currencyCode}
                      label="Tax"
                      value={line.taxAmount}
                      onChange={(e) => updateLine(line.key, { taxAmount: e.target.value })}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-ink-secondary pt-1">
                    <span>Line Net Total ({currencyCode})</span>
                    <span className="font-mono tabular-nums font-semibold text-ink-primary">
                      {formatTabularNumber(computeLineNet(line), currencyCode === 'IDR' || currencyCode === 'JPY' ? 0 : 2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-subtle pt-3 flex flex-col gap-2">
              <label className="text-xs font-medium text-ink-secondary inline-flex items-center gap-2">
                <FileUp className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Supporting Document Attachment (Private Storage · Max 10 MB · PDF/Image/CSV/Excel)
              </label>
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.xls,application/pdf,image/png,image/jpeg,image/webp,text/csv"
                onChange={(e) => {
                  setErrorMsg(null);
                  const files = Array.from(e.target.files ?? []);
                  try {
                    for (const f of files) {
                      validateAttachmentFile(f);
                    }
                    setAttachmentFiles(files);
                    setAttachments(
                      files.map((f) => ({
                        fileName: f.name,
                        mimeType: f.type || 'application/octet-stream',
                        sizeBytes: Math.max(f.size, 1),
                      }))
                    );
                  } catch (err) {
                    setErrorMsg(toAppError(err, 'VALIDATION').userMessage);
                    setAttachmentFiles([]);
                    setAttachments([]);
                  }
                }}
                className="text-xs text-ink-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-subtle file:bg-elevated file:text-ink-primary file:text-xs"
              />
              {attachments.length > 0 && (
                <p className="text-xs text-ink-muted">
                  Attached ({attachments.length}): {attachments.map((a) => `${a.fileName} (${Math.ceil(a.sizeBytes / 1024)} KB)`).join(', ')}
                </p>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offlineModeEntry}
                  onChange={(e) => setOfflineModeEntry(e.target.checked)}
                />
                Queue via Offline Sync Outbox (draft stays unposted until server-side posting)
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-3 border border-subtle rounded-md p-4 bg-elevated/30 text-xs">
            <p className="font-semibold text-ink-primary">Pre-Save Financial Verification Preview</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4">
              <span className="text-ink-secondary">Transaction Number</span>
              <span className="font-mono text-ink-primary">{transactionNumber}</span>
              <span className="text-ink-secondary">Classification</span>
              <span className="text-ink-primary">
                {classMeta?.name} · {classMeta?.defaultCostBehavior} · {classMeta?.defaultDirectness}
              </span>
              <span className="text-ink-secondary">Transaction Date</span>
              <span className="font-mono text-ink-primary">{transactionDate}</span>
              <span className="text-ink-secondary">Gross ({currencyCode})</span>
              <span className="font-mono tabular-nums text-right text-ink-primary">{totals.grossAmount}</span>
              <span className="text-ink-secondary">Discount ({currencyCode})</span>
              <span className="font-mono tabular-nums text-right text-ink-primary">{totals.discountAmount}</span>
              <span className="text-ink-secondary">Tax ({currencyCode})</span>
              <span className="font-mono tabular-nums text-right text-ink-primary">{totals.taxAmount}</span>
              <span className="text-ink-secondary font-semibold">Net Transaction Amount</span>
              <span className="font-mono tabular-nums text-right font-semibold text-ink-primary">
                {currencyCode} {totals.netAmount}
              </span>
              <span className="text-ink-secondary font-semibold">
                Base Value ({catalog.functionalCurrency} @ {exchangeRate})
              </span>
              <span className="font-mono tabular-nums text-right font-semibold text-accent">
                {catalog.functionalCurrency} {totals.functionalAmount}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-3">
          <div className="text-xs text-ink-secondary">
            Net:{' '}
            <span className="font-mono tabular-nums font-semibold text-ink-primary">
              {currencyCode} {formatTabularNumber(totals.netAmount, currencyCode === 'IDR' || currencyCode === 'JPY' ? 0 : 2)}
            </span>{' '}
            · Base:{' '}
            <span className="font-mono tabular-nums font-semibold text-accent">
              {catalog.functionalCurrency}{' '}
              {formatTabularNumber(
                totals.functionalAmount,
                catalog.functionalCurrency === 'IDR' || catalog.functionalCurrency === 'JPY' ? 0 : 2
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPreviewMode((v) => !v)}>
              {previewMode ? 'Edit Fields' : 'Preview Before Save'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={submitting || !totals.valid || !description.trim()}
              onClick={() => handleSave(false)}
            >
              Save Draft
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={submitting || !totals.valid || !description.trim()}
              onClick={() => handleSave(true)}
            >
              Submit for Approval
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
