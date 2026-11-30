import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateWebLiveStatus,
  probeApiHealth,
} from '../src/services/system/webHealthMonitor.ts';

test('Web Live Status returns LIVE only when all web subsystems are active', () => {
  const result = evaluateWebLiveStatus({
    browserOnline: true,
    apiServerOk: true,
    aiConfigured: true,
    storageReady: true,
    authReady: true,
    isChecking: false,
    latencyMs: 14,
    supabaseConfigured: false,
    isAuthenticated: true,
    activeUsername: 'admin',
    lastCheckedAt: '2026-11-30T06:40:00.000Z',
  });

  assert.equal(result.overallStatus, 'LIVE');
  assert.equal(result.isFullyLive, true);
  assert.equal(result.activeCount, 5);
  assert.equal(result.totalRequiredCount, 5);
  assert.match(result.headline, /aktif seluruhnya/i);
});

test('Web Live Status returns PARTIAL when any subsystem such as AI or backend is inactive', () => {
  const result = evaluateWebLiveStatus({
    browserOnline: true,
    apiServerOk: true,
    aiConfigured: false,
    storageReady: true,
    authReady: true,
    isChecking: false,
    latencyMs: 18,
    supabaseConfigured: true,
    isAuthenticated: true,
    activeUsername: 'admin',
    lastCheckedAt: '2026-11-30T06:40:00.000Z',
  });

  assert.equal(result.overallStatus, 'PARTIAL');
  assert.equal(result.isFullyLive, false);
  assert.equal(result.activeCount, 4);
  assert.equal(result.checks.find((c) => c.id === 'ai')?.active, false);
});

test('Web Live Status returns OFFLINE when browser loses connectivity', () => {
  const result = evaluateWebLiveStatus({
    browserOnline: false,
    apiServerOk: false,
    aiConfigured: false,
    storageReady: true,
    authReady: true,
    isChecking: false,
    latencyMs: null,
    supabaseConfigured: false,
    isAuthenticated: false,
    lastCheckedAt: '2026-11-30T06:40:00.000Z',
  });

  assert.equal(result.overallStatus, 'OFFLINE');
  assert.equal(result.isFullyLive, false);
});

test('probeApiHealth parses healthy /api/health responses and handles network errors safely', async () => {
  const okProbe = await probeApiHealth(async () =>
    new Response(
      JSON.stringify({
        ok: true,
        status: 'ACTIVE',
        aiConfigured: true,
        timestamp: '2026-11-30T06:45:00.000Z',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );

  assert.equal(okProbe.ok, true);
  assert.equal(okProbe.aiConfigured, true);
  assert.equal(okProbe.serverTimestamp, '2026-11-30T06:45:00.000Z');
  assert.ok(typeof okProbe.latencyMs === 'number');

  const failingProbe = await probeApiHealth(async () => {
    throw new Error('ECONNREFUSED');
  });

  assert.equal(failingProbe.ok, false);
  assert.equal(failingProbe.aiConfigured, false);
  assert.match(failingProbe.errorMessage ?? '', /ECONNREFUSED/);
});
