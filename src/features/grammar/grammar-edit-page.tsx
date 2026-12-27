import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import type { GrammarItem } from '@/api/types';
import { errorMessage } from '@/lib/api-error';

import { GrammarForm } from './grammar-form';
import type { GrammarFormValues } from './grammar-schema';
import { useGrammarItem, useUpdateGrammarItem } from './grammar-queries';

/** The item as the form holds it: the empty strings of the API become ''. */
function toFormValues(item: GrammarItem): GrammarFormValues {
  return {
    kind: item.kind,
    title: item.title,
    category: item.category,
    tags: item.tags,
    summary: item.summary,
    explanation: item.explanation,
    usageNotes: item.usageNotes,
    difficulty: item.difficulty,
    examples: item.examples.map((example) => ({
      sentence: example.sentence,
      translation: example.translation,
      note: example.note ?? '',
    })),
    pitfalls: item.pitfalls.map((pitfall) => ({
      wrong: pitfall.wrong,
      correct: pitfall.correct,
      explanation: pitfall.explanation ?? '',
    })),
    addToReview: true,
  };
}

export function GrammarEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const item = useGrammarItem(id);
  const update = useUpdateGrammarItem();
  const [error, setError] = useState<string>();

  const onSubmit = (values: GrammarFormValues) => {
    setError(undefined);
    update.mutate(
      {
        id,
        input: {
          kind: values.kind,
          title: values.title,
          category: values.category,
          tags: values.tags,
          summary: values.summary,
          explanation: values.explanation,
          usageNotes: values.usageNotes,
          difficulty: values.difficulty,
          // The two lists are replaced as a whole when they are sent, so
          // they are sent complete.
          examples: values.examples.map((example) => ({
            sentence: example.sentence,
            translation: example.translation,
            note: example.note?.trim() || undefined,
          })),
          pitfalls: values.pitfalls.map((pitfall) => ({
            wrong: pitfall.wrong,
            correct: pitfall.correct,
            explanation: pitfall.explanation?.trim() || undefined,
          })),
        },
      },
      {
        onSuccess: (updated) => {
          toast.success('已保存');
          navigate(`/grammar/${updated.id}`);
        },
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  if (item.isPending) {
    return <p className="text-sm text-muted-foreground">加载中…</p>;
  }

  if (item.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-destructive">{errorMessage(item.error)}</p>
        <button
          type="button"
          className="text-sm text-primary underline underline-offset-4"
          onClick={() => navigate('/grammar')}
        >
          返回条目列表
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">编辑条目</h1>
        <p className="text-sm text-muted-foreground">{item.data.title}</p>
      </div>

      <GrammarForm
        defaultValues={toFormValues(item.data)}
        submitLabel="保存修改"
        busy={update.isPending}
        error={error}
        onSubmit={onSubmit}
        onCancel={() => navigate(`/grammar/${id}`)}
      />
    </div>
  );
}
