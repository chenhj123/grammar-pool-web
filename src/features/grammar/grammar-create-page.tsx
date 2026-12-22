import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { errorMessage } from '@/lib/api-error';

import { GrammarForm } from './grammar-form';
import type { GrammarFormValues } from './grammar-schema';
import { useCreateGrammarItem } from './grammar-queries';

const emptyForm: GrammarFormValues = {
  title: '',
  category: '',
  tags: [],
  summary: '',
  explanation: '',
  usageNotes: '',
  difficulty: 3,
  examples: [],
  pitfalls: [],
  addToReview: true,
};

export function GrammarCreatePage() {
  const navigate = useNavigate();
  const create = useCreateGrammarItem();
  const [error, setError] = useState<string>();

  const onSubmit = (values: GrammarFormValues) => {
    setError(undefined);
    create.mutate(
      {
        title: values.title,
        category: values.category,
        tags: values.tags,
        summary: values.summary,
        explanation: values.explanation,
        usageNotes: values.usageNotes,
        difficulty: values.difficulty,
        examples: values.examples.map((example) => ({
          sentence: example.sentence,
          translation: example.translation,
          // An empty note is left out, so that it stays empty rather than
          // becoming a string of nothing.
          note: example.note?.trim() || undefined,
        })),
        pitfalls: values.pitfalls.map((pitfall) => ({
          wrong: pitfall.wrong,
          correct: pitfall.correct,
          explanation: pitfall.explanation?.trim() || undefined,
        })),
        source: 'MANUAL',
        addToReview: values.addToReview,
      },
      {
        onSuccess: (item) => {
          toast.success('条目已保存');
          navigate(`/grammar/${item.id}`);
        },
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">新建语法条目</h1>
        <p className="text-sm text-muted-foreground">
          讲解和用法说明用 Markdown 写，保存后可以随时改。
        </p>
      </div>

      <GrammarForm
        defaultValues={emptyForm}
        submitLabel="保存"
        showAddToReview
        busy={create.isPending}
        error={error}
        onSubmit={onSubmit}
        onCancel={() => navigate('/grammar')}
      />
    </div>
  );
}
