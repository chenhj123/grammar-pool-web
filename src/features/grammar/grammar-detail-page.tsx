import { BookPlus, Pencil, Plus, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { EntryKind } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-context';
import { ExerciseSuggestions, SentenceCheck } from '@/features/ai/ai-panels';
import { ExercisePanel } from '@/features/exercises/exercise-panel';
import { useEnrollCard, useRemoveCard, useResetCard } from '@/features/review/review-queries';
import { errorMessage } from '@/lib/api-error';
import { formatDateTime, formatRelative } from '@/lib/datetime';

import { useCreateGrammarItem, useDeleteGrammarItem, useGrammarItem } from './grammar-queries';
import { Markdown } from './markdown';
import {
  CardStatusBadge,
  DifficultyBadge,
  KindBadge,
  ProficiencyBadge,
  SourceBadge,
} from './parts';

export function GrammarDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { timezone } = useAuth();
  const item = useGrammarItem(id);
  const removeItem = useDeleteGrammarItem();
  const createExpression = useCreateGrammarItem();
  const enroll = useEnrollCard();
  const removeCard = useRemoveCard();
  const resetCard = useResetCard();
  const [actionError, setActionError] = useState<string>();

  if (item.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (item.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-destructive">{errorMessage(item.error)}</p>
        <Button variant="outline" render={<Link to="/grammar" />} className="w-fit">
          返回条目列表
        </Button>
      </div>
    );
  }

  const grammar = item.data;
  const card = grammar.reviewCard;
  const isExpression = grammar.kind === EntryKind.EXPRESSION;

  const report = (cause: unknown) => setActionError(errorMessage(cause));

  /**
   * Turns an example into an entry of its own, so that the example can be
   * learned as the expression it is.
   */
  const createFromExample = (example: {
    sentence: string;
    translation: string;
    note: string | null;
  }) => {
    createExpression.mutate(
      {
        kind: EntryKind.EXPRESSION,
        title: example.sentence,
        category: grammar.category,
        tags: grammar.tags,
        summary: example.translation,
        explanation: '',
        usageNotes: '',
        difficulty: grammar.difficulty,
        examples: [
          {
            sentence: example.sentence,
            translation: example.translation,
            note: example.note ?? undefined,
          },
        ],
        pitfalls: [],
        source: 'MANUAL',
        addToReview: true,
      },
      {
        onSuccess: (created) => {
          toast.success('表达条目已创建');
          navigate(`/grammar/${created.id}`);
        },
        onError: report,
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{grammar.title}</h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <KindBadge kind={grammar.kind} />
            <span className="rounded-md border px-2 py-0.5 text-xs text-slate-600">
              {grammar.category}
            </span>
            {isExpression ? (
              <ProficiencyBadge proficiency={grammar.difficulty} />
            ) : (
              <DifficultyBadge difficulty={grammar.difficulty} />
            )}
            <SourceBadge source={grammar.source} />
            {card && <CardStatusBadge status={card.status} />}
          </div>
          {grammar.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {grammar.tags.map((tag) => (
                <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" render={<Link to={`/grammar/${grammar.id}/edit`} />}>
            <Pencil className="size-4" />
            编辑
          </Button>

          {card ? (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={resetCard.isPending}
                onClick={() =>
                  resetCard.mutate(card.id, {
                    onSuccess: () => toast.success('已从头开始'),
                    onError: report,
                  })
                }
              >
                <RotateCcw className="size-4" />
                从头开始
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={removeCard.isPending}
                onClick={() =>
                  removeCard.mutate(card.id, {
                    onSuccess: () => toast.success('已移出复习计划'),
                    onError: report,
                  })
                }
              >
                <XCircle className="size-4" />
                移出复习计划
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={enroll.isPending}
              onClick={() =>
                enroll.mutate(grammar.id, {
                  onSuccess: () => toast.success('已加入复习计划'),
                  onError: report,
                })
              }
            >
              <BookPlus className="size-4" />
              加入复习计划
            </Button>
          )}

          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button variant="ghost" size="sm" className="text-destructive">
                  <Trash2 className="size-4" />
                  删除
                </Button>
              }
            />
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>删除这个条目？</AlertDialogTitle>
                <AlertDialogDescription>
                  条目和它的复习卡片会被删除，复习历史会保留。这一步不能撤销。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-white hover:bg-destructive/90"
                  onClick={() =>
                    removeItem.mutate(grammar.id, {
                      onSuccess: () => {
                        toast.success('条目已删除');
                        navigate('/grammar');
                      },
                      onError: report,
                    })
                  }
                >
                  删除
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      {card && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="text-muted-foreground">
              下次复习：{formatDateTime(card.nextReviewAt, timezone)}
            </span>
            <span className="text-muted-foreground">
              距离现在：{formatRelative(card.nextReviewAt, timezone)}
            </span>
            <span className="text-muted-foreground">阶梯：第 {card.stage} 级</span>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isExpression ? '中文释义' : '摘要'}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed">{grammar.summary}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isExpression ? '补充讲解' : '讲解'}</CardTitle>
        </CardHeader>
        <CardContent>
          <Markdown>{grammar.explanation}</Markdown>
        </CardContent>
      </Card>

      {grammar.usageNotes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{isExpression ? '搭配说明' : '用法说明'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Markdown>{grammar.usageNotes}</Markdown>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">例句</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {grammar.examples.length === 0 && (
            <p className="text-sm text-muted-foreground">还没有例句。</p>
          )}
          {grammar.examples.map((example) => (
            <div key={example.id} className="flex flex-col gap-1 border-l-2 border-slate-200 pl-3">
              <p className="font-medium">{example.sentence}</p>
              <p className="text-sm text-muted-foreground">{example.translation}</p>
              {example.note && <p className="text-xs text-muted-foreground/80">{example.note}</p>}
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={createExpression.isPending}
                  onClick={() => createFromExample(example)}
                >
                  <Plus className="size-4" />
                  创建表达条目
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">练习题</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ExercisePanel grammarItemId={grammar.id} />
          <ExerciseSuggestions grammarItemId={grammar.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">造句</CardTitle>
        </CardHeader>
        <CardContent>
          <SentenceCheck grammarItemId={grammar.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">易错点</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {grammar.pitfalls.length === 0 && (
            <p className="text-sm text-muted-foreground">还没有易错点。</p>
          )}
          {grammar.pitfalls.map((pitfall) => (
            <div key={pitfall.id} className="flex flex-col gap-1">
              <p className="text-destructive line-through">{pitfall.wrong}</p>
              <p className="font-medium">{pitfall.correct}</p>
              {pitfall.explanation && (
                <p className="text-sm text-muted-foreground">{pitfall.explanation}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        创建于 {formatDateTime(grammar.createdAt, timezone)} · 更新于{' '}
        {formatDateTime(grammar.updatedAt, timezone)}
      </p>
    </div>
  );
}
