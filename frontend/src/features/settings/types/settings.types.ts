import type { Permission, Role } from '@nsbm/shared';

export type SettingsSectionId =
  | 'general'
  | 'university-profile'
  | 'academic'
  | 'examination'
  | 'grading'
  | 'results'
  | 'users'
  | 'roles-permissions'
  | 'security'
  | 'notifications'
  | 'email'
  | 'payment'
  | 'documents'
  | 'storage'
  | 'integrations'
  | 'workflows'
  | 'audit-compliance'
  | 'backup-recovery'
  | 'dashboard-customization'
  | 'appearance'
  | 'system-info';

export type SettingsGroupId =
  | 'core-academic'
  | 'access-security'
  | 'communications'
  | 'integrations'
  | 'system-administration';

export interface SettingsSectionMeta {
  id: SettingsSectionId;
  groupId: SettingsGroupId;
  label: string;
  description: string;
  keywords: string[];
  highImpact?: boolean;
  /** Category key used for GET/PUT /api/v1/settings/category/:category */
  categoryKey?: string;
}

export interface SettingsGroupMeta {
  id: SettingsGroupId;
  label: string;
  description: string;
}

export type SettingValue = string | number | boolean | string[] | Record<string, unknown>;
export type CategorySettingsMap = Record<string, Record<string, unknown>>;

export interface SettingHistoryEntry {
  id: string;
  key: string;
  previousValue: unknown;
  newValue: unknown;
  changedBy?: string;
  changedByName?: string;
  changedAt: string;
  reason?: string;
}

export interface GradeBand {
  grade: string;
  minMark: number;
  maxMark: number;
  gradePoint: number;
}

export interface GradeScaleVersion {
  id: string;
  name: string;
  version?: number;
  isActive?: boolean;
  bands: GradeBand[];
  createdAt?: string;
  createdBy?: string;
}

export interface BandValidationIssue {
  index: number;
  message: string;
}

export interface SettingsUser {
  id: string;
  email: string;
  fullName: string;
  status: 'active' | 'locked' | 'disabled' | 'suspended';
  mfaEnabled?: boolean;
  roles: Array<{ role: Role; scopeType?: string; scopeName?: string | null }> | Role[];
  lastLoginAt?: string;
  createdAt?: string;
}

export interface RoleDefinition {
  role: Role;
  label: string;
  description: string;
  mfaRequired: boolean;
  permissions: Permission[];
  userCount?: number;
}

export interface ActiveSession {
  id: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  ipAddress: string;
  userAgent: string;
  location?: string;
  createdAt: string;
  lastActiveAt: string;
  isCurrent?: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  email: string;
  status: 'success' | 'failed' | 'mfa_required' | 'locked';
  ipAddress: string;
  userAgent: string;
  reason?: string;
  timestamp: string;
}

export interface NotificationDeliveryLog {
  id: string;
  channel: 'email' | 'sms' | 'in_app';
  recipient: string;
  template: string;
  status: 'delivered' | 'failed' | 'queued' | 'bounced';
  errorMessage?: string;
  sentAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  actorEmail?: string;
  actorName?: string;
  ipAddress?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface WorkflowStage {
  id: string;
  name: string;
  order: number;
  mandatory: boolean;
  assignedRole: Role;
  slaHours: number;
  escalationRole?: Role;
  autoEscalate: boolean;
}

export interface WorkflowPipeline {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  stages: WorkflowStage[];
}

export interface DashboardWidgetConfig {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  defaultSpan: '1' | '2' | '3';
}

export interface SystemInfoResponse {
  status: 'healthy' | 'degraded' | 'down';
  version: string;
  environment: string;
  uptimeSeconds: number;
  nodeVersion?: string;
  database?: { status: string; latencyMs?: number };
  redis?: { status: string; latencyMs?: number };
  storage?: { status: string; usedPercent?: number };
  timestamp: string;
}

export interface SettingsExportSnapshot {
  exportedAt: string;
  exportedBy?: string;
  version?: string;
  categories: CategorySettingsMap;
}
