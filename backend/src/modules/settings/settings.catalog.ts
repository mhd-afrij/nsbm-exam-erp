import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
  MASKED_SECRET,
  maskSecretValue,
} from './settings.crypto';

export const SETTING_CATEGORIES = [
  'general',
  'universityProfile',
  'academic',
  'examination',
  'grading',
  'results',
  'users',
  'rolesPermissions',
  'security',
  'notifications',
  'email',
  'payment',
  'documents',
  'storage',
  'integrations',
  'workflows',
  'audit',
  'backup',
  'dashboard',
  'appearance',
  'systemInfo',
] as const;

export type SettingCategory = (typeof SETTING_CATEGORIES)[number];

export const MANDATORY_WORKFLOW_STAGES = [
  'paperReview',
  'gradeVerification',
  'gradeApproval',
  'appealReview',
  'resultPublication',
  'transcriptApproval',
] as const;

export type MandatoryWorkflowStage = (typeof MANDATORY_WORKFLOW_STAGES)[number];

const workflowStageSchema = z.object({
  enabled: z.boolean(),
  mandatory: z.boolean(),
  bypass: z.boolean().optional().default(false),
  minApprovers: z.coerce.number().int().min(1).max(10),
  autoEscalateHours: z.coerce.number().int().min(1).max(720),
});

export interface CategoryDefinition<T extends z.ZodTypeAny = z.ZodTypeAny> {
  key: SettingCategory;
  label: string;
  description: string;
  schema: T;
  defaults: z.infer<T>;
  secretFields: readonly string[];
}

export const SETTINGS_CATALOG: Record<SettingCategory, CategoryDefinition> = {
  general: {
    key: 'general',
    label: 'General',
    description: 'Core system identity, localization, and operational mode.',
    secretFields: [],
    schema: z.object({
      systemName: z.string().trim().min(2).max(120),
      timezone: z.string().trim().min(1).max(64),
      defaultLanguage: z.string().trim().min(2).max(16),
      dateFormat: z.string().trim().min(2).max(32),
      timeFormat: z.enum(['12h', '24h']),
      maintenanceMode: z.boolean(),
      supportEmail: z.string().email(),
    }),
    defaults: {
      systemName: 'NSBM Examination ERP',
      timezone: 'Asia/Colombo',
      defaultLanguage: 'en',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: '24h',
      maintenanceMode: false,
      supportEmail: 'examsupport@nsbm.ac.lk',
    },
  },

  universityProfile: {
    key: 'universityProfile',
    label: 'University Profile',
    description: 'Official institution details used on transcripts and headers.',
    secretFields: [],
    schema: z.object({
      universityName: z.string().trim().min(2).max(200),
      shortName: z.string().trim().min(1).max(30),
      registrationNumber: z.string().trim().max(80),
      address: z.string().trim().max(300),
      phone: z.string().trim().max(40),
      email: z.string().email(),
      website: z.string().trim().max(200),
      logoUrl: z.string().trim().max(500),
      viceChancellorName: z.string().trim().max(120),
      registrarName: z.string().trim().max(120),
    }),
    defaults: {
      universityName: 'NSBM Green University',
      shortName: 'NSBM',
      registrationNumber: 'UGC-SL-NSBM-001',
      address: 'Mahenwaththa, Pitipana, Homagama, Sri Lanka',
      phone: '+94 11 544 5000',
      email: 'info@nsbm.ac.lk',
      website: 'https://www.nsbm.ac.lk',
      logoUrl: '/assets/nsbm-logo.png',
      viceChancellorName: 'Prof. E. A. Weerasinghe',
      registrarName: 'Registrar Office',
    },
  },

  academic: {
    key: 'academic',
    label: 'Academic',
    description: 'Academic year, credit limits, and attendance eligibility rules.',
    secretFields: [],
    schema: z.object({
      currentAcademicYear: z.string().trim().min(4).max(32),
      gradingSystem: z.enum(['GPA_4_0', 'GPA_4_2', 'PERCENTAGE']),
      minCreditsPerSemester: z.coerce.number().int().min(1).max(40),
      maxCreditsPerSemester: z.coerce.number().int().min(1).max(60),
      attendanceThresholdPercent: z.coerce.number().min(0).max(100),
      allowCreditTransfer: z.boolean(),
      repeatExamMaxAttempts: z.coerce.number().int().min(1).max(10),
    }),
    defaults: {
      currentAcademicYear: '2026/2027',
      gradingSystem: 'GPA_4_0',
      minCreditsPerSemester: 12,
      maxCreditsPerSemester: 24,
      attendanceThresholdPercent: 80,
      allowCreditTransfer: true,
      repeatExamMaxAttempts: 3,
    },
  },

  examination: {
    key: 'examination',
    label: 'Examination',
    description: 'Exam conduct, entry grace periods, permits, and hall rules.',
    secretFields: [],
    schema: z.object({
      examDurationDefaultMinutes: z.coerce.number().int().min(30).max(480),
      lateEntryGraceMinutes: z.coerce.number().int().min(0).max(60),
      earlyExitAllowedAfterMinutes: z.coerce.number().int().min(0).max(240),
      hallCapacityBufferPercent: z.coerce.number().min(0).max(50),
      requireExamPermit: z.boolean(),
      requireSeatAllocation: z.boolean(),
      autoGenerateIndexNumbers: z.boolean(),
      malpracticeHoldResults: z.boolean(),
    }),
    defaults: {
      examDurationDefaultMinutes: 180,
      lateEntryGraceMinutes: 15,
      earlyExitAllowedAfterMinutes: 60,
      hallCapacityBufferPercent: 10,
      requireExamPermit: true,
      requireSeatAllocation: true,
      autoGenerateIndexNumbers: true,
      malpracticeHoldResults: true,
    },
  },

  grading: {
    key: 'grading',
    label: 'Grading',
    description: 'Pass thresholds, GPA precision, rounding, and moderation rules.',
    secretFields: [],
    schema: z.object({
      passMark: z.coerce.number().min(0).max(100),
      gpaScaleMax: z.coerce.number().min(1).max(10),
      gpaDecimalPlaces: z.coerce.number().int().min(1).max(4),
      roundingMode: z.enum(['HALF_UP', 'FLOOR', 'CEIL']),
      allowGraceMarks: z.boolean(),
      maxGraceMarks: z.coerce.number().min(0).max(10),
      moderationThresholdPercent: z.coerce.number().min(0).max(100),
      doubleMarkingRequired: z.boolean(),
    }),
    defaults: {
      passMark: 40,
      gpaScaleMax: 4.0,
      gpaDecimalPlaces: 2,
      roundingMode: 'HALF_UP',
      allowGraceMarks: false,
      maxGraceMarks: 2,
      moderationThresholdPercent: 15,
      doubleMarkingRequired: true,
    },
  },

  results: {
    key: 'results',
    label: 'Results',
    description: 'Result publication approvals, appeal windows, and visibility.',
    secretFields: [],
    schema: z.object({
      requireDeanApproval: z.boolean(),
      requireSenateApproval: z.boolean(),
      allowProvisionalResults: z.boolean(),
      appealWindowDays: z.coerce.number().int().min(1).max(90),
      appealFeeAmount: z.coerce.number().min(0),
      showMarksOnStudentPortal: z.boolean(),
      showRankOnTranscript: z.boolean(),
    }),
    defaults: {
      requireDeanApproval: true,
      requireSenateApproval: true,
      allowProvisionalResults: false,
      appealWindowDays: 14,
      appealFeeAmount: 2500,
      showMarksOnStudentPortal: false,
      showRankOnTranscript: false,
    },
  },

  users: {
    key: 'users',
    label: 'Users',
    description: 'Account lifecycle, registration, and session concurrency.',
    secretFields: [],
    schema: z.object({
      allowSelfRegistration: z.boolean(),
      defaultUserRole: z.string().trim().min(2).max(60),
      requireEmailVerification: z.boolean(),
      maxConcurrentSessions: z.coerce.number().int().min(1).max(20),
      inactiveAccountLockDays: z.coerce.number().int().min(7).max(365),
      enforceUniqueEmployeeId: z.boolean(),
    }),
    defaults: {
      allowSelfRegistration: false,
      defaultUserRole: 'STUDENT',
      requireEmailVerification: true,
      maxConcurrentSessions: 3,
      inactiveAccountLockDays: 90,
      enforceUniqueEmployeeId: true,
    },
  },

  rolesPermissions: {
    key: 'rolesPermissions',
    label: 'Roles & Permissions',
    description: 'RBAC governance, scoped roles, and permission change controls.',
    secretFields: [],
    schema: z.object({
      enableScopedRoles: z.boolean(),
      allowCustomRoles: z.boolean(),
      requireApprovalForRoleChange: z.boolean(),
      auditPermissionChanges: z.boolean(),
      superAdminMfaMandatory: z.boolean(),
    }),
    defaults: {
      enableScopedRoles: true,
      allowCustomRoles: true,
      requireApprovalForRoleChange: true,
      auditPermissionChanges: true,
      superAdminMfaMandatory: true,
    },
  },

  security: {
    key: 'security',
    label: 'Security',
    description: 'Password policy, lockout thresholds, MFA, and SSO secrets.',
    secretFields: ['ssoClientSecret'],
    schema: z.object({
      passwordMinLength: z.coerce.number().int().min(8).max(128),
      passwordRequireUppercase: z.boolean(),
      passwordRequireNumber: z.boolean(),
      passwordRequireSpecialChar: z.boolean(),
      maxLoginAttempts: z.coerce.number().int().min(3).max(20),
      lockoutDurationMinutes: z.coerce.number().int().min(1).max(1440),
      sessionTimeoutMinutes: z.coerce.number().int().min(5).max(1440),
      mfaEnforcement: z.enum(['off', 'admins', 'all']),
      ipWhitelistEnabled: z.boolean(),
      ssoEnabled: z.boolean(),
      ssoClientSecret: z.string().max(500),
    }),
    defaults: {
      passwordMinLength: 10,
      passwordRequireUppercase: true,
      passwordRequireNumber: true,
      passwordRequireSpecialChar: true,
      maxLoginAttempts: 5,
      lockoutDurationMinutes: 30,
      sessionTimeoutMinutes: 60,
      mfaEnforcement: 'admins',
      ipWhitelistEnabled: false,
      ssoEnabled: false,
      ssoClientSecret: '',
    },
  },

  notifications: {
    key: 'notifications',
    label: 'Notifications',
    description: 'Notification channels, digest cadence, and event triggers.',
    secretFields: ['pushApiKey'],
    schema: z.object({
      enableEmailNotifications: z.boolean(),
      enableInAppNotifications: z.boolean(),
      enableSmsNotifications: z.boolean(),
      digestFrequency: z.enum(['immediate', 'hourly', 'daily']),
      notifyOnResultPublish: z.boolean(),
      notifyOnAppealStatus: z.boolean(),
      pushApiKey: z.string().max(500),
    }),
    defaults: {
      enableEmailNotifications: true,
      enableInAppNotifications: true,
      enableSmsNotifications: false,
      digestFrequency: 'immediate',
      notifyOnResultPublish: true,
      notifyOnAppealStatus: true,
      pushApiKey: '',
    },
  },

  email: {
    key: 'email',
    label: 'Email (SMTP)',
    description: 'Outbound SMTP relay configuration and sender identity.',
    secretFields: ['smtpPassword'],
    schema: z.object({
      smtpHost: z.string().trim().max(255),
      smtpPort: z.coerce.number().int().min(1).max(65535),
      smtpSecure: z.boolean(),
      smtpUsername: z.string().trim().max(255),
      smtpPassword: z.string().max(500),
      fromAddress: z.string().email(),
      fromName: z.string().trim().min(1).max(120),
      replyToAddress: z.string().email(),
    }),
    defaults: {
      smtpHost: 'smtp.nsbm.ac.lk',
      smtpPort: 587,
      smtpSecure: true,
      smtpUsername: 'noreply@nsbm.ac.lk',
      smtpPassword: '',
      fromAddress: 'noreply@nsbm.ac.lk',
      fromName: 'NSBM Examination Division',
      replyToAddress: 'exams@nsbm.ac.lk',
    },
  },

  payment: {
    key: 'payment',
    label: 'Payment',
    description: 'Payment gateway credentials and examination fee schedule.',
    secretFields: ['secretKey', 'webhookSecret'],
    schema: z.object({
      currency: z.string().trim().min(3).max(6),
      provider: z.enum(['none', 'payhere', 'stripe', 'bank_transfer']),
      merchantId: z.string().trim().max(120),
      publicKey: z.string().trim().max(500),
      secretKey: z.string().max(500),
      webhookSecret: z.string().max(500),
      sandboxMode: z.boolean(),
      reExamFee: z.coerce.number().min(0),
      appealFee: z.coerce.number().min(0),
      transcriptFee: z.coerce.number().min(0),
    }),
    defaults: {
      currency: 'LKR',
      provider: 'none',
      merchantId: '',
      publicKey: '',
      secretKey: '',
      webhookSecret: '',
      sandboxMode: true,
      reExamFee: 3000,
      appealFee: 2500,
      transcriptFee: 1500,
    },
  },

  documents: {
    key: 'documents',
    label: 'Documents',
    description: 'Transcript templates, QR verification, and PDF retention.',
    secretFields: [],
    schema: z.object({
      transcriptTemplate: z.string().trim().min(1).max(64),
      certificateWatermark: z.string().trim().max(120),
      includeQrVerification: z.boolean(),
      digitalSignatureEnabled: z.boolean(),
      pdfPaperSize: z.enum(['A4', 'Letter']),
      retentionYears: z.coerce.number().int().min(1).max(100),
    }),
    defaults: {
      transcriptTemplate: 'nsbm-official-v1',
      certificateWatermark: 'NSBM OFFICIAL',
      includeQrVerification: true,
      digitalSignatureEnabled: true,
      pdfPaperSize: 'A4',
      retentionYears: 25,
    },
  },

  storage: {
    key: 'storage',
    label: 'Storage',
    description: 'Object storage provider, bucket, and upload constraints.',
    secretFields: ['secretAccessKey'],
    schema: z.object({
      provider: z.enum(['local', 's3', 'azure', 'gcs']),
      bucketName: z.string().trim().max(120),
      region: z.string().trim().max(64),
      endpoint: z.string().trim().max(300),
      accessKeyId: z.string().trim().max(200),
      secretAccessKey: z.string().max(500),
      maxUploadSizeMb: z.coerce.number().int().min(1).max(500),
      allowedMimeTypes: z.array(z.string().trim().min(1)),
    }),
    defaults: {
      provider: 'local',
      bucketName: 'nsbm-exam-erp',
      region: 'ap-southeast-1',
      endpoint: '',
      accessKeyId: '',
      secretAccessKey: '',
      maxUploadSizeMb: 25,
      allowedMimeTypes: [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'text/csv',
      ],
    },
  },

  integrations: {
    key: 'integrations',
    label: 'Integrations',
    description: 'External LMS, SIS, SMS gateway, and webhook connections.',
    secretFields: ['lmsApiKey', 'sisApiKey', 'smsApiKey', 'webhookSecret'],
    schema: z.object({
      lmsEnabled: z.boolean(),
      lmsBaseUrl: z.string().trim().max(300),
      lmsApiKey: z.string().max(500),
      sisEnabled: z.boolean(),
      sisBaseUrl: z.string().trim().max(300),
      sisApiKey: z.string().max(500),
      smsGatewayUrl: z.string().trim().max(300),
      smsApiKey: z.string().max(500),
      webhookUrl: z.string().trim().max(300),
      webhookSecret: z.string().max(500),
    }),
    defaults: {
      lmsEnabled: false,
      lmsBaseUrl: '',
      lmsApiKey: '',
      sisEnabled: false,
      sisBaseUrl: '',
      sisApiKey: '',
      smsGatewayUrl: '',
      smsApiKey: '',
      webhookUrl: '',
      webhookSecret: '',
    },
  },

  workflows: {
    key: 'workflows',
    label: 'Workflows',
    description: 'Mandatory examination approval stages and escalation rules.',
    secretFields: [],
    schema: z.object({
      paperReview: workflowStageSchema,
      gradeVerification: workflowStageSchema,
      gradeApproval: workflowStageSchema,
      appealReview: workflowStageSchema,
      resultPublication: workflowStageSchema,
      transcriptApproval: workflowStageSchema,
      allowParallelReview: z.boolean(),
      escalationEnabled: z.boolean(),
    }),
    defaults: {
      paperReview: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 1,
        autoEscalateHours: 48,
      },
      gradeVerification: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 1,
        autoEscalateHours: 24,
      },
      gradeApproval: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 1,
        autoEscalateHours: 48,
      },
      appealReview: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 2,
        autoEscalateHours: 72,
      },
      resultPublication: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 1,
        autoEscalateHours: 24,
      },
      transcriptApproval: {
        enabled: true,
        mandatory: true,
        bypass: false,
        minApprovers: 1,
        autoEscalateHours: 24,
      },
      allowParallelReview: false,
      escalationEnabled: true,
    },
  },

  audit: {
    key: 'audit',
    label: 'Audit',
    description: 'Audit log retention, immutability, and tracked events.',
    secretFields: [],
    schema: z.object({
      retentionDays: z.coerce.number().int().min(30).max(3650),
      logReadAccess: z.boolean(),
      logFailedLogins: z.boolean(),
      logSettingsChanges: z.boolean(),
      immutableLogs: z.boolean(),
      exportFormat: z.enum(['json', 'csv']),
    }),
    defaults: {
      retentionDays: 1825,
      logReadAccess: false,
      logFailedLogins: true,
      logSettingsChanges: true,
      immutableLogs: true,
      exportFormat: 'json',
    },
  },

  backup: {
    key: 'backup',
    label: 'Backup',
    description: 'Automated database backup schedule and encryption.',
    secretFields: [],
    schema: z.object({
      autoBackupEnabled: z.boolean(),
      scheduleCron: z.string().trim().min(5).max(64),
      retentionCount: z.coerce.number().int().min(1).max(365),
      includeAttachments: z.boolean(),
      encryptBackups: z.boolean(),
      storageTarget: z.enum(['local', 's3']),
    }),
    defaults: {
      autoBackupEnabled: true,
      scheduleCron: '0 2 * * *',
      retentionCount: 30,
      includeAttachments: true,
      encryptBackups: true,
      storageTarget: 'local',
    },
  },

  dashboard: {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Analytics refresh intervals, KPI visibility, and pagination.',
    secretFields: [],
    schema: z.object({
      defaultRefreshIntervalSeconds: z.coerce.number().int().min(10).max(3600),
      showKpiCards: z.boolean(),
      showGradeDistribution: z.boolean(),
      showHallUtilization: z.boolean(),
      defaultPageSize: z.coerce.number().int().min(5).max(100),
      enableExport: z.boolean(),
    }),
    defaults: {
      defaultRefreshIntervalSeconds: 60,
      showKpiCards: true,
      showGradeDistribution: true,
      showHallUtilization: true,
      defaultPageSize: 20,
      enableExport: true,
    },
  },

  appearance: {
    key: 'appearance',
    label: 'Appearance',
    description: 'Theme mode, brand palette, and table density defaults.',
    secretFields: [],
    schema: z.object({
      themeMode: z.enum(['light', 'dark', 'system']),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      sidebarCollapsedByDefault: z.boolean(),
      compactTables: z.boolean(),
      customCssEnabled: z.boolean(),
    }),
    defaults: {
      themeMode: 'light',
      primaryColor: '#0F4C81',
      accentColor: '#16A34A',
      sidebarCollapsedByDefault: false,
      compactTables: false,
      customCssEnabled: false,
    },
  },

  systemInfo: {
    key: 'systemInfo',
    label: 'System Info',
    description: 'Environment label, maintenance banner, and support metadata.',
    secretFields: [],
    schema: z.object({
      environmentLabel: z.string().trim().min(1).max(60),
      supportContact: z.string().trim().max(120),
      maintenanceBanner: z.string().trim().max(300),
      showVersionFooter: z.boolean(),
      telemetryEnabled: z.boolean(),
    }),
    defaults: {
      environmentLabel: 'production',
      supportContact: 'it-helpdesk@nsbm.ac.lk',
      maintenanceBanner: '',
      showVersionFooter: true,
      telemetryEnabled: false,
    },
  },
};

export function isSettingCategory(value: string): value is SettingCategory {
  return (SETTING_CATEGORIES as readonly string[]).includes(value);
}

export function getCategoryDefinition(category: string): CategoryDefinition {
  if (!isSettingCategory(category)) {
    throw new BadRequestException(`Unknown settings category: ${category}`);
  }
  return SETTINGS_CATALOG[category];
}

/**
 * Ensures mandatory workflow stages cannot be disabled or bypassed.
 */
export function validateMandatoryWorkflows(
  value: Record<string, unknown>,
): void {
  for (const stage of MANDATORY_WORKFLOW_STAGES) {
    const stageConfig = value[stage] as
      | { enabled?: boolean; mandatory?: boolean; bypass?: boolean; minApprovers?: number }
      | undefined;

    if (!stageConfig || typeof stageConfig !== 'object') {
      throw new BadRequestException(
        `Mandatory workflow stage "${stage}" configuration is required`,
      );
    }

    if (stageConfig.enabled === false || stageConfig.mandatory === false || stageConfig.bypass === true) {
      throw new BadRequestException(
        `Mandatory workflow stage "${stage}" cannot be disabled or bypassed`,
      );
    }

    if (typeof stageConfig.minApprovers === 'number' && stageConfig.minApprovers < 1) {
      throw new BadRequestException(
        `Mandatory workflow stage "${stage}" requires at least 1 approver`,
      );
    }
  }
}

/**
 * Masks secret fields for a given category (or any encrypted secret strings).
 */
export function maskCategorySecrets(
  category: string,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const secretFields = isSettingCategory(category)
    ? SETTINGS_CATALOG[category].secretFields
    : [];
  const result: Record<string, unknown> = { ...data };

  for (const [k, v] of Object.entries(result)) {
    if (secretFields.includes(k) || isEncryptedSecret(v)) {
      result[k] = maskSecretValue(v);
    }
  }
  return result;
}

/**
 * Encrypts secret fields before persisting. If incoming value is `MASKED_SECRET`,
 * preserves the existing encrypted value from `existing`.
 */
export function encryptCategorySecrets(
  category: SettingCategory,
  incoming: Record<string, unknown>,
  existing?: Record<string, unknown>,
): Record<string, unknown> {
  const { secretFields } = SETTINGS_CATALOG[category];
  const result: Record<string, unknown> = { ...incoming };

  for (const field of secretFields) {
    const val = result[field];
    if (val === MASKED_SECRET) {
      const prev = existing?.[field];
      result[field] = typeof prev === 'string' ? prev : '';
    } else if (typeof val === 'string' && val.length > 0) {
      result[field] = encryptSecret(val);
    } else {
      result[field] = '';
    }
  }
  return result;
}

/**
 * Decrypts secret fields for internal backend service consumption via `getEffectiveValue`.
 */
export function decryptCategorySecrets(
  category: string,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const secretFields = isSettingCategory(category)
    ? SETTINGS_CATALOG[category].secretFields
    : [];
  const result: Record<string, unknown> = { ...data };

  for (const [k, v] of Object.entries(result)) {
    if ((secretFields.includes(k) || isEncryptedSecret(v)) && isEncryptedSecret(v)) {
      result[k] = decryptSecret(v);
    }
  }
  return result;
}

/**
 * Strips all secret fields and encrypted values for safe non-secret export.
 */
export function stripCategorySecrets(
  category: SettingCategory,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const { secretFields } = SETTINGS_CATALOG[category];
  const result: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(data)) {
    if (secretFields.includes(k) || isEncryptedSecret(v)) {
      continue;
    }
    result[k] = v;
  }
  return result;
}
