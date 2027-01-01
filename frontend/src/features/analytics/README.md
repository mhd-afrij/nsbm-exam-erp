# Analytics & Executive Dashboard

Modular academic intelligence workspace for the NSBM Examination & Grading ERP.

## Key Components

| Component | Responsibility |
| --- | --- |
| `ExecutiveDashboard.tsx` | Orchestrates analytics data fetching, global faculty scope sync, `useDashboardLayout()`, tabs, drill-down panel, and customizer modal. |
| `DashboardHeader.tsx` | Title, last-updated timestamp, Super Admin role perspective switcher, refresh, customize, and export menu (JSON / PDF). |
| `DashboardFilterBar.tsx` | Compact filter toolbar (Academic Year, Semester, Department, More Filters, Saved Views, active chips). Reads faculty scope from the global `TopBar` `FacultySelector` rather than duplicating it. |
| `KPISection.tsx` | Primary 6-card KPI row with sparklines, progress bars, definitions, and click-to-drill-down navigation. |
| `SecondaryMetrics.tsx` | Expandable 11-metric operational and academic summary gated by `layout.visibility.secondaryMetrics`. |
| `AnalyticsTabs.tsx` | Four workspaces: **Executive Overview**, **Academic Analytics**, **Examination Analytics**, **Advanced BI**. |
| `StandardCharts.tsx` | Recharts and Apache ECharts standard visualizations. Faculty comparison bars use canonical per-faculty colors from `getFacultyTheme(code).primary` even when another faculty theme is active. |
| `AdvancedCharts.tsx` | Heatmap, treemap, Sankey, Pareto, radar, and scatter visualizations. |
| `OperationalWidgets.tsx` | Operational alerts, approval pipeline, upcoming exams, activity timeline, and system health. |
| `DashboardCustomizer.tsx` | Section visibility, widget ordering, half/full width resizing, and reset defaults persisted via `useDashboardLayout()` (`nsbm_dashboard_layout_v1`). |
| `ChartCard.tsx` | Shared chart frame with `SkeletonReveal` loading state, table view toggle, PNG/SVG/CSV export, and fullscreen mode. |

## Design & Data Rules

- All KPIs, trends, and charts come from `/api/v1/reports/*` backend endpoints with zero fabricated values.
- UI surfaces, borders, text, and controls use semantic CSS-variable tokens (`bg-card`, `bg-surface`, `text-ink-primary`, `text-ink-secondary`, `border-border`, `bg-brand-primary`) for WCAG AA contrast across light, dark, and faculty themes.
- Faculty comparison charts retain fixed canonical colors per faculty regardless of the selected header theme.
- Loading states use `SkeletonReveal` from `@/components/ui/SkeletonReveal` (`transitions.dev` `.t-skel` recipe) with `prefers-reduced-motion` support.
