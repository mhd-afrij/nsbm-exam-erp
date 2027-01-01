import * as React from 'react';
import type { EChartsOption, ECharts } from 'echarts';

interface EChartBoxProps {
  option: EChartsOption;
  height?: number | string;
  theme?: 'light' | 'dark';
  onChartClick?: (params: Record<string, unknown>) => void;
  className?: string;
}

export function EChartBox({
  option,
  height = 280,
  theme = 'light',
  onChartClick,
  className,
}: EChartBoxProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const instanceRef = React.useRef<ECharts | null>(null);

  React.useEffect(() => {
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;

    async function initChart() {
      if (!containerRef.current) return;
      const echarts = await import('echarts');
      if (disposed || !containerRef.current) return;

      if (instanceRef.current) {
        instanceRef.current.dispose();
      }
      const chart = echarts.init(
        containerRef.current,
        theme === 'dark' ? 'dark' : undefined,
      );
      instanceRef.current = chart;

      const themedOption: EChartsOption = {
        backgroundColor: 'transparent',
        ...option,
      };
      chart.setOption(themedOption);

      if (onChartClick) {
        chart.on('click', (params) => {
          onChartClick(params as unknown as Record<string, unknown>);
        });
      }

      resizeObserver = new ResizeObserver(() => {
        chart.resize();
      });
      resizeObserver.observe(containerRef.current);
    }

    void initChart();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, [option, theme, onChartClick]);

  return (
    <div
      ref={containerRef}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
      className={className ? `w-full ${className}` : 'w-full'}
    />
  );
}
