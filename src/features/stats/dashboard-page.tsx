import { useState } from 'react';
import { Link } from 'react-router-dom';

import { EntryKind, type CategoryStat, type FacetCount, type StatsOverview } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useGrammarFacets } from '@/features/grammar/grammar-queries';

import { ChartCard, ForecastChart, ForecastTable, RetentionChart, RetentionTable } from './charts';
import { useCategories, useForecast, useOverview, useRetention } from './stats-queries';

const RANGES = [7, 30, 90];

/** A ratio the API gives as a fraction, as a percentage. */
function percent(value: number | null): string {
  return value === null ? '暂无' : `${(value * 100).toFixed(1)}%`;
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Overview({ data }: { data: StatsOverview }) {
  return (
    <>
      {/* The one number the page leads with. */}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">现在待复习</p>
            <p className="text-5xl leading-none font-semibold">{data.dueNow}</p>
            <p className="text-sm text-muted-foreground">
              今天到期 {data.dueToday} 张 · 连续 {data.streakDays} 天
            </p>
          </div>
          <Button render={<Link to="/review" />}>开始复习</Button>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="今日已复习"
          value={`${data.reviewedToday} 张`}
          hint={`连续 ${data.streakDays} 天`}
        />
        <StatTile
          label="留存率"
          value={percent(data.retention30d)}
          hint="近 30 天的复习里记住的比例"
        />
        <StatTile
          label="答题正确率"
          value={percent(data.exerciseAccuracy30d)}
          hint="近 30 天的练习正确率"
        />
        <StatTile
          label="未掌握的错题"
          value={`${data.openMistakes} 道`}
          hint={`共 ${data.items} 个语法条目`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="新卡" value={`${data.cards.new} 张`} />
        <StatTile label="学习中" value={`${data.cards.learning} 张`} />
        <StatTile label="复习中" value={`${data.cards.review} 张`} />
        <StatTile label="已掌握" value={`${data.cards.mastered} 张`} />
      </div>
    </>
  );
}

/** How many entries of each kind there are. */
function KindDistribution({ kinds }: { kinds: FacetCount[] }) {
  const count = (kind: EntryKind) => kinds.find((item) => item.name === kind)?.count ?? 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatTile label="语法点" value={`${count(EntryKind.GRAMMAR)} 条`} />
      <StatTile label="表达" value={`${count(EntryKind.EXPRESSION)} 条`} />
    </div>
  );
}

function CategoryTable({ data }: { data: CategoryStat[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">还没有条目。</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-2 font-medium">分类</th>
            <th className="py-2 text-right font-medium">新卡</th>
            <th className="py-2 text-right font-medium">学习中</th>
            <th className="py-2 text-right font-medium">复习中</th>
            <th className="py-2 text-right font-medium">已掌握</th>
            <th className="py-2 text-right font-medium">待复习</th>
            <th className="py-2 text-right font-medium">合计</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.category} className="border-b last:border-0">
              <td className="py-1.5">{row.category}</td>
              <td className="py-1.5 text-right tabular-nums">{row.new}</td>
              <td className="py-1.5 text-right tabular-nums">{row.learning}</td>
              <td className="py-1.5 text-right tabular-nums">{row.review}</td>
              <td className="py-1.5 text-right tabular-nums">{row.mastered}</td>
              <td className="py-1.5 text-right tabular-nums">{row.due}</td>
              <td className="py-1.5 text-right tabular-nums">{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DashboardPage() {
  const [days, setDays] = useState(30);
  const overview = useOverview();
  const forecast = useForecast(days);
  const retention = useRetention(days);
  const categories = useCategories();
  const facets = useGrammarFacets();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">仪表盘</h1>
        <p className="text-sm text-muted-foreground">复习的进度和接下来的安排</p>
      </div>

      {overview.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : overview.isError ? (
        <p className="text-sm text-destructive">加载失败，请刷新页面</p>
      ) : (
        <Overview data={overview.data} />
      )}

      {/* One range, above the charts it scopes. */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">时间范围</span>
        <Select value={String(days)} onValueChange={(value) => setDays(Number(value ?? 30))}>
          <SelectTrigger size="sm" className="w-28" aria-label="时间范围">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((range) => (
              <SelectItem key={range} value={String(range)}>
                {range} 天
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="到期预测"
          description={`接下来 ${days} 天每天到期的卡片`}
          chart={<ForecastChart data={forecast.data ?? []} />}
          table={<ForecastTable data={forecast.data ?? []} />}
        />
        <ChartCard
          title="复习趋势"
          description={`最近 ${days} 天的复习数和记住数`}
          chart={<RetentionChart data={retention.data ?? []} />}
          table={<RetentionTable data={retention.data ?? []} />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">类型分布</CardTitle>
        </CardHeader>
        <CardContent>
          {facets.isPending ? (
            <Skeleton className="h-20 w-full" />
          ) : facets.isError ? (
            <p className="text-sm text-destructive">加载失败，请刷新页面</p>
          ) : (
            <KindDistribution kinds={facets.data.kinds ?? []} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">各分类的卡片状态</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : categories.isError ? (
            <p className="text-sm text-destructive">加载失败，请刷新页面</p>
          ) : (
            <CategoryTable data={categories.data} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
