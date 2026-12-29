import type { ListGrammarItemsQuery } from '@/api/grammar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { formatRelative } from '@/lib/datetime';
import { useDebouncedValue } from '@/lib/use-debounced';
import { useAuth } from '@/features/auth/auth-context';

import { GrammarFilterBar } from './grammar-filter-bar';
import { useGrammarItems } from './grammar-queries';
import { CardStatusBadge, KindBadge, SourceBadge } from './parts';

const PAGE_SIZES = [20, 50, 100];

const SORTS = [
  { value: 'newest', label: '最新录入' },
  { value: 'oldest', label: '最早录入' },
  { value: 'title', label: '按标题' },
];

function readQuery(searchParams: URLSearchParams): ListGrammarItemsQuery {
  const number = (key: string): number | undefined => {
    const raw = searchParams.get(key);
    if (raw === null || raw === '') return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };

  const sort = searchParams.get('sort');
  const kind = searchParams.get('kind');

  return {
    page: number('page') ?? 1,
    pageSize: number('pageSize') ?? 20,
    keyword: searchParams.get('keyword') || undefined,
    category: searchParams.get('category') || undefined,
    kind: kind === 'GRAMMAR' || kind === 'EXPRESSION' ? kind : undefined,
    sort: sort === 'oldest' || sort === 'title' ? sort : 'newest',
  };
}

export function GrammarListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { timezone } = useAuth();
  const query = useMemo(() => readQuery(searchParams), [searchParams]);

  const update = useCallback(
    (next: Partial<ListGrammarItemsQuery>, options?: { replace?: boolean }) => {
      const params = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(next)) {
        if (value === undefined || value === '' || value === null) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }
      // Any filter other than the page itself starts the list over.
      if (!('page' in next)) {
        params.delete('page');
      }
      setSearchParams(params, { replace: options?.replace ?? false });
    },
    [searchParams, setSearchParams],
  );

  // The keyword reaches the address bar with every key stroke, but the list
  // is only asked for once the typing has stopped.
  const keyword = useDebouncedValue(query.keyword, 300);
  const items = useGrammarItems({ ...query, keyword });
  const totalPages = items.data?.totalPages ?? 0;
  const page = query.page ?? 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">语法条目</h1>
          <p className="text-sm text-muted-foreground">
            {items.data ? `共 ${items.data.total} 条` : '加载中…'}
          </p>
        </div>
        <Button render={<Link to="/grammar/new" />}>新建条目</Button>
      </div>

      <GrammarFilterBar query={query} onChange={update} />

      {items.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, index) => (
            <Card key={index}>
              <CardContent className="flex flex-col gap-2">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.isError ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-destructive">
            加载失败，请稍后重试
          </CardContent>
        </Card>
      ) : items.data.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-muted-foreground">还没有语法条目</p>
            <Button render={<Link to="/grammar/new" />} size="sm">
              新建第一条
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {items.data.items.map((item) => (
            <Card key={item.id} className="transition-shadow hover:shadow-sm">
              <CardContent className="flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link
                    to={`/grammar/${item.id}`}
                    className="text-base font-medium underline-offset-4 hover:underline"
                  >
                    {item.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <KindBadge kind={item.kind} />
                    <button
                      type="button"
                      title="只看这个分类"
                      className="cursor-pointer rounded-md border px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50"
                      onClick={() => update({ category: item.category })}
                    >
                      {item.category}
                    </button>
                    <SourceBadge source={item.source} />
                    {item.reviewCard && <CardStatusBadge status={item.reviewCard.status} />}
                  </div>
                </div>

                <p className="line-clamp-2 text-sm text-muted-foreground">{item.summary}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>更新于 {formatRelative(item.updatedAt, timezone)}</span>
                  {item.reviewCard && (
                    <span>下次复习 {formatRelative(item.reviewCard.nextReviewAt, timezone)}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {items.data && items.data.total > 0 && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <span>
              第 {page} / {Math.max(totalPages, 1)} 页
            </span>
            <Select
              value={String(query.pageSize ?? 20)}
              onValueChange={(value) => update({ pageSize: Number(value ?? 20) })}
            >
              <SelectTrigger size="sm" className="w-24" aria-label="每页条数">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    每页 {size} 条
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={query.sort ?? 'newest'}
              onValueChange={(value) =>
                update({ sort: (value ?? 'newest') as ListGrammarItemsQuery['sort'] })
              }
            >
              <SelectTrigger size="sm" className="w-28" aria-label="排序">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((sort) => (
                  <SelectItem key={sort.value} value={sort.value}>
                    {sort.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => update({ page: page - 1 })}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => update({ page: page + 1 })}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
