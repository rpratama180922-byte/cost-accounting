import { useState, type FormEvent } from 'react';
import { KeyRound, Lock, Trash2, UserPlus } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext.tsx';
import { useAppSession } from '../../contexts/AppSessionContext.tsx';
import { ROLE_DEFINITIONS } from '../../lib/rbac.ts';
import {
  verifySupabaseConnection,
  type SupabaseConnectionDiagnostics,
} from '../../services/supabase/client.ts';
import { SurfacePanel } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { CurrencyInput, SelectInput, TextInput } from '../../components/ui/Input.tsx';
import { Alert, EmptyState, ErrorState, Modal, TableSkeleton } from '../../components/ui/Feedback.tsx';
import type { RoleCode } from '../../types/domain.ts';

const ROLE_OPTIONS = (Object.keys(ROLE_DEFINITIONS) as RoleCode[]).map((code) => ({
  value: code,
  label: `${ROLE_DEFINITIONS[code].label} (${code})`,
}));

export function SettingsAuthView() {
  const { theme, setTheme } = useTheme();
  const {
    supabaseConfigured,
    pinUser,
    pinUsers,
    effectiveRole,
    canAccess,
    authLoading,
    authError,
    registerPinUser,
    changeUserPin,
    updatePinUserRole,
    deletePinUser,
    lockSession,
    clearAuthError,
  } = useAppSession();

  // Change current user's PIN
  const [currentPin, setCurrentPin] = useState('');
  const [nextPin, setNextPin] = useState('');
  const [confirmNextPin, setConfirmNextPin] = useState('');

  // Add new User + PIN
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<RoleCode>('COST_ACCOUNTANT');
  const [newUserPin, setNewUserPin] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Optional Supabase diagnostics
  const [diagnostics, setDiagnostics] = useState<SupabaseConnectionDiagnostics | null>(null);
  const [checkingConn, setCheckingConn] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);

  const canManageUsers = canAccess('iam:manage');

  const handleChangeOwnPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinUser) return;
    setNotice(null);
    setLocalError(null);
    clearAuthError();

    if (!/^\d{4,8}$/.test(nextPin.trim())) {
      setLocalError('PIN baru harus 4 sampai 8 digit angka.');
      return;
    }
    if (nextPin.trim() !== confirmNextPin.trim()) {
      setLocalError('Konfirmasi PIN baru tidak cocok.');
      return;
    }

    try {
      await changeUserPin({
        userId: pinUser.id,
        currentPin,
        newPin: nextPin,
      });
      setCurrentPin('');
      setNextPin('');
      setConfirmNextPin('');
      setNotice('PIN Anda berhasil diperbarui.');
    } catch {
      // Surfacing via authError
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setLocalError(null);
    clearAuthError();

    if (!/^\d{4,8}$/.test(newUserPin.trim())) {
      setLocalError('PIN user baru harus 4 sampai 8 digit angka.');
      return;
    }

    try {
      const created = await registerPinUser({
        username: newUsername,
        displayName: newDisplayName.trim() || undefined,
        pin: newUserPin,
        roleCode: newRole,
        autoLogin: false,
      });
      setNewUsername('');
      setNewDisplayName('');
      setNewUserPin('');
      setNotice(`User "${created.username}" beserta PIN berhasil ditambahkan.`);
    } catch {
      // Surfacing via authError
    }
  };

  const handleRemoveUser = async (userId: string, username: string) => {
    setNotice(null);
    setLocalError(null);
    clearAuthError();
    try {
      await deletePinUser(userId);
      setNotice(`User "${username}" dihapus.`);
    } catch {
      // Surfacing via authError
    }
  };

  const runDiagnostics = async () => {
    setCheckingConn(true);
    try {
      const result = await verifySupabaseConnection();
      setDiagnostics(result);
    } finally {
      setCheckingConn(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
          Manajemen User, PIN &amp; Pengaturan Sistem
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          Kelola akses cepat berbasis User &amp; PIN tanpa login akun email, atur peran RBAC pengguna, dan sesuaikan tampilan terminal.
        </p>
      </div>

      {(localError || authError) && (
        <Alert tone="negative" title="Gagal Memproses Permintaan">
          {localError ?? authError?.userMessage}
        </Alert>
      )}

      {notice && (
        <Alert tone="positive" title="Berhasil">
          {notice}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active PIN User & Change PIN */}
        <SurfacePanel
          title="Sesi User &amp; Ubah PIN"
          subtitle="Setiap sesi dilindungi PIN terenkripsi SHA-256 tanpa perlu pendaftaran email atau verifikasi akun."
          action={
            <Button size="sm" variant="secondary" onClick={lockSession}>
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Kunci / Ganti User
            </Button>
          }
        >
          <div className="space-y-4">
            {pinUser ? (
              <Alert tone={pinUser.isDefaultStarterPin ? 'warning' : 'positive'} title="User Aktif">
                Masuk sebagai <strong className="font-mono">{pinUser.displayName}</strong> (@
                <span className="font-mono">{pinUser.username}</span>) · Role:{' '}
                <strong className="font-mono">{effectiveRole}</strong>
                {pinUser.isDefaultStarterPin && (
                  <span className="block mt-1">
                    Anda masih memakai PIN standar awal (<code>1234</code>). Sebaiknya ubah ke PIN pribadi Anda di bawah ini.
                  </span>
                )}
              </Alert>
            ) : (
              <Alert tone="info" title="Mode Workspace">
                Role aktif: <strong className="font-mono">{effectiveRole}</strong>
              </Alert>
            )}

            {pinUser && (
              <form onSubmit={handleChangeOwnPin} className="space-y-3 border-t border-subtle pt-4">
                <p className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  Ubah PIN Saya
                </p>
                <TextInput
                  id="change-current-pin"
                  label="PIN Lama"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="Masukkan PIN saat ini"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextInput
                    id="change-next-pin"
                    label="PIN Baru (4–8 digit)"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="PIN baru"
                    value={nextPin}
                    onChange={(e) => setNextPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    required
                  />
                  <TextInput
                    id="change-confirm-pin"
                    label="Ulangi PIN Baru"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="Konfirmasi PIN"
                    value={confirmNextPin}
                    onChange={(e) => setConfirmNextPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    required
                  />
                </div>
                <Button type="submit" size="sm" disabled={authLoading}>
                  {authLoading ? 'Menyimpan...' : 'Simpan PIN Baru'}
                </Button>
              </form>
            )}
          </div>
        </SurfacePanel>

        {/* Theme & Optical Mode */}
        <SurfacePanel
          title="Terminal Theme &amp; Optical Mode"
          subtitle="Dark Mode adalah default untuk analisis intensif; Light Mode tersedia penuh sebagai alternatif."
        >
          <div className="flex items-center gap-3">
            <Button
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              Dark Mode (Default)
            </Button>
            <Button
              variant={theme === 'light' ? 'primary' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              Light Mode
            </Button>
          </div>
          <p className="text-xs text-ink-secondary mt-4 leading-relaxed">
            Mode aktif: <span className="font-mono text-ink-primary">{theme}</span>. Token warna menggunakan CSS custom properties dengan Tailwind <code>@custom-variant dark</code>.
          </p>

          <div className="mt-5 pt-4 border-t border-subtle space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-ink-primary">
                  Sinkronisasi Cloud Supabase (Opsional)
                </p>
                <p className="text-[11px] text-ink-muted">
                  Aplikasi berjalan penuh secara lokal via User &amp; PIN. Status Supabase saat ini:{' '}
                  <strong className="font-mono">
                    {supabaseConfigured ? 'Terkonfigurasi' : 'Mode Lokal (Standby)'}
                  </strong>
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={runDiagnostics} disabled={checkingConn}>
                {checkingConn ? 'Checking...' : 'Check Connection'}
              </Button>
            </div>

            {diagnostics && (
              <Alert
                tone={
                  diagnostics.configured && diagnostics.authReachable && diagnostics.databaseReachable
                    ? 'positive'
                    : 'warning'
                }
                title={`Diagnostics (${diagnostics.latencyMs}ms)`}
              >
                <p className="text-xs">
                  Configured: <strong className="font-mono">{String(diagnostics.configured)}</strong> ·
                  Database: <strong className="font-mono">{String(diagnostics.databaseReachable)}</strong>
                </p>
              </Alert>
            )}
          </div>
        </SurfacePanel>
      </div>

      {/* Daftar & Tambah User + PIN */}
      <SurfacePanel
        title="Daftar User &amp; PIN"
        subtitle="Tambahkan pengguna baru cukup dengan Username, Role, dan PIN 4–8 digit tanpa akun email."
      >
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-2">
            {pinUsers.map((u) => {
              const isSelf = pinUser?.id === u.id;
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-subtle bg-canvas px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink-primary truncate">
                      {u.displayName}{' '}
                      {isSelf && (
                        <span className="ml-1 font-mono text-[11px] text-accent">(Anda)</span>
                      )}
                    </p>
                    <p className="text-[11px] font-mono text-ink-muted">
                      @{u.username} · Dibuat {u.createdAt.slice(0, 10)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {canManageUsers ? (
                      <div className="w-56">
                        <SelectInput
                          aria-label={`Ubah role untuk ${u.username}`}
                          value={u.roleCode}
                          onChange={(e) =>
                            void updatePinUserRole(u.id, e.target.value as RoleCode)
                          }
                          options={ROLE_OPTIONS}
                        />
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-ink-secondary">{u.roleCode}</span>
                    )}

                    {canManageUsers && !isSelf && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleRemoveUser(u.id, u.username)}
                        aria-label={`Hapus user ${u.username}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-negative" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-2 rounded-md border border-subtle bg-elevated/30 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              Tambah User &amp; PIN Baru
            </p>
            <TextInput
              id="admin-add-username"
              label="Username"
              placeholder="contoh: sari.costing"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              disabled={!canManageUsers}
              required
            />
            <TextInput
              id="admin-add-displayname"
              label="Nama Tampilan"
              placeholder="contoh: Sari Dewi"
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              disabled={!canManageUsers}
            />
            <SelectInput
              id="admin-add-role"
              label="Peran (Role RBAC)"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as RoleCode)}
              options={ROLE_OPTIONS}
              disabled={!canManageUsers}
            />
            <TextInput
              id="admin-add-pin"
              label="PIN Awal (4–8 digit angka)"
              type="password"
              inputMode="numeric"
              maxLength={8}
              placeholder="contoh: 5678"
              value={newUserPin}
              onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              disabled={!canManageUsers}
              required
            />
            <Button type="submit" size="sm" disabled={!canManageUsers || authLoading}>
              {authLoading ? 'Menyimpan...' : 'Tambah User'}
            </Button>
            {!canManageUsers && (
              <p className="text-[11px] text-ink-muted">
                Penambahan atau perubahan role user memerlukan izin <code>iam:manage</code>.
              </p>
            )}
          </form>
        </div>
      </SurfacePanel>

      <SurfacePanel
        title="Design System Component States"
        subtitle="Standardized feedback states, buttons, currency input, and modal dialog primitives."
        action={
          <Button size="sm" variant="secondary" onClick={() => setModalOpen(true)}>
            Open Dialog Preview
          </Button>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary Action</Button>
            <Button variant="secondary">Secondary Action</Button>
            <Button variant="ghost">Ghost Action</Button>
            <Button variant="danger">Destructive Action</Button>
          </div>

          <div className="max-w-xs">
            <CurrencyInput
              id="showcase-currency"
              label="Sample Currency Input (ISO 4217)"
              currency="IDR"
              defaultValue="1500000"
              helperText="Tabular numerals aligned right"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <EmptyState
              title="Empty State Pattern"
              description="Explicitly guides users on what data belongs in a ledger or table before entries are created."
            />
            <ErrorState
              title="Error State Pattern"
              message="Safe user-facing recovery message without stack traces or secret leakage."
            />
          </div>

          <div>
            <p className="text-xs font-medium text-ink-secondary mb-2">
              Loading Skeleton Pattern
            </p>
            <TableSkeleton rows={2} columns={4} />
          </div>
        </div>
      </SurfacePanel>

      <Modal
        isOpen={modalOpen}
        title="Dialog Primitive Verification"
        onClose={() => setModalOpen(false)}
      >
        <p className="text-xs text-ink-secondary leading-relaxed">
          Modal dialogs enforce accessible focus semantics, clean hairline framing, and explicit close controls without nested card clutter.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => setModalOpen(false)}>
            Close
          </Button>
        </div>
      </Modal>
    </div>
  );
}
