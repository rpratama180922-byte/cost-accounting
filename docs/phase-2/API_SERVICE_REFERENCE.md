# API_SERVICE_REFERENCE.md

All domain services live in `src/services/domain/` and enforce:
1. `assertAuthorized(ctx, permission)` RBAC validation.
2. `validateInput(schema, raw)` strict Zod schema validation.
3. `AppError` mapping (`src/lib/errors.ts`) + structured logging (`src/lib/logger.ts`).

| Service | File | Key Methods |
| --- | --- | --- |
| `organizationService` | `organizationService.ts` | `listMyOrganizations`, `updateSettings` |
| `costCenterService` | `organizationService.ts` | `buildCostCenterPayload` |
| `masterDataService` | `masterDataService.ts` | `prepareChartOfAccountRecord` |
| `currencyService` | `masterDataService.ts` | `prepareFxRateRecord`, `convertAmount` |
| `transactionService` | `transactionService.ts` | `prepareValidatedTransaction`, `transitionStatus` |
| `costingService` | `costingAllocationService.ts` | `validateClassification`, `aggregateCosts`, `calculateJobCost`, `calculateProcessCost` |
| `allocationService` | `costingAllocationService.ts` | `runDirectAllocation`, `runStepDownAllocation`, `runReciprocalAllocation`, `runActivityBasedCosting` |
| `calculationService` | `costingAllocationService.ts` | `executeVersionedRun` |
| `budgetService` | `costingAllocationService.ts` | `prepareBudgetLine` |
| `syncService` | `syncAuditService.ts` | `evaluateSyncOperation` |
| `auditService` | `syncAuditService.ts` | `recordAuditEvent` |
