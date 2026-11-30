import { useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '../../components/ui/Button.tsx';
import { SelectInput } from '../../components/ui/Input.tsx';
import { Alert, Modal } from '../../components/ui/Feedback.tsx';
import { toAppError } from '../../lib/errors.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';
import type { LedgerMasterCatalog } from '../../services/domain/transactionLedgerStore.ts';
import { transactionLedgerStore } from '../../services/domain/transactionLedgerStore.ts';
import {
  parseCsvMatrix,
  transactionService,
  type CsvImportMapping,
  type CsvImportValidationResult,
  type DomainTransactionRecord,
} from '../../services/domain/transactionService.ts';

const SAMPLE_CSV = `transaction_number,transaction_date,classification,description,currency,fx_rate,gross_amount,discount_amount,tax_amount,cost_center_code,account_code,payment_status
TRX-202611-0101,2026-11-19,DIRECT_MATERIAL_COST,Sheet metal fabrication raw order,IDR,1,42000000,1000000,4510000,CC-MFG-01,5100,UNPAID
TRX-202611-0102,2026-11-20,MARKETING_EXPENSE,Q4 B2B distributor trade expo,USD,16050,1800,0,0,CC-COM-02,6100,PAID
TRX-202611-0101,2026-11-21,OPERATING_EXPENSE,Intentional duplicate check row,IDR,1,1000000,0,0,CC-ADM-01,6100,UNPAID`;

const DEFAULT_MAPPING: CsvImportMapping = {
  transactionNumber: 'transaction_number',
  transactionDate: 'transaction_date',
  classificationCode: 'classification',
  description: 'description',
  currencyCode: 'currency',
  exchangeRate: 'fx_rate',
  grossAmount: 'gross_amount',
  discountAmount: 'discount_amount',
  taxAmount: 'tax_amount',
  costCenterCode: 'cost_center_code',
  accountCode: 'account_code',
  paymentStatus: 'payment_status',
};

export function TransactionImportModal({
  isOpen,
  onClose,
  ctx,
  catalog,
  existingTransactions,
  onCommitted,
}: {
  isOpen: boolean;
  onClose: () => void;
  ctx: ServiceContext;
  catalog: LedgerMasterCatalog;
  existingTransactions: readonly DomainTransactionRecord[];
  onCommitted: () => void;
}) {
  const [fileName, setFileName] = useState('sample_batch.csv');
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [mapping, setMapping] = useState<CsvImportMapping>(DEFAULT_MAPPING);
  const [periodId, setPeriodId] = useState(
    catalog.periods.find((p) => p.status === 'OPEN')?.id ?? catalog.periods[0]?.id ?? ''
  );
  const [validation, setValidation] = useState<CsvImportValidationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);

  const parsed = useMemo(() => parseCsvMatrix(csvText), [csvText]);

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''));
      setValidation(null);
    };
    reader.readAsText(file);
  };

  const runDryValidation = () => {
    setErrorMsg(null);
    const period = catalog.periods.find((p) => p.id === periodId);
    if (!period) {
      setErrorMsg('Please select a target accounting period.');
      return;
    }

    try {
      const existingNums = new Set(
        existingTransactions.map((t) => t.transactionNumber.toUpperCase())
      );
      const ccMap = new Map(catalog.costCenters.map((c) => [c.code.toUpperCase(), c.id]));
      const acctMap = new Map(catalog.accounts.map((a) => [a.code.toUpperCase(), a.id]));
      const result = transactionService.validateCsvImportRows({
        ctx,
        rows: parsed.rows,
        mapping,
        periodState: period,
        functionalCurrencyCode: catalog.functionalCurrency,
        existingTransactionNumbers: existingNums,
        costCenterCodeMap: ccMap,
        accountCodeMap: acctMap,
        defaultAccountId: catalog.accounts[0]?.id ?? '',
        customClassifications: catalog.classifications,
      });
      setValidation(result);
    } catch (err) {
      setErrorMsg(toAppError(err, 'VALIDATION').userMessage);
    }
  };

  const handleCommit = async () => {
    if (!validation || validation.validRowsCount === 0) return;
    setCommitting(true);
    setErrorMsg(null);
    try {
      await transactionLedgerStore.commitCsvImportBatch({
        ctx,
        catalog,
        fileName,
        validation,
      });
      onCommitted();
      onClose();
    } catch (err) {
      setErrorMsg(toAppError(err, 'DATABASE').userMessage);
    } finally {
      setCommitting(false);
    }
  };

  const downloadErrorReport = () => {
    if (!validation || validation.errors.length === 0) return;
    const csvRows = [
      'row_number,transaction_number,error_code,error_message',
      ...validation.errors.map(
        (e) =>
          `${e.rowNumber},"${e.transactionNumber.replace(/"/g, '""')}",${e.errorCode},"${e.errorMessage.replace(/"/g, '""')}"`
      ),
    ].join('\n');
    const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${validation.batchId}-errors.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const headerOptions = [
    { value: '', label: '— Unmapped —' },
    ...parsed.headers.map((h) => ({ value: h, label: h })),
  ];

  return (
    <Modal isOpen={isOpen} title="CSV Transaction Batch Import" onClose={onClose}>
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
        {errorMsg && (
          <Alert tone="negative" title="Import Error">
            {errorMsg}
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="font-medium text-ink-secondary inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              Upload CSV File (Excel CSV UTF-8)
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="text-xs text-ink-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-subtle file:bg-elevated file:text-ink-primary file:text-xs"
            />
          </div>
          <SelectInput
            label="Target Accounting Period"
            value={periodId}
            onChange={(e) => {
              setPeriodId(e.target.value);
              setValidation(null);
            }}
            options={catalog.periods.map((p) => ({
              value: p.id,
              label: `${p.name} · ${p.status}`,
            }))}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-ink-secondary">
              CSV Content Preview ({parsed.rows.length} rows detected)
            </span>
            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_CSV);
                setFileName('sample_batch.csv');
                setValidation(null);
              }}
              className="text-accent hover:underline"
            >
              Load Sample Batch
            </button>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setValidation(null);
            }}
            className="w-full rounded-md bg-canvas border border-subtle p-2.5 font-mono text-[11px] text-ink-primary focus-visible:outline-none focus-visible:border-accent"
          />
        </div>

        <div className="border-t border-subtle pt-3 space-y-2">
          <p className="font-semibold text-ink-primary">Column Mapping</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                ['transactionNumber', 'Tx Number'],
                ['transactionDate', 'Tx Date'],
                ['classificationCode', 'Classification'],
                ['grossAmount', 'Gross Amount'],
                ['costCenterCode', 'Cost Center'],
                ['accountCode', 'Account Code'],
              ] as const
            ).map(([fieldKey, label]) => (
              <SelectInput
                key={fieldKey}
                label={label}
                value={mapping[fieldKey]}
                onChange={(e) => {
                  setMapping((prev) => ({ ...prev, [fieldKey]: e.target.value }));
                  setValidation(null);
                }}
                options={headerOptions}
              />
            ))}
          </div>
        </div>

        {validation && (
          <div className="border border-subtle rounded-md p-3 bg-elevated/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-semibold text-ink-primary">
                Batch {validation.batchId}
              </span>
              <span className="text-ink-secondary tabular-nums">
                Total {validation.totalRows} · Valid{' '}
                <strong className="text-positive">{validation.validRowsCount}</strong> · Errors{' '}
                <strong className={validation.errorRowsCount > 0 ? 'text-negative' : 'text-ink-primary'}>
                  {validation.errorRowsCount}
                </strong>
              </span>
            </div>

            {validation.errors.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-negative">Validation & Duplicate Errors</span>
                  <Button size="sm" variant="secondary" onClick={downloadErrorReport}>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Error Report CSV
                  </Button>
                </div>
                <div className="max-h-32 overflow-y-auto border border-subtle rounded bg-canvas divide-y divide-subtle">
                  {validation.errors.map((err) => (
                    <div key={`${err.rowNumber}-${err.errorCode}`} className="px-2.5 py-1.5 flex justify-between gap-2">
                      <span className="font-mono text-ink-secondary">
                        Row {err.rowNumber} ({err.transactionNumber})
                      </span>
                      <span className="text-negative text-right">{err.errorMessage}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-subtle pt-3">
          <Button size="sm" variant="secondary" onClick={runDryValidation}>
            Validate & Check Duplicates
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!validation || validation.validRowsCount === 0 || committing}
            onClick={handleCommit}
          >
            Confirm Import ({validation?.validRowsCount ?? 0} Rows)
          </Button>
        </div>
      </div>
    </Modal>
  );
}
