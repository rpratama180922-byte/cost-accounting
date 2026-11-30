export type CurrencyCode = 'IDR' | 'USD' | 'EUR' | 'SGD' | 'JPY' | 'GBP' | 'AUD' | (string & {});

export type FxRateType = 'SPOT' | 'AVERAGE' | 'CLOSING' | 'BUDGET';

export type OrganizationScaleTier = 'SME' | 'ENTERPRISE';

export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'ORGANIZATION_OWNER'
  | 'ORGANIZATION_ADMIN'
  | 'CFO_FINANCE_DIRECTOR'
  | 'FINANCE_MANAGER'
  | 'COST_ACCOUNTANT'
  | 'FINANCIAL_ANALYST'
  | 'DEPARTMENT_MANAGER'
  | 'OPERATIONAL_MANAGER'
  | 'DATA_API_MANAGER'
  | 'AUDITOR'
  | 'VIEWER';

export type PermissionCode =
  | 'org:read'
  | 'org:manage'
  | 'iam:manage'
  | 'master_data:read'
  | 'master_data:write'
  | 'financial:read'
  | 'financial:write'
  | 'financial:approve'
  | 'costing:read'
  | 'costing:calculate'
  | 'planning:read'
  | 'planning:write'
  | 'intelligence:read'
  | 'ai:query'
  | 'integrations:manage'
  | 'audit:read';

export type PrdActionCode =
  | 'view'
  | 'create'
  | 'update'
  | 'delete_draft'
  | 'submit'
  | 'approve'
  | 'reject'
  | 'post'
  | 'void'
  | 'export'
  | 'manage'
  | 'admin';

export type PrdResourceCode =
  | 'transactions'
  | 'budgets'
  | 'forecasts'
  | 'cost_pools'
  | 'allocations'
  | 'formulas'
  | 'reports'
  | 'integrations'
  | 'users'
  | 'organization_settings'
  | 'audit_logs';

export interface MonetaryAmount {
  /** Exact decimal string representation — never IEEE-754 float */
  amount: string;
  currency: CurrencyCode;
}

export interface FxRateRecord {
  id: string;
  organizationId: string | null;
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  /** Exact decimal string for FX multiplier */
  fxRate: string;
  rateDate: string;
  rateSource: string;
  rateType: FxRateType;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  baseCurrency: CurrencyCode;
  industry: string;
  scaleTier: OrganizationScaleTier;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  defaultOrganizationId: string | null;
  locale: string;
  themePreference: 'dark' | 'light';
  isActive: boolean;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  roleCode: RoleCode;
  status: MembershipStatus;
  joinedAt: string | null;
}

export type AppErrorCategory =
  | 'NETWORK'
  | 'AUTHENTICATION'
  | 'AUTHORIZATION'
  | 'VALIDATION'
  | 'DATABASE'
  | 'API'
  | 'SYNC'
  | 'UNEXPECTED';

export interface AppErrorPayload {
  category: AppErrorCategory;
  code: string;
  userMessage: string;
  technicalDetail: string;
  recoveryGuidance?: string;
  requestId?: string;
}

export type ResultStatus = 'SUCCESS' | 'DENIED' | 'FAILED';

export interface LogContext {
  userId?: string | null;
  organizationId?: string | null;
  module: string;
  action: string;
  timestamp: string;
  requestId: string;
  errorCode?: string;
  resultStatus: ResultStatus;
  metadata?: Record<string, unknown>;
}

export type ModuleReadinessStatus = 'FOUNDATION_ACTIVE' | 'PHASE_2_PLANNED' | 'PHASE_3_PLANNED';

export type NavGroupId =
  | 'overview'
  | 'financial'
  | 'costing'
  | 'planning'
  | 'intelligence'
  | 'ai'
  | 'administration';

export type RouteId =
  | 'executive-overview'
  | 'revenue'
  | 'expenses'
  | 'transactions'
  | 'financial-reports'
  | 'cost-structure'
  | 'cost-centers'
  | 'cost-allocation'
  | 'unit-economics'
  | 'budget'
  | 'forecast'
  | 'variance-analysis'
  | 'scenarios'
  | 'analytics'
  | 'industry-benchmark'
  | 'economic-intelligence'
  | 'ai-analyst'
  | 'cost-detective'
  | 'strategic-insights'
  | 'organization'
  | 'users-roles'
  | 'integrations'
  | 'settings'
  | 'audit-logs';
