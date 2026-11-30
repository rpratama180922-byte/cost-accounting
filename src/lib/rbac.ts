import type {
  PermissionCode,
  PrdActionCode,
  PrdResourceCode,
  RoleCode,
} from '../types/domain.ts';

export interface RoleDefinition {
  code: RoleCode;
  label: string;
  description: string;
  permissions: readonly PermissionCode[];
}

export const ALL_PERMISSIONS: readonly PermissionCode[] = [
  'org:read',
  'org:manage',
  'iam:manage',
  'master_data:read',
  'master_data:write',
  'financial:read',
  'financial:write',
  'financial:approve',
  'costing:read',
  'costing:calculate',
  'planning:read',
  'planning:write',
  'intelligence:read',
  'ai:query',
  'integrations:manage',
  'audit:read',
] as const;

export const ROLE_DEFINITIONS: Record<RoleCode, RoleDefinition> = {
  SUPER_ADMIN: {
    code: 'SUPER_ADMIN',
    label: 'Platform Super Admin',
    description: 'Platform-wide governance administrator across tenant boundaries.',
    permissions: ALL_PERMISSIONS,
  },
  ORGANIZATION_OWNER: {
    code: 'ORGANIZATION_OWNER',
    label: 'Organization Owner',
    description: 'Ultimate tenant owner with full governance, IAM, and financial approval rights.',
    permissions: ALL_PERMISSIONS,
  },
  ORGANIZATION_ADMIN: {
    code: 'ORGANIZATION_ADMIN',
    label: 'Organization Admin',
    description: 'Manages organization profile, users, roles, master data, and integrations.',
    permissions: [
      'org:read',
      'org:manage',
      'iam:manage',
      'master_data:read',
      'master_data:write',
      'integrations:manage',
      'audit:read',
    ],
  },
  CFO_FINANCE_DIRECTOR: {
    code: 'CFO_FINANCE_DIRECTOR',
    label: 'CFO / Finance Director',
    description: 'Executive financial oversight, cross-entity reporting, and high-threshold approvals.',
    permissions: [
      'org:read',
      'org:manage',
      'master_data:read',
      'financial:read',
      'financial:approve',
      'costing:read',
      'costing:calculate',
      'planning:read',
      'planning:write',
      'intelligence:read',
      'ai:query',
      'audit:read',
    ],
  },
  FINANCE_MANAGER: {
    code: 'FINANCE_MANAGER',
    label: 'Finance Manager',
    description: 'Owns financial reporting, ledger approvals, cost governance, and budgets.',
    permissions: [
      'org:read',
      'master_data:read',
      'master_data:write',
      'financial:read',
      'financial:write',
      'financial:approve',
      'costing:read',
      'costing:calculate',
      'planning:read',
      'planning:write',
      'intelligence:read',
      'ai:query',
      'audit:read',
    ],
  },
  COST_ACCOUNTANT: {
    code: 'COST_ACCOUNTANT',
    label: 'Cost Accountant',
    description: 'Models cost structures, cost centers, allocation engines, and unit economics.',
    permissions: [
      'org:read',
      'master_data:read',
      'master_data:write',
      'financial:read',
      'financial:write',
      'costing:read',
      'costing:calculate',
      'planning:read',
      'intelligence:read',
      'ai:query',
    ],
  },
  FINANCIAL_ANALYST: {
    code: 'FINANCIAL_ANALYST',
    label: 'FP&A / Financial Analyst',
    description: 'Builds forecasts, variance analysis, scenarios, and BI intelligence.',
    permissions: [
      'org:read',
      'master_data:read',
      'financial:read',
      'costing:read',
      'planning:read',
      'planning:write',
      'intelligence:read',
      'ai:query',
    ],
  },
  DEPARTMENT_MANAGER: {
    code: 'DEPARTMENT_MANAGER',
    label: 'Department Manager',
    description: 'Reviews department performance, budgets, and approves department-scoped entries.',
    permissions: [
      'org:read',
      'master_data:read',
      'financial:read',
      'financial:approve',
      'costing:read',
      'planning:read',
    ],
  },
  OPERATIONAL_MANAGER: {
    code: 'OPERATIONAL_MANAGER',
    label: 'Operations Manager',
    description: 'Monitors operational cost drivers, production costs, and unit economics.',
    permissions: ['org:read', 'master_data:read', 'costing:read', 'intelligence:read'],
  },
  DATA_API_MANAGER: {
    code: 'DATA_API_MANAGER',
    label: 'Data / API Manager',
    description: 'Manages API integration credentials, field mappings, and data ingestion pipelines.',
    permissions: [
      'org:read',
      'master_data:read',
      'master_data:write',
      'financial:read',
      'financial:write',
      'integrations:manage',
      'audit:read',
    ],
  },
  AUDITOR: {
    code: 'AUDITOR',
    label: 'Internal Auditor',
    description: 'Independent read-only inspection and export of ledgers, calculations, and audit trails.',
    permissions: [
      'org:read',
      'master_data:read',
      'financial:read',
      'costing:read',
      'planning:read',
      'intelligence:read',
      'audit:read',
    ],
  },
  VIEWER: {
    code: 'VIEWER',
    label: 'Viewer',
    description: 'Read-only executive overview visibility within authorized scope.',
    permissions: ['org:read', 'intelligence:read'],
  },
};

export function hasPermission(
  roleCode: RoleCode | null | undefined,
  required: PermissionCode
): boolean {
  if (!roleCode) return false;
  const def = ROLE_DEFINITIONS[roleCode];
  if (!def) return false;
  return def.permissions.includes(required);
}

export function getPermissionsForRole(roleCode: RoleCode): readonly PermissionCode[] {
  return ROLE_DEFINITIONS[roleCode]?.permissions ?? [];
}

/**
 * Maps PRD Section 4.2 granular (resource, action) checks onto verified RBAC permission capabilities.
 */
export function hasResourceActionPermission(
  roleCode: RoleCode | null | undefined,
  resource: PrdResourceCode,
  action: PrdActionCode
): boolean {
  if (!roleCode) return false;
  if (roleCode === 'AUDITOR' && action !== 'view' && action !== 'export') {
    return false;
  }

  switch (resource) {
    case 'transactions':
      if (action === 'view' || action === 'export') return hasPermission(roleCode, 'financial:read');
      if (action === 'create' || action === 'update' || action === 'delete_draft' || action === 'submit') {
        return hasPermission(roleCode, 'financial:write');
      }
      return hasPermission(roleCode, 'financial:approve');
    case 'budgets':
    case 'forecasts':
      if (action === 'view' || action === 'export') return hasPermission(roleCode, 'planning:read');
      if (action === 'approve' || action === 'reject' || action === 'post') {
        return hasPermission(roleCode, 'financial:approve') && hasPermission(roleCode, 'planning:read');
      }
      return hasPermission(roleCode, 'planning:write');
    case 'cost_pools':
    case 'allocations':
      if (action === 'view' || action === 'export') return hasPermission(roleCode, 'costing:read');
      return hasPermission(roleCode, 'costing:calculate');
    case 'formulas':
      if (action === 'view' || action === 'export') return hasPermission(roleCode, 'costing:read');
      if (action === 'approve' || action === 'post') return hasPermission(roleCode, 'financial:approve');
      return hasPermission(roleCode, 'costing:calculate');
    case 'reports':
      return hasPermission(roleCode, 'financial:read') || hasPermission(roleCode, 'intelligence:read');
    case 'integrations':
      return hasPermission(roleCode, 'integrations:manage');
    case 'users':
      return action === 'view'
        ? hasPermission(roleCode, 'org:read')
        : hasPermission(roleCode, 'iam:manage');
    case 'organization_settings':
      return action === 'view'
        ? hasPermission(roleCode, 'org:read')
        : hasPermission(roleCode, 'org:manage');
    case 'audit_logs':
      return action === 'view' || action === 'export'
        ? hasPermission(roleCode, 'audit:read')
        : false;
    default:
      return false;
  }
}
