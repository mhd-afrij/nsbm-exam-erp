import type { Permission, Role } from '@nsbm/shared';
import type {
  CategorySettingsMap,
  GradeScaleVersion,
  RoleDefinition,
  SettingsSectionId,
} from '../../types/settings.types';
import {
  AcademicSection,
  ExaminationSection,
  GeneralSection,
  ResultsSection,
  UniversityProfileSection,
} from './CoreAcademicSections';
import { GradingSection } from './GradingSection';
import { UsersSection } from './UsersSection';
import { RolesPermissionsSection } from './RolesPermissionsSection';
import { SecuritySection } from './SecuritySection';
import {
  EmailSection,
  NotificationsSection,
  PaymentSection,
} from './CommunicationsSections';
import {
  DocumentsSection,
  IntegrationsSection,
  StorageSection,
} from './OperationsSections';
import { WorkflowsSection } from './WorkflowsSection';
import { AuditComplianceSection } from './AuditComplianceSection';
import { BackupRecoverySection } from './BackupRecoverySection';
import {
  AppearanceSection,
  DashboardCustomizationSection,
} from './ExperienceSections';
import { SystemInfoSection } from './SystemInfoSection';

export interface SettingsSectionRendererProps {
  sectionId: SettingsSectionId;
  categories: CategorySettingsMap;
  gradeScales: GradeScaleVersion[];
  roles: RoleDefinition[];
  canManage: boolean;
  onFieldChange: (category: string, key: string, value: unknown) => void;
  onToggleRolePermission: (role: Role, permission: Permission) => void;
  onRefreshScales: () => Promise<void>;
  onOpenHistory: (key: string) => void;
}

export function SettingsSectionRenderer({
  sectionId,
  categories,
  gradeScales,
  roles,
  canManage,
  onFieldChange,
  onToggleRolePermission,
  onRefreshScales,
  onOpenHistory,
}: SettingsSectionRendererProps) {
  const disabled = !canManage;
  const cat = (key: string) => categories[key] ?? {};

  switch (sectionId) {
    case 'general':
      return (
        <GeneralSection
          values={cat('general')}
          onChange={(k, v) => onFieldChange('general', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'university-profile':
      return (
        <UniversityProfileSection
          values={cat('university_profile')}
          onChange={(k, v) => onFieldChange('university_profile', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'academic':
      return (
        <AcademicSection
          values={cat('academic')}
          onChange={(k, v) => onFieldChange('academic', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'examination':
      return (
        <ExaminationSection
          values={cat('examination')}
          onChange={(k, v) => onFieldChange('examination', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'grading':
      return (
        <GradingSection
          values={cat('grading')}
          onChange={(k, v) => onFieldChange('grading', k, v)}
          gradeScales={gradeScales}
          onRefreshScales={onRefreshScales}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'results':
      return (
        <ResultsSection
          values={cat('results')}
          onChange={(k, v) => onFieldChange('results', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'users':
      return <UsersSection disabled={disabled} />;
    case 'roles-permissions':
      return (
        <RolesPermissionsSection
          roles={roles}
          onTogglePermission={onToggleRolePermission}
          disabled={disabled}
        />
      );
    case 'security':
      return (
        <SecuritySection
          values={cat('security')}
          onChange={(k, v) => onFieldChange('security', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'notifications':
      return (
        <NotificationsSection
          values={cat('notifications')}
          onChange={(k, v) => onFieldChange('notifications', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'email':
      return (
        <EmailSection
          values={cat('email')}
          onChange={(k, v) => onFieldChange('email', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'payment':
      return (
        <PaymentSection
          values={cat('payment')}
          onChange={(k, v) => onFieldChange('payment', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'documents':
      return (
        <DocumentsSection
          values={cat('documents')}
          onChange={(k, v) => onFieldChange('documents', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'storage':
      return (
        <StorageSection
          values={cat('storage')}
          onChange={(k, v) => onFieldChange('storage', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'integrations':
      return (
        <IntegrationsSection
          values={cat('integrations')}
          onChange={(k, v) => onFieldChange('integrations', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'workflows':
      return (
        <WorkflowsSection
          values={cat('workflows')}
          onChange={(k, v) => onFieldChange('workflows', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'audit-compliance':
      return (
        <AuditComplianceSection
          values={cat('audit')}
          onChange={(k, v) => onFieldChange('audit', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'backup-recovery':
      return (
        <BackupRecoverySection
          values={cat('backup')}
          onChange={(k, v) => onFieldChange('backup', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
          allCategories={categories}
        />
      );
    case 'dashboard-customization':
      return (
        <DashboardCustomizationSection
          values={cat('dashboard')}
          onChange={(k, v) => onFieldChange('dashboard', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'appearance':
      return (
        <AppearanceSection
          values={cat('appearance')}
          onChange={(k, v) => onFieldChange('appearance', k, v)}
          disabled={disabled}
          onOpenHistory={onOpenHistory}
        />
      );
    case 'system-info':
      return <SystemInfoSection />;
  }
}
