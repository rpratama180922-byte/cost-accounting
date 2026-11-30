import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Radio,
  RefreshCw,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import {
  detectBrowserStorageReady,
  evaluateWebLiveStatus,
  probeApiHealth,
  type ApiHealthProbeResult,
  type WebOverallStatus,
} from '../../services/system/webHealthMonitor.ts';

const POLL_INTERVAL_MS = 30_000;

const STATUS_STYLE: Record<
  WebOverallStatus,
  {
    badgeLabel: string;
    buttonClass: string;
    dotClass: string;
    pingClass: string;
  }
> = {
  LIVE: {
    badgeLabel: 'LIVE',
    buttonClass:
      'border-positive/40 bg-positive/10 text-positive hover:bg-positive/15',
    dotClass: 'bg-positive',
    pingClass: 'bg-positive',
  },
  PARTIAL: {
    badgeLabel: 'PARSIAL',
    buttonClass:
      'border-warning/40 bg-warning/10 text-warning hover:bg-warning/15',
    dotClass: 'bg-warning',
    pingClass: 'bg-warning',
  },
  OFFLINE: {
    badgeLabel: 'OFFLINE',
    buttonClass:
      'border-negative/40 bg-negative/10 text-negative hover:bg-negative/15',
    dotClass: 'bg-negative',
    pingClass: '',
  },
  CHECKING: {
    badgeLabel: 'CEK',
    buttonClass:
      'border-subtle bg-elevated text-ink-secondary hover:text-ink-primary',
    dotClass: 'bg-ink-muted',
    pingClass: '',
  },
};

export function LiveStatusIcon() {
  const {
    supabaseConfigured,
    isPinAuthenticated,
    authLoading,
    pinUser,
  } = useAppSession();

  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [storageReady, setStorageReady] = useState<boolean>(() =>
    detectBrowserStorageReady()
  );
  const [apiProbe, setApiProbe] = useState<ApiHealthProbeResult>({
    ok: false,
    aiConfigured: false,
    latencyMs: null,
    serverTimestamp: null,
  });
  const [isChecking, setIsChecking] = useState<boolean>(true);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [popoverOpen, setPopoverOpen] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const runHealthCheck = useCallback(async () => {
    setIsChecking(true);
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setBrowserOnline(online);
    setStorageReady(detectBrowserStorageReady());

    const probe = online
      ? await probeApiHealth()
      : {
          ok: false,
          aiConfigured: false,
          latencyMs: null,
          serverTimestamp: null,
          errorMessage: 'Offline',
        };

    setApiProbe(probe);
    setLastCheckedAt(new Date().toISOString());
    setIsChecking(false);
  }, []);

  useEffect(() => {
    void runHealthCheck();

    const handleOnline = () => {
      setBrowserOnline(true);
      void runHealthCheck();
    };
    const handleOffline = () => {
      setBrowserOnline(false);
      setApiProbe({
        ok: false,
        aiConfigured: false,
        latencyMs: null,
        serverTimestamp: null,
        errorMessage: 'Offline',
      });
      setLastCheckedAt(new Date().toISOString());
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void runHealthCheck();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    const timer = window.setInterval(() => {
      void runHealthCheck();
    }, POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, [runHealthCheck]);

  useEffect(() => {
    if (!popoverOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPopoverOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  const evaluation = evaluateWebLiveStatus({
    browserOnline,
    apiServerOk: apiProbe.ok,
    aiConfigured: apiProbe.aiConfigured,
    storageReady,
    authReady: !authLoading,
    isChecking,
    latencyMs: apiProbe.latencyMs,
    supabaseConfigured,
    isAuthenticated: isPinAuthenticated,
    activeUsername: pinUser?.username ?? null,
    lastCheckedAt,
  });

  const visual = STATUS_STYLE[evaluation.overallStatus];

  const renderBadgeIcon = () => {
    switch (evaluation.overallStatus) {
      case 'LIVE':
        return <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'PARTIAL':
        return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'OFFLINE':
        return <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'CHECKING':
        return <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" aria-hidden="true" />;
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setPopoverOpen((prev) => !prev)}
        aria-expanded={popoverOpen}
        aria-label={`Status web: ${visual.badgeLabel} — ${evaluation.headline}`}
        title={evaluation.headline}
        className={`h-9 px-2.5 rounded-md border inline-flex items-center gap-1.5 text-xs font-mono font-bold tracking-wider transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${visual.buttonClass}`}
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {evaluation.overallStatus === 'LIVE' && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${visual.pingClass}`}
            />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${visual.dotClass}`}
          />
        </span>
        {renderBadgeIcon()}
        <span>{visual.badgeLabel}</span>
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Pemeriksaan Status Aktif Web"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-lg bg-surface border border-subtle shadow-lg p-3.5 z-50 space-y-3"
        >
          <div className="flex items-start justify-between gap-2 border-b border-subtle pb-2.5">
            <div>
              <p className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                <span className={`inline-block w-2 h-2 rounded-full ${visual.dotClass}`} />
                {evaluation.isFullyLive ? 'Web Aktif Seluruhnya (LIVE)' : evaluation.headline}
              </p>
              <p className="text-[11px] text-ink-secondary mt-0.5 tabular-nums">
                {evaluation.activeCount}/{evaluation.totalRequiredCount} subsistem aktif
                {evaluation.latencyMs !== null ? ` · ${evaluation.latencyMs} ms` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runHealthCheck()}
              disabled={isChecking}
              aria-label="Periksa ulang status web"
              className="h-7 px-2 rounded border border-subtle bg-elevated hover:bg-subtle text-[11px] font-medium text-ink-primary inline-flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${isChecking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Cek
            </button>
          </div>

          <ul className="space-y-2">
            {evaluation.checks.map((check) => (
              <li
                key={check.id}
                className="flex items-start justify-between gap-2 text-xs"
              >
                <div className="flex items-start gap-2 min-w-0">
                  {check.active ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-positive shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-3.5 h-3.5 text-negative shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-ink-primary truncate">{check.label}</p>
                    <p className="text-[11px] text-ink-secondary truncate">{check.detail}</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-semibold shrink-0 mt-0.5 ${
                    check.active ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {check.active ? 'AKTIF' : 'OFF'}
                </span>
              </li>
            ))}
          </ul>

          <div className="pt-2 border-t border-subtle flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
            <span>
              Database: {evaluation.supabaseConfigured ? 'Supabase Cloud' : 'Lokal PIN'}
            </span>
            <span>
              {evaluation.lastCheckedAt
                ? new Date(evaluation.lastCheckedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
