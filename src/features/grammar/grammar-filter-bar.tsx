import { Search, X } from 'lucide-react';

import type { ListGrammarItemsQuery } from '@/api/grammar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { useGrammarFacets } from './grammar-queries';

const DIFFICULTIES = [
  { value: '1', label: '入门' },
  { value: '2', label: '基础' },
  { value: '3', label: '中等' },
  { value: '4', label: '较难' },
  { value: '5', label: '高级' },
];

const SORTS = [
  { value: 'newest', label: '最新录入' },
  { value: 'oldest', label: '最早录入' },
  { value: 'title', label: '按标题' },
];

const SOURCES = [
  { value: 'MANUAL', label: '手动录入' },
  { value: 'AI_ASSISTED', label: 'AI 辅助' },
];

const KINDS = [
  { value: 'GRAMMAR', label: '语法点' },
  { value: 'EXPRESSION', label: '表达' },
];

/** The value of the "no filter" option of a select. */
const ANY = '__any__';

/**
 * The filters of the list. They live in the address bar, so a filtered
 * list can be shared and the back button works as expected.
 */
export function GrammarFilterBar({
  query,
  onChange,
}: {
  query: ListGrammarItemsQuery;
  onChange: (next: Partial<ListGrammarItemsQuery>, options?: { replace?: boolean }) => void;
}) {
  const facets = useGrammarFacets();

  /** The value of a select that stands for "no filter". */
  const chosen = (value: string | null | undefined) => value ?? ANY;

  const active =
    Boolean(query.category) ||
    Boolean(query.tag) ||
    query.difficulty !== undefined ||
    Boolean(query.source) ||
    Boolean(query.kind) ||
    Boolean(query.keyword);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query.keyword ?? ''}
            onChange={(event) =>
              onChange({ keyword: event.target.value || undefined }, { replace: true })
            }
            placeholder="搜索标题、讲解或例句"
            className="pl-8"
            aria-label="关键词"
          />
        </div>

        <Select
          value={query.category ?? ANY}
          onValueChange={(value) =>
            onChange({ category: chosen(value) === ANY ? undefined : chosen(value) })
          }
        >
          <SelectTrigger className="w-32" aria-label="分类">
            <SelectValue placeholder="分类" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>全部分类</SelectItem>
            {facets.data?.categories.map((facet) => (
              <SelectItem key={facet.name} value={facet.name}>
                {facet.name}（{facet.count}）
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.tag ?? ANY}
          onValueChange={(value) =>
            onChange({ tag: chosen(value) === ANY ? undefined : chosen(value) })
          }
        >
          <SelectTrigger className="w-32" aria-label="标签">
            <SelectValue placeholder="标签" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>全部标签</SelectItem>
            {facets.data?.tags.map((facet) => (
              <SelectItem key={facet.name} value={facet.name}>
                {facet.name}（{facet.count}）
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.difficulty ? String(query.difficulty) : ANY}
          onValueChange={(value) =>
            onChange({ difficulty: chosen(value) === ANY ? undefined : Number(chosen(value)) })
          }
        >
          <SelectTrigger className="w-28" aria-label="难度">
            <SelectValue placeholder="难度" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>全部难度</SelectItem>
            {DIFFICULTIES.map((difficulty) => (
              <SelectItem key={difficulty.value} value={difficulty.value}>
                {difficulty.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.source ?? ANY}
          onValueChange={(value) =>
            onChange({
              source:
                chosen(value) === ANY
                  ? undefined
                  : chosen(value) === 'MANUAL'
                    ? 'MANUAL'
                    : 'AI_ASSISTED',
            })
          }
        >
          <SelectTrigger className="w-28" aria-label="来源">
            <SelectValue placeholder="来源" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>全部来源</SelectItem>
            {SOURCES.map((source) => (
              <SelectItem key={source.value} value={source.value}>
                {source.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.kind ?? ANY}
          onValueChange={(value) =>
            onChange({
              kind:
                chosen(value) === ANY
                  ? undefined
                  : chosen(value) === 'GRAMMAR'
                    ? 'GRAMMAR'
                    : 'EXPRESSION',
            })
          }
        >
          <SelectTrigger className="w-28" aria-label="类型">
            <SelectValue placeholder="类型" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>全部类型</SelectItem>
            {KINDS.map((kind) => (
              <SelectItem key={kind.value} value={kind.value}>
                {kind.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.sort ?? 'newest'}
          onValueChange={(value) =>
            onChange({ sort: chosen(value) as ListGrammarItemsQuery['sort'] })
          }
        >
          <SelectTrigger className="w-32" aria-label="排序">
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

        {active && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange({
                keyword: undefined,
                category: undefined,
                tag: undefined,
                difficulty: undefined,
                source: undefined,
                kind: undefined,
              });
            }}
          >
            <X className="size-4" />
            清除筛选
          </Button>
        )}
      </div>
    </div>
  );
}
