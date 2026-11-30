import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  clearSessionLogs,
  getSessionLogs,
  logEvent,
  subscribeLogs,
  type LogRecord,
} from '../../lib/logger.ts';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable, type DataColumn } from '../../components/ui/DataTable.tsx';
import { SearchInput, SelectInput } from '../../components/ui/Input.tsx';

export function AuditLogsView() {
  const [logs, setLogs] = useState<LogRecord[]>(() => [...getSessionLogs()]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'DENIED' | 'FAILED'>('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');

  useEffect(() => {
    setLogs([...getSessionLogs()]);
    const unsub = subscribeLogs((record) => {
      setLogs((prev) => [record, ...prev].slice(0, 250));
    });
    return unsub;
  }, []);

  const handleTestLog = () => {
    logEvent({
      module: 'administration',
      action: 'audit.redaction_check',
      resultStatus: 'SUCCESS',
      metadata: {
        sampleNote: 'Verified log context',
        accessToken: 'should-be-redacted',
        password: 'should-be-redacted',
      },
    });
  };

  const modules = useMemo(() => {
    const unique = Array.from(new Set(logs.map((l) => l.module))).sort();
    return ['ALL', ...unique];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((r) => {
      if (statusFilter !== 'ALL' && r.resultStatus !== statusFilter) return false;
      if (moduleFilter !== 'ALL' && r.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        r.action.toLowerCase().includes(q) ||
        r.module.toLowerCase().includes(q) ||
        JSON.stringify(r.metadata ?? {}).toLowerCase().includes(q)
      );
    });
  }, [logs, search, statusFilter, moduleFilter]);

  const columns: DataColumn<LogRecord>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (r) => <span className="font-mono text-xs text-ink-secondary">{r.timestamp}</span>,
    },
    {
      key: 'module',
      header: 'Module / Action',
      render: (r) => (
        <span>
          <span className="font-medium text-ink-primary">{r.module}</span>
          <span className="mx-1.5 text-ink-muted">·</span>
          <span className="font-mono text-xs text-ink-secondary">{r.action}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <span
          className={
            r.resultStatus === 'SUCCESS'
              ? 'text-positive font-medium'
              : r.resultStatus === 'DENIED'
                ? 'text-warning font-medium'
                : 'text-negative font-medium'
          }
        >
          {r.resultStatus}
        </span>
      ),
    },
    {
      key: 'metadata',
      header: 'Sanitized Metadata',
      render: (r) => (
        <span className="font-mono text-xs text-ink-muted break-all">
          {r.metadata ? JSON.stringify(r.metadata) : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          Structured Logging &amp; Immutable Audit Trail
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          Session-buffered contextual audit stream with automatic secret redaction across financial mutations, CSV imports, exports, and permission denials. Persistent records map to <code>public.audit_logs</code>.
        </p>
      </div>

      <SurfacePanel
        title="Session Audit Event Stream"
        subtitle={`Retaining ${logs.length} buffered session events with automatic token/password redaction.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleTestLog}>
              Emit Redaction Test Event
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={logs.length === 0}
              onClick={() => {
                clearSessionLogs();
                setLogs([]);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Buffer
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <SearchInput
            aria-label="Filter audit events"
            placeholder="Search action, module, metadata..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <SelectInput
            aria-label="Filter audit module"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            options={modules.map((m) => ({
              value: m,
              label: m === 'ALL' ? 'All Modules' : m,
            }))}
          />
          <SelectInput
            aria-label="Filter audit status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'SUCCESS' | 'DENIED' | 'FAILED')
            }
            options={[
              { value: 'ALL', label: 'All Result Statuses' },
              { value: 'SUCCESS', label: 'SUCCESS' },
              { value: 'DENIED', label: 'DENIED' },
              { value: 'FAILED', label: 'FAILED' },
            ]}
          />
        </div>

        <DataTable
          columns={columns}
          rows={filteredLogs}
          getRowKey={(r) => `${r.requestId}-${r.timestamp}`}
          emptyTitle="No matching audit events"
          emptyDescription="Perform a transaction, CSV export, or click 'Emit Redaction Test Event' to inspect the redacted audit log stream."
        />
      </SurfacePanel>
    </div>
  );
}
