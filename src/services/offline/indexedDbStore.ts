export interface IndexedDbOfflinePartition<TBundle = unknown> {
  partitionKey: string;
  userId: string;
  organizationId: string;
  updatedAt: string;
  bundle: TBundle;
}

export interface OfflineSyncOperationRecord {
  operationId: string;
  partitionKey: string;
  userId: string;
  organizationId: string;
  entityType: string;
  entityId: string;
  operation: 'CREATE' | 'UPDATE' | 'SUBMIT' | 'VOID';
  baseVersion: number;
  idempotencyKey: string;
  transactionNumber: string;
  payload: Record<string, unknown>;
  createdAt: string;
  deviceId: string;
  syncStatus: 'PENDING_SYNC' | 'SYNCED' | 'CONFLICT' | 'FAILED';
  retryCount: number;
  lastError?: string;
}

const DB_NAME = 'cost_intelligence_os_offline';
const DB_VERSION = 1;
const STORE_BUNDLES = 'ledger_bundles';
const STORE_OUTBOX = 'sync_outbox';
const STORE_CLASSIFICATIONS = 'cost_classifications';

const memoryBundles = new Map<string, IndexedDbOfflinePartition>();
const memoryOutbox = new Map<string, OfflineSyncOperationRecord>();
const memoryClassifications = new Map<string, unknown>();

function buildPartitionKey(userId: string, organizationId: string): string {
  return `${userId.trim() || 'anon'}::${organizationId.trim() || 'default-org'}`;
}

export function getOfflineDeviceId(): string {
  if (typeof window === 'undefined' || !window.localStorage) {
    return 'node-test-runtime';
  }
  const key = 'cost_os_device_id';
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev-${crypto.randomUUID().slice(0, 12)}`
      : `dev-${Date.now()}`;
  window.localStorage.setItem(key, generated);
  return generated;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_BUNDLES)) {
        db.createObjectStore(STORE_BUNDLES, { keyPath: 'partitionKey' });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        const outboxStore = db.createObjectStore(STORE_OUTBOX, { keyPath: 'operationId' });
        outboxStore.createIndex('by_partition', 'partitionKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CLASSIFICATIONS)) {
        db.createObjectStore(STORE_CLASSIFICATIONS, { keyPath: 'partitionKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB store'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openOfflineDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = executor(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB request failed on ${storeName}`));
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error(`IndexedDB transaction failed on ${storeName}`));
    };
  });
}

export const indexedDbStore = {
  buildPartitionKey,

  async getBundle<TBundle>(
    userId: string,
    organizationId: string
  ): Promise<IndexedDbOfflinePartition<TBundle> | null> {
    const partitionKey = buildPartitionKey(userId, organizationId);
    if (!hasIndexedDb()) {
      const record = memoryBundles.get(partitionKey);
      return (record as IndexedDbOfflinePartition<TBundle> | undefined) ?? null;
    }
    try {
      const found = await withStore<IndexedDbOfflinePartition<TBundle> | undefined>(
        STORE_BUNDLES,
        'readonly',
        (store) => store.get(partitionKey)
      );
      return found ?? null;
    } catch {
      const record = memoryBundles.get(partitionKey);
      return (record as IndexedDbOfflinePartition<TBundle> | undefined) ?? null;
    }
  },

  async saveBundle<TBundle>(
    userId: string,
    organizationId: string,
    bundle: TBundle
  ): Promise<IndexedDbOfflinePartition<TBundle>> {
    const partitionKey = buildPartitionKey(userId, organizationId);
    const record: IndexedDbOfflinePartition<TBundle> = {
      partitionKey,
      userId,
      organizationId,
      updatedAt: new Date().toISOString(),
      bundle,
    };
    memoryBundles.set(partitionKey, record);
    if (hasIndexedDb()) {
      try {
        await withStore(STORE_BUNDLES, 'readwrite', (store) => store.put(record));
      } catch {
        // Fallback already stored in memoryBundles
      }
    }
    return record;
  },

  async saveClassificationMatrix<T>(userId: string, organizationId: string, rules: T[]): Promise<void> {
    const partitionKey = buildPartitionKey(userId, organizationId);
    const payload = {
      partitionKey,
      userId,
      organizationId,
      updatedAt: new Date().toISOString(),
      rules,
    };
    memoryClassifications.set(partitionKey, payload);
    if (hasIndexedDb()) {
      try {
        await withStore(STORE_CLASSIFICATIONS, 'readwrite', (store) => store.put(payload));
      } catch {
        // Fallback already stored in memoryClassifications
      }
    }
  },

  async getClassificationMatrix<T>(userId: string, organizationId: string): Promise<T[] | null> {
    const partitionKey = buildPartitionKey(userId, organizationId);
    if (!hasIndexedDb()) {
      const cached = memoryClassifications.get(partitionKey) as { rules?: T[] } | undefined;
      return cached?.rules ?? null;
    }
    try {
      const found = await withStore<{ rules?: T[] } | undefined>(
        STORE_CLASSIFICATIONS,
        'readonly',
        (store) => store.get(partitionKey)
      );
      return found?.rules ?? null;
    } catch {
      const cached = memoryClassifications.get(partitionKey) as { rules?: T[] } | undefined;
      return cached?.rules ?? null;
    }
  },

  async enqueueOutboxOperation(op: Omit<OfflineSyncOperationRecord, 'partitionKey'>): Promise<void> {
    const partitionKey = buildPartitionKey(op.userId, op.organizationId);
    const record: OfflineSyncOperationRecord = {
      ...op,
      partitionKey,
    };
    memoryOutbox.set(record.operationId, record);
    if (hasIndexedDb()) {
      try {
        await withStore(STORE_OUTBOX, 'readwrite', (store) => store.put(record));
      } catch {
        // Memory store retains outbox item
      }
    }
  },

  async listOutboxOperations(
    userId: string,
    organizationId: string
  ): Promise<OfflineSyncOperationRecord[]> {
    const partitionKey = buildPartitionKey(userId, organizationId);
    if (!hasIndexedDb()) {
      return Array.from(memoryOutbox.values()).filter((op) => op.partitionKey === partitionKey);
    }
    try {
      const db = await openOfflineDb();
      return await new Promise<OfflineSyncOperationRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_OUTBOX, 'readonly');
        const store = tx.objectStore(STORE_OUTBOX);
        const index = store.index('by_partition');
        const req = index.getAll(partitionKey);
        req.onsuccess = () => resolve((req.result as OfflineSyncOperationRecord[]) ?? []);
        req.onerror = () => reject(req.error ?? new Error('Failed reading sync_outbox'));
        tx.oncomplete = () => db.close();
      });
    } catch {
      return Array.from(memoryOutbox.values()).filter((op) => op.partitionKey === partitionKey);
    }
  },

  /**
   * PRD Section 15.6 Local Data Security:
   * Wipes cached financial bundles, cost classification rules, and pending local storage
   * for the specified user (or all local partitions on logout).
   */
  async clearSensitiveOfflineData(userId?: string): Promise<void> {
    if (userId) {
      const prefix = `${userId.trim()}::`;
      for (const k of Array.from(memoryBundles.keys())) {
        if (k.startsWith(prefix)) memoryBundles.delete(k);
      }
      for (const k of Array.from(memoryClassifications.keys())) {
        if (k.startsWith(prefix)) memoryClassifications.delete(k);
      }
      for (const [opId, op] of Array.from(memoryOutbox.entries())) {
        if (op.userId === userId) memoryOutbox.delete(opId);
      }
    } else {
      memoryBundles.clear();
      memoryClassifications.clear();
      memoryOutbox.clear();
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('cost_os_sprint1_sandbox_v1');
    }

    if (hasIndexedDb()) {
      try {
        const db = await openOfflineDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction([STORE_BUNDLES, STORE_OUTBOX, STORE_CLASSIFICATIONS], 'readwrite');
          if (!userId) {
            tx.objectStore(STORE_BUNDLES).clear();
            tx.objectStore(STORE_OUTBOX).clear();
            tx.objectStore(STORE_CLASSIFICATIONS).clear();
          } else {
            const prefix = `${userId.trim()}::`;
            const purgePrefix = (storeName: string, keyProp: 'partitionKey' | 'operationId') => {
              const store = tx.objectStore(storeName);
              const cursorReq = store.openCursor();
              cursorReq.onsuccess = () => {
                const cursor = cursorReq.result;
                if (!cursor) return;
                const val = cursor.value as Record<string, string>;
                if (
                  (val.partitionKey && val.partitionKey.startsWith(prefix)) ||
                  (keyProp === 'operationId' && val.userId === userId)
                ) {
                  cursor.delete();
                }
                cursor.continue();
              };
            };
            purgePrefix(STORE_BUNDLES, 'partitionKey');
            purgePrefix(STORE_OUTBOX, 'operationId');
            purgePrefix(STORE_CLASSIFICATIONS, 'partitionKey');
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error ?? new Error('Failed clearing IndexedDB cache'));
          };
        });
      } catch {
        // Safe best-effort purge
      }
    }
  },
};
