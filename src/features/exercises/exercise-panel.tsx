import { CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';

import type { AttemptResult, Exercise, ExerciseType } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { errorMessage } from '@/lib/api-error';

import { useExercises, useSubmitAttempt } from './exercise-queries';

const TYPE_LABELS: Record<ExerciseType, string> = {
  CLOZE: '填空',
  CHOICE: '单选',
  CORRECTION: '改错',
  TRANSLATION: '翻译',
};

function ExerciseRow({ exercise }: { exercise: Exercise }) {
  const attempt = useSubmitAttempt();
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<string>();

  const submit = () => {
    const given = answer.trim();
    if (!given) {
      setError('先写一个答案');
      return;
    }
    setError(undefined);
    attempt.mutate(
      { id: exercise.id, answer: given },
      {
        onSuccess: setResult,
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <Badge variant="secondary">{TYPE_LABELS[exercise.type]}</Badge>
        <p className="text-sm font-medium">{exercise.prompt}</p>
      </div>

      {exercise.type === 'CHOICE' ? (
        <RadioGroup
          value={answer}
          onValueChange={(value) => {
            setAnswer(value ?? '');
            setResult(null);
          }}
          className="gap-2"
        >
          {exercise.options.map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={option} />
              <span>{option}</span>
            </label>
          ))}
        </RadioGroup>
      ) : (
        <Input
          value={answer}
          onChange={(event) => {
            setAnswer(event.target.value);
            setResult(null);
          }}
          placeholder="写下你的答案"
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
        />
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div>
        <Button size="sm" onClick={submit} disabled={attempt.isPending}>
          {attempt.isPending ? '判分中…' : '作答'}
        </Button>
      </div>

      {result && (
        <div className="flex flex-col gap-1 rounded-md bg-slate-50 p-3 text-sm">
          <p
            className={`flex items-center gap-1.5 font-medium ${
              result.isCorrect ? 'text-emerald-700' : 'text-destructive'
            }`}
          >
            {result.isCorrect ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <XCircle className="size-4" />
            )}
            {result.isCorrect ? '答对了' : '答错了，已经记进错题本'}
          </p>
          {!result.isCorrect && (
            <p>
              正确答案：<span className="font-medium">{result.correctAnswer}</span>
            </p>
          )}
          {result.feedback && <p className="text-muted-foreground">{result.feedback}</p>}
          {result.explanation && <p className="text-muted-foreground">{result.explanation}</p>}
        </div>
      )}
    </div>
  );
}

/** The practice questions of a grammar item, and the answers to them. */
export function ExercisePanel({ grammarItemId }: { grammarItemId: string }) {
  const exercises = useExercises(grammarItemId);

  if (exercises.isPending) {
    return <p className="text-sm text-muted-foreground">加载练习题…</p>;
  }

  if (exercises.isError) {
    return <p className="text-sm text-destructive">{errorMessage(exercises.error)}</p>;
  }

  if (!exercises.data || exercises.data.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-sm text-muted-foreground">
          这个条目还没有练习题，可以让模型出几道。
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {exercises.data.map((exercise) => (
        <ExerciseRow key={exercise.id} exercise={exercise} />
      ))}
    </div>
  );
}
