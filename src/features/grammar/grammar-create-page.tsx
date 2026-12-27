import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { EntryKind } from '@/api/types';
import { errorMessage } from '@/lib/api-error';

import { GrammarForm } from './grammar-form';
import type { GrammarFormValues } from './grammar-schema';
import { useCreateGrammarItem } from './grammar-queries';

const emptyForm: GrammarFormValues = {
  kind: EntryKind.GRAMMAR,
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
  // Bumped after a save, so that the form can clear what was saved.
  const [savedCount, setSavedCount] = useState(0);

  const onSubmit = (values: GrammarFormValues, options: { continueEntry: boolean }) => {
    setError(undefined);
    create.mutate(
      {
        kind: values.kind,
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
          if (options.continueEntry) {
            // The entry is saved, the form stays open for the next one.
            setSavedCount((count) => count + 1);
            toast.success('条目已保存，可以继续录入下一条');
            return;
          }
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
        <h1 className="text-xl font-semibold tracking-tight">新建条目</h1>
        <p className="text-sm text-muted-foreground">
          语法点和表达都在这里录入，讲解和用法说明用 Markdown 写，保存后可以随时改。
        </p>
      </div>

      <GrammarForm
        defaultValues={emptyForm}
        submitLabel="保存"
        showAddToReview
        allowContinue
        resetToken={savedCount}
        busy={create.isPending}
        error={error}
        onSubmit={onSubmit}
        onCancel={() => navigate('/grammar')}
      />
    </div>
  );
}
