import { useCallback, useEffect, useState } from 'react';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { transactionLedgerStore, type LedgerMasterCatalog } from '../../services/domain/transactionLedgerStore.ts';
import type { DomainTransactionRecord } from '../../services/domain/transactionService.ts';
import { planningForecastService, type PlanningBundle } from '../../services/domain/planningForecastService.ts';
import { biIntelligenceService, type BiIntelligenceBundle } from '../../services/domain/biIntelligenceService.ts';
import type { ServiceContext } from '../../services/domain/schemas.ts';

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function useWorkspaceBundles() {
  const { activeUserId, activeMembership, effectiveRole } = useAppSession();
  const [catalog, setCatalog] = useState<LedgerMasterCatalog | null>(null);
  const [transactions, setTransactions] = useState<DomainTransactionRecord[]>([]);
  const [planning, setPlanning] = useState<PlanningBundle | null>(null);
  const [bi, setBi] = useState<BiIntelligenceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ledger = await transactionLedgerStore.loadLedgerBundle(
        activeUserId,
        activeMembership?.organizationId
      );
      setCatalog(ledger.catalog);
      setTransactions(ledger.transactions);

      const ctx: ServiceContext = {
        userId: activeUserId,
        organizationId: ledger.catalog.organizationId,
        roleCode: effectiveRole,
      };

      const [planRes, biRes] = await Promise.all([
        planningForecastService.loadBundle(ctx, ledger.catalog).catch(() => null),
        biIntelligenceService.loadBundle(ctx, ledger.catalog, ledger.transactions).catch(() => null),
      ]);

      setPlanning(planRes);
      setBi(biRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data workspace.');
    } finally {
      setLoading(false);
    }
  }, [activeUserId, activeMembership?.organizationId, effectiveRole]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const serviceContext: ServiceContext | null = catalog
    ? {
        userId: activeUserId,
        organizationId: catalog.organizationId,
        roleCode: effectiveRole,
      }
    : null;

  return {
    catalog,
    transactions,
    planning,
    setPlanning,
    bi,
    setBi,
    loading,
    error,
    reload,
    serviceContext,
    effectiveRole,
  };
}
