import { Search, X } from 'lucide-react';

import type { ListGrammarItemsQuery } from '@/api/grammar';
import { EntryKind } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const KINDS: { value: EntryKind | undefined; label: string }[] = [
  { value: undefined, label: '全部' },
  { value: EntryKind.GRAMMAR, label: '语法点' },
  { value: EntryKind.EXPRESSION, label: '表达' },
];

/**
 * The search box and the kind switch of the list. They live in the address
 * bar, so a filtered list can be shared and the back button works as expected.
 * The category filter is set by clicking the category of a card; while it is
 * on, it shows here as a chip that clears it.
 */
export function GrammarFilterBar({
  query,
  onChange,
}: {
  query: ListGrammarItemsQuery;
  onChange: (next: Partial<ListGrammarItemsQuery>, options?: { replace?: boolean }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query.keyword ?? ''}
          onChange={(event) =>
            onChange({ keyword: event.target.value || undefined }, { replace: true })
          }
          placeholder="搜索标题、分类、讲解或例句"
          className="pr-8 pl-8"
          aria-label="关键词"
        />
        {query.keyword && (
          <button
            type="button"
            aria-label="清除关键词"
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => onChange({ keyword: undefined })}
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="类型"
        className="inline-flex items-center gap-0.5 rounded-md border p-0.5"
      >
        {KINDS.map((kind) => {
          const selected = query.kind === kind.value;
          return (
            <Button
              key={kind.label}
              type="button"
              size="sm"
              variant={selected ? 'secondary' : 'ghost'}
              aria-pressed={selected}
              className="h-7 px-2.5"
              onClick={() => onChange({ kind: kind.value })}
            >
              {kind.label}
            </Button>
          );
        })}
      </div>

      {query.category && (
        <Button variant="secondary" size="sm" onClick={() => onChange({ category: undefined })}>
          分类：{query.category}
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
