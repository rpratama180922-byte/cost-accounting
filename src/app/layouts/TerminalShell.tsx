import { useState, type ReactNode } from 'react';
import { ChevronRight, Lock, Menu, Moon, Sun, X } from 'lucide-react';
import { NAV_GROUPS, getNavItemById } from '../config/navigation.ts';
import { useTheme } from '../../contexts/ThemeContext.tsx';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { LiveStatusIcon } from '../../components/ui/LiveStatusIcon.tsx';
import type { RouteId } from '../../types/domain.ts';

export interface TerminalShellProps {
  activeRoute: RouteId;
  onNavigate: (routeId: RouteId) => void;
  children: ReactNode;
}

export function TerminalShell({
  activeRoute,
  onNavigate,
  children,
}: TerminalShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { canAccess, pinUser, effectiveRole, lockSession } = useAppSession();
  const currentItem = getNavItemById(activeRoute);

  const handleSelectRoute = (id: RouteId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface border-r border-subtle">
      <div className="h-14 px-5 flex items-center justify-between border-b border-subtle shrink-0">
        <span className="font-display text-sm font-bold tracking-tight text-ink-primary whitespace-nowrap">
          Cost Intelligence OS
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.id}>
            <p className="px-2.5 mb-1.5 text-xs font-medium text-ink-muted">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = item.id === activeRoute;
                const permitted = canAccess(item.requiredPermission);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectRoute(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors duration-100 ${
                        isActive
                          ? 'bg-elevated text-accent border border-subtle'
                          : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated/50 border border-transparent'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {!permitted && (
                        <Lock
                          className="w-3 h-3 text-ink-muted shrink-0"
                          aria-label="Permission restricted for current inspection role"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 sm:px-6 border-b border-subtle bg-surface/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-ink-secondary truncate hidden sm:inline">
                {currentItem.groupLabel}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0 hidden sm:inline" aria-hidden="true" />
              <span className="font-medium text-ink-primary truncate">
                {currentItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LiveStatusIcon />

            <Button
              size="sm"
              variant="ghost"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </span>
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => onNavigate('settings')}
            >
              {pinUser ? `${pinUser.displayName} (${effectiveRole})` : 'User & PIN'}
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={lockSession}
              aria-label="Kunci sesi dan ganti user PIN"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Kunci PIN</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
