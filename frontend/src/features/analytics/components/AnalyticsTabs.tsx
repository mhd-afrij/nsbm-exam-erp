import * as React from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { BarChart3, Cpu, FileCheck2, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AnalyticsTabId =
  | 'overview'
  | 'academic'
  | 'examination'
  | 'advanced';

export interface AnalyticsTabItem {
  id: AnalyticsTabId;
  label: string;
}

export const ANALYTICS_TABS: AnalyticsTabItem[] = [
  { id: 'overview', label: 'Executive Overview' },
  { id: 'academic', label: 'Academic Analytics' },
  { id: 'examination', label: 'Examination Analytics' },
  { id: 'advanced', label: 'Advanced BI' },
];

const TAB_ICONS: Record<AnalyticsTabId, React.ReactNode> = {
  overview: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
  academic: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
  examination: <FileCheck2 className="h-4 w-4" aria-hidden="true" />,
  advanced: <Cpu className="h-4 w-4" aria-hidden="true" />,
};

interface AnalyticsTabsProps {
  value: AnalyticsTabId;
  onValueChange: (value: AnalyticsTabId) => void;
  children: React.ReactNode;
  className?: string;
}

export function AnalyticsTabs({
  value,
  onValueChange,
  children,
  className,
}: AnalyticsTabsProps) {
  return (
    <Tabs.Root
      value={value}
      onValueChange={(v) => onValueChange(v as AnalyticsTabId)}
      className={cn('space-y-5', className)}
    >
      <div className="rounded-[12px] border border-[#E7ECF2] bg-[#FFFFFF] px-2 pt-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <Tabs.List
          aria-label="Analytics sections"
          className="flex flex-wrap items-center gap-1"
        >
          {ANALYTICS_TABS.map((tab) => (
            <Tabs.Trigger
              key={tab.id}
              value={tab.id}
              className={cn(
                'inline-flex items-center gap-2 border-b-2 border-transparent px-3.5 py-2.5 text-[13px] font-medium text-[#718096] transition-colors',
                'hover:text-[#172B4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]',
                'data-[state=active]:border-[#163B65] data-[state=active]:font-semibold data-[state=active]:text-[#163B65]',
              )}
            >
              {TAB_ICONS[tab.id]}
              <span>{tab.label}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>

      {children}
    </Tabs.Root>
  );
}

export const AnalyticsTabContent = Tabs.Content;
