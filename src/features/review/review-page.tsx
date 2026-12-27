import { CheckCircle2, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { EntryKind, type ReviewOutcome, type ReviewRating } from '@/api/types';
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
import { useAuth } from '@/features/auth/auth-context';
import { ApiError, errorMessage } from '@/lib/api-error';
import { formatDateTime, formatInterval } from '@/lib/datetime';

import { ReviewCard } from './review-card';
import { useReviewQueue, useSubmitReview } from './review-queries';

const RATINGS: { rating: ReviewRating; label: string; hint: string; key: string }[] = [
  { rating: 'FORGOT', label: '忘了', hint: '回到第一级，5 分钟后再来', key: '1' },
  { rating: 'HARD', label: '模糊', hint: '留在当前级，间隔不变', key: '2' },
  { rating: 'GOOD', label: '记得', hint: '升一级', key: '3' },
  { rating: 'EASY', label: '熟练', hint: '升两级', key: '4' },
];

/** What is reviewed: everything, only the grammar points, or only the expressions. */
const SCOPES: { value: 'ALL' | EntryKind; label: string }[] = [
  { value: 'ALL', label: '全部' },
  { value: EntryKind.GRAMMAR, label: '语法点' },
  { value: EntryKind.EXPRESSION, label: '表达' },
];

export function ReviewPage() {
  const { timezone } = useAuth();
  const [scope, setScope] = useState<'ALL' | EntryKind>('ALL');
  const kind = scope === 'ALL' ? undefined : scope;
  const queue = useReviewQueue(20, kind);
  const submit = useSubmitReview();

  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [outcome, setOutcome] = useState<ReviewOutcome | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The moment the card was shown, so that the time spent on it can be sent.
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
  }, [cursor]);

  const items = queue.data?.items ?? [];
  const current = items[cursor];
  const meta = queue.data?.meta;
  const finished = cursor >= items.length;

  const start = useCallback(() => {
    setCursor(0);
    setRevealed(false);
    setOutcome(null);
    setNotice(null);
    shownAt.current = Date.now();
  }, []);

  // Another scope means another queue: the session starts over.
  const changeScope = (value: string | null) => {
    setScope(value === 'GRAMMAR' || value === 'EXPRESSION' ? value : 'ALL');
    start();
  };

  const rate = useCallback(
    (rating: ReviewRating) => {
      if (!current || outcome) return;
      setNotice(null);
      submit.mutate(
        {
          cardId: current.card.id,
          rating,
          // The stage the queue showed: the API refuses a submission that
          // does not match the card's current stage.
          stage: current.card.stage,
          durationMs: Date.now() - shownAt.current,
        },
        {
          onSuccess: (result) => {
            setOutcome(result.outcome);
          },
          onError: (cause) => {
            if (cause instanceof ApiError && cause.code === 'CARD_STAGE_CHANGED') {
              // The card was reviewed elsewhere, or by another tab. The
              // queue is fetched again so that the session starts over.
              setNotice('这张卡片已经复习过了，队列已刷新');
              void queue.refetch();
              setCursor(0);
              setRevealed(false);
              setOutcome(null);
              shownAt.current = Date.now();
              return;
            }
            setNotice(errorMessage(cause));
          },
        },
      );
    },
    [current, outcome, queue, submit],
  );

  // The number keys rate the card that is on screen.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (!revealed || outcome || !current) {
        if (!revealed && !outcome && current && (event.key === ' ' || event.key === 'Enter')) {
          event.preventDefault();
          setRevealed(true);
        }
        return;
      }

      const choice = RATINGS.find((item) => item.key === event.key);
      if (choice) {
        event.preventDefault();
        rate(choice.rating);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, outcome, rate, revealed]);

  if (queue.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (queue.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-destructive">{errorMessage(queue.error)}</p>
        <Button variant="outline" className="w-fit" onClick={() => void queue.refetch()}>
          重试
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">复习</h1>
          <p className="text-sm text-muted-foreground">
            {finished ? '本轮结束' : `第 ${cursor + 1} / ${items.length} 张`}
            {meta && meta.newCount > 0 && (
              <>
                {' · '}
                今天已经学了 {meta.newStartedToday} / {meta.dailyNewLimit} 张新卡
              </>
            )}
          </p>
        </div>
        {meta && meta.newCardsDeferred > 0 && (
          <p className="text-xs text-muted-foreground">
            还有 {meta.newCardsDeferred} 张新卡被每日上限挡着，明天再来
          </p>
        )}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">复习范围</span>
          <Select value={scope} onValueChange={changeScope}>
            <SelectTrigger size="sm" className="w-28" aria-label="复习范围">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCOPES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {notice && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{notice}</p>
      )}

      {current ? (
        <>
          <ReviewCard
            item={current}
            revealed={revealed}
            onReveal={() => {
              setRevealed(true);
              shownAt.current = Date.now();
            }}
          />

          {outcome ? (
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium">
                    {outcome.mastered
                      ? '已掌握，这张卡片不再进入队列'
                      : `下次复习：${formatInterval(outcome.intervalMinutes)}后`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(outcome.nextReviewAt, timezone)}
                    {outcome.lapsed && ' · 间隔已经重置'}
                  </p>
                </div>
                <Button
                  onClick={() => {
                    setCursor((value) => value + 1);
                    setRevealed(false);
                    setOutcome(null);
                    shownAt.current = Date.now();
                  }}
                >
                  <CheckCircle2 className="size-4" />
                  下一张
                </Button>
              </CardContent>
            </Card>
          ) : (
            revealed && (
              <div className="grid gap-2 sm:grid-cols-4">
                {RATINGS.map((item) => (
                  <button
                    key={item.rating}
                    type="button"
                    disabled={submit.isPending}
                    onClick={() => rate(item.rating)}
                    className="flex flex-col items-center gap-1 rounded-lg border bg-white px-3 py-3 text-center transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span className="text-sm font-medium">
                      {item.label}
                      <kbd className="ml-1.5 rounded border px-1 text-xs text-muted-foreground">
                        {item.key}
                      </kbd>
                    </span>
                    <span className="text-xs text-muted-foreground">{item.hint}</span>
                  </button>
                ))}
              </div>
            )
          )}
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">这一轮复习完了</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {meta
                ? scope === EntryKind.EXPRESSION
                  ? `现在到期 ${meta.dueCount} 张表达，还有 ${meta.newCount} 张新卡没有学过。`
                  : scope === EntryKind.GRAMMAR
                    ? `现在到期 ${meta.dueCount} 张语法点，还有 ${meta.newCount} 张新卡没有学过。`
                    : `现在到期 ${meta.dueCount} 张，还有 ${meta.newCount} 张新卡没有学过。`
                : scope === EntryKind.EXPRESSION
                  ? '休息一下，记住的表达会在该复习的时候回来。'
                  : '休息一下，记住的语法点会在该复习的时候回来。'}
            </p>
            <div className="flex gap-2">
              <Button onClick={() => void queue.refetch().then(start)}>
                <RotateCcw className="size-4" />
                再来一轮
              </Button>
              <Button variant="outline" render={<Link to="/grammar" />}>
                去语法条目
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
