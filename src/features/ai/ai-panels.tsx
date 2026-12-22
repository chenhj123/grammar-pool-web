import { Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import type { ExerciseDraft } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useCreateExercises } from '@/features/exercises/exercise-queries';
import { errorMessage, isAbortError } from '@/lib/api-error';

import { useCheckSentence, useSuggestExercises } from './ai-queries';
import { AiPending } from './ai-pending';
import { useElapsed } from './use-elapsed';

const TYPE_LABELS = {
  CLOZE: '填空',
  CHOICE: '单选',
  CORRECTION: '改错',
  TRANSLATION: '翻译',
} as const;

/**
 * Asks the model for practice questions for an item. The drafts are shown
 * first and are saved only when the learner says so.
 */
export function ExerciseSuggestions({ grammarItemId }: { grammarItemId: string }) {
  const suggest = useSuggestExercises();
  const save = useCreateExercises();
  const controller = useRef<AbortController | null>(null);
  const seconds = useElapsed(suggest.isPending);
  const [drafts, setDrafts] = useState<ExerciseDraft[]>([]);

  const request = () => {
    controller.current = new AbortController();
    suggest.mutate(
      { grammarItemId, count: 5, signal: controller.current.signal },
      {
        onSuccess: (result) => {
          setDrafts(result);
          if (result.length === 0) {
            toast.error('模型没有给出可用的题目，换个说法再试试');
          }
        },
        onError: (cause) => {
          if (isAbortError(cause)) return;
          toast.error(errorMessage(cause));
        },
      },
    );
  };

  const store = () => {
    save.mutate(
      { grammarItemId, exercises: drafts },
      {
        onSuccess: (saved) => {
          toast.success(`已保存 ${saved.length} 道题`);
          setDrafts([]);
        },
        onError: (cause) => toast.error(errorMessage(cause)),
      },
    );
  };

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={request}
            disabled={suggest.isPending || save.isPending}
          >
            <Sparkles className="size-4" />
            让模型出题
          </Button>
          {drafts.length > 0 && (
            <Button size="sm" onClick={store} disabled={save.isPending}>
              保存这 {drafts.length} 道题
            </Button>
          )}
        </div>

        {suggest.isPending && (
          <AiPending
            seconds={seconds}
            label="模型正在出题"
            onCancel={() => controller.current?.abort()}
          />
        )}

        {drafts.length > 0 && (
          <div className="flex flex-col gap-2">
            {drafts.map((draft, index) => (
              <div key={`${draft.prompt}-${index}`} className="rounded-md border p-3 text-sm">
                <p className="font-medium">
                  <span className="mr-2 text-xs text-muted-foreground">
                    {TYPE_LABELS[draft.type]}
                  </span>
                  {draft.prompt}
                </p>
                {draft.options.length > 0 && (
                  <p className="mt-1 text-muted-foreground">{draft.options.join(' / ')}</p>
                )}
                <p className="mt-1 text-muted-foreground">答案：{draft.answer}</p>
                {draft.explanation && (
                  <p className="mt-1 text-muted-foreground">{draft.explanation}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Judges a sentence the learner wrote to use the grammar point.
 */
export function SentenceCheck({ grammarItemId }: { grammarItemId: string }) {
  const check = useCheckSentence();
  const controller = useRef<AbortController | null>(null);
  const seconds = useElapsed(check.isPending);
  const [sentence, setSentence] = useState('');
  const [result, setResult] = useState<{
    isCorrect: boolean;
    feedback: string;
    correctedAnswer: string | null;
  } | null>(null);
  const [error, setError] = useState<string>();

  const submit = () => {
    const given = sentence.trim();
    if (!given) {
      setError('先写一个句子');
      return;
    }
    setError(undefined);
    setResult(null);
    controller.current = new AbortController();
    check.mutate(
      { grammarItemId, sentence: given, signal: controller.current.signal },
      {
        onSuccess: setResult,
        onError: (cause) => {
          if (isAbortError(cause)) return;
          setError(errorMessage(cause));
        },
      },
    );
  };

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">用这个语法点造个句子</p>
          <Textarea
            rows={2}
            value={sentence}
            onChange={(event) => {
              setSentence(event.target.value);
              setResult(null);
            }}
            placeholder="写下你想练的句子"
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <div>
          <Button size="sm" onClick={submit} disabled={check.isPending}>
            {check.isPending ? '批改中…' : '让模型改一改'}
          </Button>
        </div>

        {check.isPending && (
          <AiPending
            seconds={seconds}
            label="模型正在批改"
            onCancel={() => controller.current?.abort()}
          />
        )}

        {result && (
          <div className="flex flex-col gap-1 rounded-md bg-slate-50 p-3 text-sm">
            <p
              className={
                result.isCorrect ? 'font-medium text-emerald-700' : 'font-medium text-destructive'
              }
            >
              {result.isCorrect ? '这个句子用对了' : '这个句子有问题'}
            </p>
            <p className="text-muted-foreground">{result.feedback}</p>
            {result.correctedAnswer && (
              <p>
                更好的写法：<span className="font-medium">{result.correctedAnswer}</span>
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
