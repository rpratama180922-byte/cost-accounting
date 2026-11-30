import type { RoleCode } from '../../types/domain.ts';

export interface PinUserRecord {
  id: string;
  username: string;
  displayName: string;
  roleCode: RoleCode;
  pinSalt: string;
  pinHash: string;
  isActive: boolean;
  isDefaultStarterPin: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PublicPinUser {
  id: string;
  username: string;
  displayName: string;
  roleCode: RoleCode;
  isActive: boolean;
  isDefaultStarterPin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

const STORAGE_USERS_KEY = 'cost_os_pin_users_v1';
const STORAGE_ACTIVE_SESSION_KEY = 'cost_os_pin_active_session_v1';
const DEFAULT_ADMIN_USER_ID = '11111111-1111-4111-8111-111111111111';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

let memoryUsersStore: PinUserRecord[] | null = null;
let memoryActiveUserId: string | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function hasSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

/**
 * Pure-JS SHA-256 fallback used only when WebCrypto SubtleCrypto is unavailable
 * (e.g. non-secure contexts or minimal Node runtimes).
 */
function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((w) => w.toString(16).padStart(8, '0'))
    .join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const payload = `${salt}:${pin}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(payload);
}

function generateSalt(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 14)}`;
}

function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/[x]/g, () =>
    Math.floor(Math.random() * 16).toString(16)
  );
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/\s+/g, '.');
}

export function validateUsername(username: string): string {
  const normalized = normalizeUsername(username);
  if (normalized.length < 2 || normalized.length > 32) {
    throw new Error('Username harus terdiri dari 2 sampai 32 karakter.');
  }
  if (!/^[a-z0-9._-]+$/.test(normalized)) {
    throw new Error('Username hanya boleh menggunakan huruf, angka, titik (.), garis bawah (_), atau strip (-).');
  }
  return normalized;
}

export function validatePinFormat(pin: string): string {
  const clean = pin.trim();
  if (!/^\d{4,8}$/.test(clean)) {
    throw new Error('PIN harus berupa 4 sampai 8 digit angka.');
  }
  return clean;
}

function toPublicUser(record: PinUserRecord): PublicPinUser {
  return {
    id: record.id,
    username: record.username,
    displayName: record.displayName,
    roleCode: record.roleCode,
    isActive: record.isActive,
    isDefaultStarterPin: record.isDefaultStarterPin,
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
  };
}

function readRawUsers(): PinUserRecord[] | null {
  if (hasLocalStorage()) {
    const raw = window.localStorage.getItem(STORAGE_USERS_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as PinUserRecord[];
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return memoryUsersStore ? [...memoryUsersStore] : null;
}

function writeRawUsers(users: PinUserRecord[]): void {
  if (hasLocalStorage()) {
    window.localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
  } else {
    memoryUsersStore = [...users];
  }
}

export const pinAuthService = {
  async ensureInitialized(): Promise<PinUserRecord[]> {
    const existing = readRawUsers();
    if (existing && existing.length > 0) {
      return existing;
    }

    const salt = generateSalt();
    const defaultPinHash = await hashPin('1234', salt);
    const starterAdmin: PinUserRecord = {
      id: DEFAULT_ADMIN_USER_ID,
      username: 'admin',
      displayName: 'Admin Utama',
      roleCode: 'ORGANIZATION_OWNER',
      pinSalt: salt,
      pinHash: defaultPinHash,
      isActive: true,
      isDefaultStarterPin: true,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };

    const initial = [starterAdmin];
    writeRawUsers(initial);
    return initial;
  },

  async listUsers(): Promise<PublicPinUser[]> {
    const records = await this.ensureInitialized();
    return records.filter((u) => u.isActive).map(toPublicUser);
  },

  async getActiveSessionUser(): Promise<PublicPinUser | null> {
    const records = await this.ensureInitialized();
    const activeId = hasSessionStorage()
      ? window.sessionStorage.getItem(STORAGE_ACTIVE_SESSION_KEY)
      : memoryActiveUserId;

    if (!activeId) return null;
    const found = records.find((u) => u.id === activeId && u.isActive);
    return found ? toPublicUser(found) : null;
  },

  setActiveSessionUserId(userId: string | null): void {
    if (hasSessionStorage()) {
      if (userId) {
        window.sessionStorage.setItem(STORAGE_ACTIVE_SESSION_KEY, userId);
      } else {
        window.sessionStorage.removeItem(STORAGE_ACTIVE_SESSION_KEY);
      }
    } else {
      memoryActiveUserId = userId;
    }
  },

  async authenticate(usernameInput: string, pinInput: string): Promise<PublicPinUser> {
    const records = await this.ensureInitialized();
    const username = normalizeUsername(usernameInput);
    const cleanPin = validatePinFormat(pinInput);

    const idx = records.findIndex((u) => u.username === username && u.isActive);
    if (idx < 0) {
      throw new Error(`User "${usernameInput.trim()}" tidak ditemukan.`);
    }

    const record = records[idx];
    if (record.lockedUntil && new Date(record.lockedUntil).getTime() > Date.now()) {
      const remainingSec = Math.max(
        1,
        Math.ceil((new Date(record.lockedUntil).getTime() - Date.now()) / 1000)
      );
      throw new Error(`Terlalu banyak percobaan PIN salah. Tunggu ${remainingSec} detik lalu coba lagi.`);
    }

    const candidateHash = await hashPin(cleanPin, record.pinSalt);
    if (candidateHash !== record.pinHash) {
      const nextAttempts = record.failedAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      records[idx] = {
        ...record,
        failedAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString() : null,
      };
      writeRawUsers(records);

      if (shouldLock) {
        throw new Error('Terlalu banyak percobaan PIN salah. Akses dikunci sementara selama 30 detik.');
      }
      const sisa = MAX_FAILED_ATTEMPTS - nextAttempts;
      throw new Error(`PIN tidak sesuai. Sisa percobaan: ${sisa}.`);
    }

    const updated: PinUserRecord = {
      ...record,
      failedAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date().toISOString(),
    };
    records[idx] = updated;
    writeRawUsers(records);
    this.setActiveSessionUserId(updated.id);

    return toPublicUser(updated);
  },

  async createUser(params: {
    username: string;
    displayName?: string;
    pin: string;
    roleCode?: RoleCode;
    autoLogin?: boolean;
  }): Promise<PublicPinUser> {
    const records = await this.ensureInitialized();
    const username = validateUsername(params.username);
    const pin = validatePinFormat(params.pin);

    if (records.some((u) => u.username === username)) {
      throw new Error(`Username "${username}" sudah terdaftar. Gunakan username lain.`);
    }

    const salt = generateSalt();
    const pinHash = await hashPin(pin, salt);
    const newRecord: PinUserRecord = {
      id: generateUuid(),
      username,
      displayName: params.displayName?.trim() || username,
      roleCode: params.roleCode ?? 'FINANCE_MANAGER',
      pinSalt: salt,
      pinHash,
      isActive: true,
      isDefaultStarterPin: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: new Date().toISOString(),
      lastLoginAt: params.autoLogin ? new Date().toISOString() : null,
    };

    writeRawUsers([...records, newRecord]);
    if (params.autoLogin) {
      this.setActiveSessionUserId(newRecord.id);
    }
    return toPublicUser(newRecord);
  },

  async changePin(params: {
    userId: string;
    currentPin?: string;
    newPin: string;
    skipCurrentPinCheck?: boolean;
  }): Promise<PublicPinUser> {
    const records = await this.ensureInitialized();
    const idx = records.findIndex((u) => u.id === params.userId && u.isActive);
    if (idx < 0) {
      throw new Error('User tidak ditemukan.');
    }

    const record = records[idx];
    if (!params.skipCurrentPinCheck) {
      const currentClean = validatePinFormat(params.currentPin ?? '');
      const currentHash = await hashPin(currentClean, record.pinSalt);
      if (currentHash !== record.pinHash) {
        throw new Error('PIN lama tidak sesuai.');
      }
    }

    const nextClean = validatePinFormat(params.newPin);
    const nextSalt = generateSalt();
    const nextHash = await hashPin(nextClean, nextSalt);

    const updated: PinUserRecord = {
      ...record,
      pinSalt: nextSalt,
      pinHash: nextHash,
      isDefaultStarterPin: false,
      failedAttempts: 0,
      lockedUntil: null,
    };
    records[idx] = updated;
    writeRawUsers(records);
    return toPublicUser(updated);
  },

  async updateUserRole(userId: string, roleCode: RoleCode): Promise<PublicPinUser> {
    const records = await this.ensureInitialized();
    const idx = records.findIndex((u) => u.id === userId && u.isActive);
    if (idx < 0) {
      throw new Error('User tidak ditemukan.');
    }

    const target = records[idx];
    const ownerRoles: RoleCode[] = ['ORGANIZATION_OWNER', 'SUPER_ADMIN'];
    if (ownerRoles.includes(target.roleCode) && !ownerRoles.includes(roleCode)) {
      const remainingOwners = records.filter(
        (u) => u.isActive && u.id !== userId && ownerRoles.includes(u.roleCode)
      );
      if (remainingOwners.length === 0) {
        throw new Error('Minimal harus ada satu user dengan role ORGANIZATION_OWNER atau SUPER_ADMIN.');
      }
    }

    const updated: PinUserRecord = { ...target, roleCode };
    records[idx] = updated;
    writeRawUsers(records);
    return toPublicUser(updated);
  },

  async removeUser(userId: string): Promise<void> {
    const records = await this.ensureInitialized();
    const activeUsers = records.filter((u) => u.isActive);
    if (activeUsers.length <= 1) {
      throw new Error('Tidak dapat menghapus user terakhir.');
    }

    const target = records.find((u) => u.id === userId && u.isActive);
    if (!target) return;

    const ownerRoles: RoleCode[] = ['ORGANIZATION_OWNER', 'SUPER_ADMIN'];
    if (ownerRoles.includes(target.roleCode)) {
      const otherOwners = activeUsers.filter((u) => u.id !== userId && ownerRoles.includes(u.roleCode));
      if (otherOwners.length === 0) {
        throw new Error('Minimal harus tersisa satu pemilik (Owner/Super Admin).');
      }
    }

    const next = records.filter((u) => u.id !== userId);
    writeRawUsers(next);

    const currentActiveId = hasSessionStorage()
      ? window.sessionStorage.getItem(STORAGE_ACTIVE_SESSION_KEY)
      : memoryActiveUserId;
    if (currentActiveId === userId) {
      this.setActiveSessionUserId(null);
    }
  },

  resetStoreForTests(): void {
    memoryUsersStore = null;
    memoryActiveUserId = null;
    if (hasLocalStorage()) {
      window.localStorage.removeItem(STORAGE_USERS_KEY);
    }
    if (hasSessionStorage()) {
      window.sessionStorage.removeItem(STORAGE_ACTIVE_SESSION_KEY);
    }
  },
};
