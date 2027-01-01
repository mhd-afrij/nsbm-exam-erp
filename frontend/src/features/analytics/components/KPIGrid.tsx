import * as React from 'react';
import type {
  DashboardAnalyticsResponse,
  DrillDownMetric,
} from '../types/analytics.types';
import { KPISection } from './KPISection';
import { SecondaryMetrics } from './SecondaryMetrics';

export { KPICard, type KPICardProps, type KpiStatus } from './KPICard';
export { KPISection, type KPISectionProps } from './KPISection';
export { SecondaryMetrics, type SecondaryMetricsProps } from './SecondaryMetrics';

export interface KPIGridProps {
  data: DashboardAnalyticsResponse;
  onDrillDown: (metric: DrillDownMetric, label: string) => void;
  showAll?: boolean;
  defaultSecondaryExpanded?: boolean;
}

export function KPIGrid({
  data,
  onDrillDown,
  showAll = false,
  defaultSecondaryExpanded = false,
}: KPIGridProps) {
  return (
    <div className="space-y-3.5">
      <KPISection data={data} onDrillDown={onDrillDown} showAll={showAll} />
      <SecondaryMetrics
        data={data}
        onDrillDown={onDrillDown}
        showAll={showAll}
        defaultExpanded={defaultSecondaryExpanded}
      />
    </div>
  );
}
