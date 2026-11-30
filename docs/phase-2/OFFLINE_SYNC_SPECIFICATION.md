# OFFLINE_SYNC_SPECIFICATION.md

## Hybrid Offline Backend Contract (`sync_operations` & `sync_conflicts` + `syncService`)
1. **Local Drafts Permitted**: Users may compose `DRAFT` entries locally with an `idempotencyKey` and `baseVersion`.
2. **Server as Source of Truth**: All mutations route through `syncService.evaluateSyncOperation` and `public.sync_operations`.
3. **No Last-Write-Wins (LWW)**:
   - If server record `status === 'POSTED'`, mutation is marked `CONFLICT` (`POSTED_IMMUTABLE`) — requires an official adjustment/reversal entry.
   - If server `version > baseVersion`, mutation is marked `CONFLICT` (`STALE_VERSION`) and logged to `public.sync_conflicts` for explicit user resolution (`DISCARD_CLIENT`, `CREATE_ADJUSTMENT`, `MANUAL_MERGE`).
   - If target `accounting_period` is `CLOSED`, mutation is `REJECTED` (`CLOSED_PERIOD`).
   - RBAC permissions (`financial:write`) are re-verified on the server during sync processing.
4. **Idempotent Replay**: Duplicate `(organization_id, idempotency_key)` returns `ACKED` without re-applying side effects.
