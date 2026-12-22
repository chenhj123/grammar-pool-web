import { CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';

import type { AttemptResult, ExercisePrompt } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useSubmitAttempt } from '@/features/exercises/exercise-queries';
import { errorMessage } from '@/lib/api-error';

function ReviewExercise({ exercise }: { exercise: ExercisePrompt }) {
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
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <p className="text-sm">{exercise.prompt}</p>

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
        <Button size="sm" variant="outline" onClick={submit} disabled={attempt.isPending}>
          {attempt.isPending ? '判分中…' : '作答'}
        </Button>
      </div>

      {result && (
        <div className="flex flex-col gap-1 rounded-md bg-slate-50 p-2 text-sm">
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
        </div>
      )}
    </div>
  );
}

/**
 * The practice questions of the card, to answer before rating it. Answering
 * is optional: the card can be rated without it.
 */
export function ReviewExercises({ exercises }: { exercises: ExercisePrompt[] }) {
  if (exercises.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">先练一练（可选）</p>
      {exercises.map((exercise) => (
        <ReviewExercise key={exercise.id} exercise={exercise} />
      ))}
    </div>
  );
}
