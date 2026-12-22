import { Table2, ChartColumn } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { ForecastPoint, RetentionPoint } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDayLabel } from '@/lib/datetime';

/** The axis shows the day without the year. */
function shortDate(date: string): string {
  const [, month, day] = date.split('-');
  return month && day ? `${Number(month)}/${Number(day)}` : date;
}

/**
 * A chart card that can also be read as a table. Every value on a chart is
 * reachable without hovering.
 */
export function ChartCard({
  title,
  description,
  chart,
  table,
}: {
  title: string;
  description?: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
        >
          {view === 'chart' ? <Table2 className="size-4" /> : <ChartColumn className="size-4" />}
          {view === 'chart' ? '表格' : '图表'}
        </Button>
      </CardHeader>
      <CardContent>{view === 'chart' ? chart : table}</CardContent>
    </Card>
  );
}

interface TooltipEntry {
  value?: number | string;
  name?: string;
  color?: string;
  payload?: unknown;
}

interface TooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
}

function ForecastTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const point = entry?.payload as ForecastPoint | undefined;
  return (
    <div className="rounded-md border bg-white px-3 py-2 shadow-md">
      <p className="text-base font-semibold">{entry?.value}</p>
      <p className="text-xs text-muted-foreground">
        {point ? formatDayLabel(point.date) : ''} 到期
      </p>
    </div>
  );
}

function RetentionTooltip({ active, payload, label }: TooltipProps & { label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="flex flex-col gap-1 rounded-md border bg-white px-3 py-2 shadow-md">
      <p className="text-xs text-muted-foreground">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2 text-sm">
          <span
            className="h-0.5 w-3 shrink-0 rounded"
            style={{ backgroundColor: entry.color }}
            aria-hidden
          />
          <span className="font-semibold">{entry.value}</span>
          <span className="text-xs text-muted-foreground">{entry.name}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * How many cards come due on each of the next days. One series, so one hue
 * and no legend: the title says what is plotted.
 */
export function ForecastChart({ data }: { data: ForecastPoint[] }) {
  const interval = Math.max(1, Math.floor(data.length / 6));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            interval={interval}
            tickLine={false}
            axisLine={{ stroke: 'var(--chart-axis)' }}
            tick={{ fill: 'var(--chart-ink-muted)', fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--chart-ink-muted)', fontSize: 12 }}
          />
          <Tooltip content={<ForecastTooltip />} cursor={{ fill: 'var(--chart-grid)' }} />
          <Bar
            dataKey="count"
            name="到期卡片"
            fill="var(--color-chart-1)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForecastTable({ data }: { data: ForecastPoint[] }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-white">
          <tr className="border-b text-left">
            <th className="py-2 font-medium">日期</th>
            <th className="py-2 text-right font-medium">到期卡片</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.date} className="border-b last:border-0">
              <td className="py-1.5 tabular-nums">{point.date}</td>
              <td className="py-1.5 text-right tabular-nums">{point.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The reviews of each day and how many of them were remembered. Two
 * series, so a legend names them and the tooltip lists both at once.
 */
export function RetentionChart({ data }: { data: RetentionPoint[] }) {
  const interval = Math.max(1, Math.floor(data.length / 6));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            interval={interval}
            tickLine={false}
            axisLine={{ stroke: 'var(--chart-axis)' }}
            tick={{ fill: 'var(--chart-ink-muted)', fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--chart-ink-muted)', fontSize: 12 }}
          />
          <Tooltip
            content={<RetentionTooltip />}
            cursor={{ stroke: 'var(--chart-axis)', strokeWidth: 1 }}
          />
          <Legend
            iconType="plainline"
            wrapperStyle={{ color: 'var(--chart-ink-muted)', fontSize: 12 }}
            formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
          />
          <Line
            type="monotone"
            dataKey="reviews"
            name="复习"
            stroke="var(--color-chart-1)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-card)' }}
          />
          <Line
            type="monotone"
            dataKey="remembered"
            name="记住"
            stroke="var(--color-chart-2)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-card)' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RetentionTable({ data }: { data: RetentionPoint[] }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-white">
          <tr className="border-b text-left">
            <th className="py-2 font-medium">日期</th>
            <th className="py-2 text-right font-medium">复习</th>
            <th className="py-2 text-right font-medium">记住</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.date} className="border-b last:border-0">
              <td className="py-1.5 tabular-nums">{point.date}</td>
              <td className="py-1.5 text-right tabular-nums">{point.reviews}</td>
              <td className="py-1.5 text-right tabular-nums">{point.remembered}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
