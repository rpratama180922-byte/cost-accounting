import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPermissionsForRole,
  hasPermission,
  hasResourceActionPermission,
  ROLE_DEFINITIONS,
} from '../src/lib/rbac.ts';

test('supports all 12 PRD enterprise baseline roles', () => {
  assert.equal(Object.keys(ROLE_DEFINITIONS).length, 12);
  assert.equal(hasPermission('CFO_FINANCE_DIRECTOR', 'financial:approve'), true);
  assert.equal(hasPermission('DATA_API_MANAGER', 'integrations:manage'), true);
  assert.equal(hasPermission('DATA_API_MANAGER', 'financial:approve'), false);
});

test('enforces least privilege for VIEWER and AUDITOR roles', () => {
  assert.equal(hasPermission('VIEWER', 'org:read'), true);
  assert.equal(hasPermission('VIEWER', 'financial:write'), false);
  assert.equal(hasPermission('VIEWER', 'financial:approve'), false);

  assert.equal(hasPermission('AUDITOR', 'audit:read'), true);
  assert.equal(hasPermission('AUDITOR', 'financial:read'), true);
  assert.equal(hasPermission('AUDITOR', 'financial:write'), false);
  assert.equal(hasPermission('AUDITOR', 'iam:manage'), false);

  // PRD Section 4.2 Auditor strict Resource x Action policy: view and export only
  assert.equal(hasResourceActionPermission('AUDITOR', 'transactions', 'view'), true);
  assert.equal(hasResourceActionPermission('AUDITOR', 'transactions', 'export'), true);
  assert.equal(hasResourceActionPermission('AUDITOR', 'transactions', 'create'), false);
  assert.equal(hasResourceActionPermission('AUDITOR', 'transactions', 'approve'), false);
  assert.equal(hasResourceActionPermission('AUDITOR', 'audit_logs', 'view'), true);
  assert.equal(hasResourceActionPermission('AUDITOR', 'audit_logs', 'export'), true);
});

test('grants costing calculation rights to COST_ACCOUNTANT and FINANCE_MANAGER', () => {
  assert.equal(hasPermission('COST_ACCOUNTANT', 'costing:calculate'), true);
  assert.equal(hasPermission('COST_ACCOUNTANT', 'financial:approve'), false);

  assert.equal(hasPermission('FINANCE_MANAGER', 'financial:approve'), true);
  assert.equal(hasPermission('FINANCE_MANAGER', 'iam:manage'), false);

  assert.equal(hasResourceActionPermission('COST_ACCOUNTANT', 'allocations', 'create'), true);
  assert.equal(hasResourceActionPermission('COST_ACCOUNTANT', 'transactions', 'approve'), false);
});

test('denies all permissions when role is null or undefined', () => {
  assert.equal(hasPermission(null, 'org:read'), false);
  assert.equal(hasPermission(undefined, 'org:read'), false);
  assert.equal(hasResourceActionPermission(null, 'transactions', 'view'), false);
  assert.ok(getPermissionsForRole('ORGANIZATION_OWNER').includes('iam:manage'));
});
