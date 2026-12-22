import { CheckCircle2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import type { Mistake } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api-error';
import { formatDateTime } from '@/lib/datetime';
import { useAuth } from '@/features/auth/auth-context';

import {
  useDeleteMistake,
  useMistakes,
  useResolveMistake,
  useUpdateMistakeNote,
  type MistakeStatus,
} from './mistake-queries';

const STATUSES: { value: MistakeStatus; label: string }[] = [
  { value: 'open', label: '未掌握' },
  { value: 'resolved', label: '已掌握' },
  { value: 'all', label: '全部' },
];

function MistakeCard({ mistake }: { mistake: Mistake }) {
  const { timezone } = useAuth();
  const updateNote = useUpdateMistakeNote();
  const resolve = useResolveMistake();
  const remove = useDeleteMistake();
  const [note, setNote] = useState(mistake.note ?? '');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();

  const saveNote = () => {
    setError(undefined);
    updateNote.mutate(
      { id: mistake.id, note: note.trim() ? note.trim() : null },
      {
        onSuccess: () => {
          setEditing(false);
          toast.success('备注已保存');
        },
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <Link
              to={`/grammar/${mistake.grammarItemId}`}
              className="text-sm font-medium underline-offset-4 hover:underline"
            >
              {mistake.grammarItemTitle}
            </Link>
            <p className="text-sm">{mistake.exercise.prompt}</p>
          </div>
          {mistake.resolvedAt && (
            <span className="text-xs text-muted-foreground">
              {formatDateTime(mistake.resolvedAt, timezone)} 已掌握
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1 rounded-md bg-slate-50 p-3 text-sm">
          <p className="text-destructive">你的答案：{mistake.wrongAnswer}</p>
          <p>
            正确答案：<span className="font-medium">{mistake.exercise.answer}</span>
          </p>
          {mistake.exercise.explanation && (
            <p className="text-muted-foreground">{mistake.exercise.explanation}</p>
          )}
        </div>

        {editing ? (
          <div className="flex flex-col gap-2">
            <Textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="写下自己当时为什么错"
              autoFocus
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button size="sm" onClick={saveNote} disabled={updateNote.isPending}>
                {updateNote.isPending ? '保存中…' : '保存备注'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setNote(mistake.note ?? '');
                  setEditing(false);
                }}
              >
                取消
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {mistake.note ? `备注：${mistake.note}` : '还没有备注'}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                {mistake.note ? '改备注' : '写备注'}
              </Button>
              {!mistake.resolvedAt && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={resolve.isPending}
                  onClick={() =>
                    resolve.mutate(mistake.id, {
                      onSuccess: () => toast.success('已标记为掌握'),
                      onError: (cause) => toast.error(errorMessage(cause)),
                    })
                  }
                >
                  <CheckCircle2 className="size-4" />
                  标记已掌握
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(mistake.id, {
                    onSuccess: () => toast.success('已删除'),
                    onError: (cause) => toast.error(errorMessage(cause)),
                  })
                }
              >
                <Trash2 className="size-4" />
                删除
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function MistakeListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = (searchParams.get('status') ?? 'open') as MistakeStatus;
  const page = Number(searchParams.get('page')) || 1;
  const mistakes = useMistakes(status, page);

  const setStatus = (next: MistakeStatus) => {
    const params = new URLSearchParams(searchParams);
    params.set('status', next);
    params.delete('page');
    setSearchParams(params);
  };

  const setPage = (next: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(next));
    setSearchParams(params);
  };

  const totalPages = mistakes.data?.totalPages ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">错题本</h1>
        <p className="text-sm text-muted-foreground">
          {mistakes.data ? `共 ${mistakes.data.total} 条` : '加载中…'}
        </p>
      </div>

      <Tabs value={status} onValueChange={(value) => setStatus((value ?? 'open') as MistakeStatus)}>
        <TabsList>
          {STATUSES.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {STATUSES.map((item) => (
          <TabsContent key={item.value} value={item.value}>
            {mistakes.isPending ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-32 w-full" />
                ))}
              </div>
            ) : mistakes.isError ? (
              <p className="text-sm text-destructive">{errorMessage(mistakes.error)}</p>
            ) : mistakes.data.items.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  {item.value === 'open' ? '没有还没掌握的错题' : '这里还没有记录'}
                </CardContent>
              </Card>
            ) : (
              <div className="flex flex-col gap-3">
                {mistakes.data.items.map((mistake) => (
                  <MistakeCard key={mistake.id} mistake={mistake} />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-muted-foreground">
            第 {page} / {totalPages} 页
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
