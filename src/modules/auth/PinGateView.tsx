import { useEffect, useState, type FormEvent } from 'react';
import { Delete, KeyRound, Lock, Moon, Sun, UserCheck, UserPlus } from 'lucide-react';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { useTheme } from '../../contexts/ThemeContext.tsx';
import { ROLE_DEFINITIONS } from '../../lib/rbac.ts';
import { Button } from '../../components/ui/Button.tsx';
import { LiveStatusIcon } from '../../components/ui/LiveStatusIcon.tsx';
import { SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert } from '../../components/ui/Feedback.tsx';
import type { RoleCode } from '../../types/domain.ts';

type GateTab = 'login' | 'create';

const ROLE_OPTIONS = (Object.keys(ROLE_DEFINITIONS) as RoleCode[]).map((code) => ({
  value: code,
  label: `${ROLE_DEFINITIONS[code].label} (${code})`,
}));

export function PinGateView() {
  const { theme, toggleTheme } = useTheme();
  const {
    pinUsers,
    authLoading,
    authError,
    loginWithPin,
    registerPinUser,
    clearAuthError,
  } = useAppSession();

  const [tab, setTab] = useState<GateTab>('login');
  const [username, setUsername] = useState<string>('');
  const [pin, setPin] = useState<string>('');

  // Create new User + PIN state
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<RoleCode>('FINANCE_MANAGER');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!username && pinUsers.length > 0) {
      setUsername(pinUsers[0].username);
    }
  }, [pinUsers, username]);

  const starterAdmin = pinUsers.find((u) => u.username === 'admin' && u.isDefaultStarterPin);

  const handleDigitPress = (digit: string) => {
    clearAuthError();
    setLocalError(null);
    if (pin.length < 8) {
      setPin((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    clearAuthError();
    setLocalError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClearPin = () => {
    clearAuthError();
    setLocalError(null);
    setPin('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!username.trim()) {
      setLocalError('Masukkan atau pilih username terlebih dahulu.');
      return;
    }
    if (!/^\d{4,8}$/.test(pin.trim())) {
      setLocalError('PIN harus terdiri dari 4 sampai 8 digit angka.');
      return;
    }

    try {
      await loginWithPin(username, pin);
      setPin('');
    } catch {
      setPin('');
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!/^\d{4,8}$/.test(newPin.trim())) {
      setLocalError('PIN harus terdiri dari 4 sampai 8 digit angka.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setLocalError('Konfirmasi PIN tidak sama.');
      return;
    }

    try {
      await registerPinUser({
        username: newUsername,
        displayName: newDisplayName.trim() || undefined,
        pin: newPin,
        roleCode: newRole,
        autoLogin: true,
      });
    } catch {
      // Surfacing via authError
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-md bg-elevated border border-subtle flex items-center justify-center text-accent">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-ink-primary">
              Cost Intelligence OS
            </p>
            <p className="text-xs text-ink-secondary">
              Akses Cepat User &amp; PIN (Tanpa Login Akun Email)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LiveStatusIcon />
          <Button
            size="sm"
            variant="ghost"
            onClick={toggleTheme}
            aria-label={`Ubah ke mode ${theme === 'dark' ? 'terang' : 'gelap'}`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </Button>
        </div>
      </header>

      <main className="max-w-lg w-full mx-auto my-8">
        <div className="rounded-lg bg-surface border border-subtle p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2 border-b border-subtle pb-3">
            <Button
              type="button"
              size="sm"
              variant={tab === 'login' ? 'primary' : 'ghost'}
              onClick={() => {
                setTab('login');
                setLocalError(null);
                clearAuthError();
              }}
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              Masuk dengan User &amp; PIN
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'create' ? 'primary' : 'ghost'}
              onClick={() => {
                setTab('create');
                setLocalError(null);
                clearAuthError();
              }}
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Buat User &amp; PIN
            </Button>
          </div>

          {(localError || authError) && (
            <Alert tone="negative" title="Autentikasi PIN">
              {localError ?? authError?.userMessage}
            </Alert>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {pinUsers.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-ink-secondary mb-2">
                    Pilih User Terdaftar
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pinUsers.map((u) => {
                      const selected = u.username === username.trim().toLowerCase();
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            clearAuthError();
                            setLocalError(null);
                            setUsername(u.username);
                          }}
                          className={`text-left px-3 py-2 rounded-md border transition-colors ${
                            selected
                              ? 'bg-elevated border-accent text-ink-primary'
                              : 'bg-canvas border-subtle text-ink-secondary hover:text-ink-primary hover:bg-elevated/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold truncate">{u.displayName}</span>
                            {selected && (
                              <UserCheck className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-ink-muted truncate mt-0.5">
                            @{u.username} · {u.roleCode}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <TextInput
                id="pin-login-username"
                label="User / Username"
                placeholder="contoh: admin"
                value={username}
                onChange={(e) => {
                  clearAuthError();
                  setLocalError(null);
                  setUsername(e.target.value);
                }}
                autoComplete="username"
                required
              />

              <TextInput
                id="pin-login-code"
                label="PIN (4–8 digit angka)"
                type="password"
                inputMode="numeric"
                maxLength={8}
                placeholder="Masukkan PIN"
                value={pin}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 8);
                  clearAuthError();
                  setLocalError(null);
                  setPin(digitsOnly);
                }}
                autoComplete="off"
                required
              />

              {/* Numeric Keypad for quick touch/mouse entry */}
              <div className="grid grid-cols-3 gap-2 pt-1" aria-label="Keypad PIN">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleDigitPress(digit)}
                    className="h-10 rounded-md border border-subtle bg-canvas hover:bg-elevated text-sm font-mono font-semibold text-ink-primary transition-colors"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClearPin}
                  className="h-10 rounded-md border border-subtle bg-canvas hover:bg-elevated text-xs font-medium text-ink-secondary transition-colors"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={() => handleDigitPress('0')}
                  className="h-10 rounded-md border border-subtle bg-canvas hover:bg-elevated text-sm font-mono font-semibold text-ink-primary transition-colors"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Hapus satu digit"
                  className="h-10 rounded-md border border-subtle bg-canvas hover:bg-elevated flex items-center justify-center text-ink-secondary transition-colors"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>

              {starterAdmin && (
                <Alert tone="info" title="Akses Awal Siap Pakai">
                  User awal: <strong className="font-mono">admin</strong> · PIN standar:{' '}
                  <strong className="font-mono">1234</strong>. Anda dapat langsung mengganti PIN atau membuat user baru setelah masuk.
                </Alert>
              )}

              <Button type="submit" className="w-full" disabled={authLoading}>
                {authLoading ? 'Memverifikasi...' : 'Masuk ke Workspace'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleCreateUser} className="space-y-4">
              <TextInput
                id="create-pin-username"
                label="Username (Tanpa Email)"
                placeholder="contoh: budi.finance"
                value={newUsername}
                onChange={(e) => {
                  setLocalError(null);
                  clearAuthError();
                  setNewUsername(e.target.value);
                }}
                required
              />
              <TextInput
                id="create-pin-displayname"
                label="Nama Tampilan"
                placeholder="contoh: Budi Santoso"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
              />
              <SelectInput
                id="create-pin-role"
                label="Peran / Hak Akses (RBAC)"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as RoleCode)}
                options={ROLE_OPTIONS}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput
                  id="create-pin-code"
                  label="PIN Baru (4–8 digit)"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="contoh: 123456"
                  value={newPin}
                  onChange={(e) => {
                    setLocalError(null);
                    setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                  }}
                  required
                />
                <TextInput
                  id="create-pin-confirm"
                  label="Konfirmasi PIN"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="Ulangi PIN"
                  value={confirmPin}
                  onChange={(e) => {
                    setLocalError(null);
                    setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                  }}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={authLoading}>
                {authLoading ? 'Menyimpan...' : 'Simpan User & Masuk'}
              </Button>
            </form>
          )}
        </div>
      </main>

      <footer className="max-w-4xl w-full mx-auto text-center text-xs text-ink-muted py-2">
        PIN disimpan terenkripsi (SHA-256 + salt) pada perangkat Anda. Tanpa pendaftaran email atau verifikasi akun.
      </footer>
    </div>
  );
}
