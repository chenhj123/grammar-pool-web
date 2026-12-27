import { Eye } from 'lucide-react';

import { EntryKind, type ReviewQueueItem } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Markdown } from '@/features/grammar/markdown';
import { DifficultyBadge, ProficiencyBadge } from '@/features/grammar/parts';

import { ReviewExercises } from './review-exercises';

/**
 * One card of the session. The front shows the grammar point and nothing
 * else; the back shows everything the learner recalls it against. An
 * expression is the other way round: the front shows the Chinese, and the
 * English is what the learner has to say.
 */
export function ReviewCard({
  item,
  revealed,
  onReveal,
}: {
  item: ReviewQueueItem;
  revealed: boolean;
  onReveal: () => void;
}) {
  const grammar = item.grammarItem;
  const isExpression = grammar.kind === EntryKind.EXPRESSION;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.isNew && <Badge variant="secondary">新卡</Badge>}
          <span className="rounded-md border px-2 py-0.5 text-xs text-slate-600">
            {grammar.category}
          </span>
          {isExpression ? (
            <ProficiencyBadge proficiency={grammar.difficulty} />
          ) : (
            <DifficultyBadge difficulty={grammar.difficulty} />
          )}
          {grammar.tags.map((tag) => (
            <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              {tag}
            </span>
          ))}
        </div>

        {isExpression ? (
          <>
            <h2 className="text-2xl font-semibold tracking-tight">{grammar.summary}</h2>
            <p className="text-sm text-muted-foreground">根据中文说出英文</p>
          </>
        ) : (
          <h2 className="text-2xl font-semibold tracking-tight">{grammar.title}</h2>
        )}

        {!revealed ? (
          <Button onClick={onReveal} className="w-fit">
            <Eye className="size-4" />
            显示答案
          </Button>
        ) : (
          <div className="flex flex-col gap-4">
            {isExpression && (
              <p className="text-lg font-semibold tracking-tight">{grammar.title}</p>
            )}

            {grammar.summary && <p className="text-sm text-muted-foreground">{grammar.summary}</p>}

            <Markdown>{grammar.explanation}</Markdown>

            {grammar.usageNotes && <Markdown>{grammar.usageNotes}</Markdown>}

            {grammar.examples.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">例句</h3>
                {grammar.examples.map((example) => (
                  <div key={example.id} className="border-l-2 border-slate-200 pl-3">
                    <p className="text-sm font-medium">{example.sentence}</p>
                    <p className="text-sm text-muted-foreground">{example.translation}</p>
                    {example.note && (
                      <p className="text-xs text-muted-foreground/80">{example.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {grammar.pitfalls.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">易错点</h3>
                {grammar.pitfalls.map((pitfall) => (
                  <div key={pitfall.id}>
                    <p className="text-sm text-destructive line-through">{pitfall.wrong}</p>
                    <p className="text-sm font-medium">{pitfall.correct}</p>
                    {pitfall.explanation && (
                      <p className="text-sm text-muted-foreground">{pitfall.explanation}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <ReviewExercises exercises={item.exercises} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
