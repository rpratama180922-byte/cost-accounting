# CALCULATION_ENGINE.md

## 1. Execution Pipeline (`src/core/calculation/engine/calculationRunner.ts`)
1. **Idempotency Lookup**: Checks `(organizationId, idempotencyKey)` before executing; duplicate replays return the historical run without re-mutation.
2. **Formula Version Locking**: Resolves `FormulaDefinitionEntry` from `FormulaRegistry` and marks `(formulaCode, version)` as used, preventing silent mutation of historical formulas.
3. **Decimal-Safe Execution**: Runs pure computation using 28-digit `Decimal.js` precision (`ROUND_HALF_UP`); rounding occurs only at final presentation boundaries.
4. **Automated Reconciliation (`src/core/calculation/reconciliation/reconciler.ts`)**:
   - `RECON_TX_LINES`: Sum of transaction lines == header amount.
   - `RECON_DIRECT_INDIRECT`: Direct + Indirect == Total Cost.
   - `RECON_ALLOCATION_POOL`: Allocated detail lines == source cost pool.
   - `RECON_COST_OBJECTS`: Cost object totals == total allocated cost.
   - `RECON_FX_TRACEABILITY`: Original amount × FX rate == functional amount.
   - `explainVarianceBetweenRuns`: Attributes delta between baseline and current runs.
5. **Audit Lineage**: Stores `runId`, `formulaVersion`, `fxVersionRef`, `assumptionVersionRef`, `inputSnapshot`, `outputSummary`, `reconciliations`, and timestamps.
