import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, ChevronUp, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { EntryKind } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useSuggestGrammar } from '@/features/ai/ai-queries';
import { AiPending } from '@/features/ai/ai-pending';
import { useElapsed } from '@/features/ai/use-elapsed';
import { errorMessage, isAbortError } from '@/lib/api-error';

import { grammarFormSchema, type GrammarFormInput, type GrammarFormValues } from './grammar-schema';

const DIFFICULTIES = [
  { value: '1', label: '1 · 入门' },
  { value: '2', label: '2 · 基础' },
  { value: '3', label: '3 · 中等' },
  { value: '4', label: '4 · 较难' },
  { value: '5', label: '5 · 高级' },
];

/** The same scale, read as how well the learner knows the expression. */
const PROFICIENCIES = [
  { value: '1', label: '1 · 生疏' },
  { value: '2', label: '2 · 一般' },
  { value: '3', label: '3 · 熟悉' },
  { value: '4', label: '4 · 熟练' },
  { value: '5', label: '5 · 精通' },
];

/** What the fields of a kind are called, and what they are for. */
const KIND_COPY: Record<
  EntryKind,
  {
    titleLabel: string;
    titlePlaceholder: string;
    titleHint: string;
    categoryLabel: string;
    categoryPlaceholder: string;
    summaryLabel: string;
    summaryPlaceholder: string;
    explanationLabel: string;
    explanationPlaceholder: string;
    usageLabel: string;
    usagePlaceholder: string;
    difficultyLabel: string;
  }
> = {
  GRAMMAR: {
    titleLabel: '标题',
    titlePlaceholder: '例如：现在完成时',
    titleHint: '规则名',
    categoryLabel: '分类',
    categoryPlaceholder: '例如：时态',
    summaryLabel: '摘要',
    summaryPlaceholder: '一句话说明这个语法点是什么、什么时候用',
    explanationLabel: '讲解（Markdown）',
    explanationPlaceholder: '这个结构是什么意思、怎么构成、和哪些形式容易混。\n\n支持 Markdown。',
    usageLabel: '用法说明（Markdown，可选）',
    usagePlaceholder: '语体、时间标志、固定搭配、不要这样用。',
    difficultyLabel: '难度',
  },
  EXPRESSION: {
    titleLabel: '英文表达',
    titlePlaceholder: '例如：take ... into account',
    titleHint: '搭配或短句本身',
    categoryLabel: '分类',
    categoryPlaceholder: '例如：搭配 / 短语 / 短句 / 口语 / 写作',
    summaryLabel: '中文释义',
    summaryPlaceholder: '一句话写出这个表达的意思，例如：把……考虑在内',
    explanationLabel: '补充讲解（Markdown，可选）',
    explanationPlaceholder: '这个表达的来源、用法细节。\n\n可以留空。',
    usageLabel: '搭配说明（Markdown，可选）',
    usagePlaceholder: '语域、近义辨析、常见搭配。',
    difficultyLabel: '熟练度',
  },
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-destructive">{message}</p>;
}

/** A list of short labels, added one at a time. */
function TagInput({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  error?: string;
}) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const tag = draft.trim();
    if (!tag) return;
    if (value.includes(tag)) {
      setDraft('');
      return;
    }
    onChange([...value, tag]);
    setDraft('');
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              // The tag is added here, not by submitting the form.
              event.preventDefault();
              add();
            }
          }}
          placeholder="输入标签后回车"
          aria-label="添加标签"
        />
        <Button type="button" variant="outline" onClick={add}>
          <Plus className="size-4" />
          添加
        </Button>
      </div>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-sm"
            >
              {tag}
              <button
                type="button"
                aria-label={`删除标签 ${tag}`}
                className="text-muted-foreground hover:text-slate-900"
                onClick={() => onChange(value.filter((item) => item !== tag))}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <FieldError message={error} />
    </div>
  );
}

/**
 * A section that can be folded away. The fields inside stay mounted, so a
 * value that was typed before folding is still there.
 */
function FoldableCard({
  title,
  hint,
  open,
  onToggle,
  children,
}: {
  title: string;
  hint: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onToggle}>
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          {open ? '收起' : '展开'}
        </Button>
      </CardHeader>
      <CardContent hidden={!open} className="flex flex-col gap-4">
        {children}
      </CardContent>
    </Card>
  );
}

/**
 * The form of a grammar item. It is used both to create one and to change
 * one; the two differ only in what is sent to the API.
 */
export function GrammarForm({
  defaultValues,
  submitLabel,
  onSubmit,
  onCancel,
  busy,
  error,
  showAddToReview = false,
  allowContinue = false,
  resetToken = 0,
}: {
  defaultValues: GrammarFormValues;
  submitLabel: string;
  onSubmit: (values: GrammarFormValues, options: { continueEntry: boolean }) => void;
  onCancel: () => void;
  busy: boolean;
  error?: string;
  showAddToReview?: boolean;
  /** Whether the entry can be saved again right away, for the next one. */
  allowContinue?: boolean;
  /** Bumped by the page when a save went through, to clear the fields. */
  resetToken?: number;
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    getValues,
    reset,
    watch,
    formState: { errors },
  } = useForm<GrammarFormInput, unknown, GrammarFormValues>({
    resolver: zodResolver(grammarFormSchema),
    defaultValues,
  });

  const examples = useFieldArray({ control, name: 'examples' });
  const pitfalls = useFieldArray({ control, name: 'pitfalls' });
  const tags = watch('tags');
  const difficulty = watch('difficulty');
  const kind = watch('kind') ?? EntryKind.GRAMMAR;
  const isExpression = kind === EntryKind.EXPRESSION;
  const copy = KIND_COPY[kind];

  // The sections an expression does not need are folded away by default.
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [examplesOpen, setExamplesOpen] = useState(false);

  // Whether the next save keeps the form open for the next entry.
  const continueRef = useRef(false);

  const draft = useSuggestGrammar();
  const draftController = useRef<AbortController | null>(null);
  const draftSeconds = useElapsed(draft.isPending);

  // The page tells the form that a save went through: the fields of the
  // entry that was saved are cleared, the kind and the category stay.
  const lastResetToken = useRef(resetToken);
  useEffect(() => {
    if (resetToken === lastResetToken.current) return;
    lastResetToken.current = resetToken;
    reset({
      ...getValues(),
      title: '',
      summary: '',
      explanation: '',
      examples: [],
    });
  }, [getValues, reset, resetToken]);

  // The kind decides what the fields are called and what they mean. What
  // the learner has filled in stays.
  const changeKind = (next: EntryKind) => {
    setValue('kind', next, { shouldDirty: true, shouldValidate: true });
    const category = getValues('category');
    if (next === EntryKind.EXPRESSION && !category) {
      setValue('category', '搭配');
    }
    if (next === EntryKind.GRAMMAR && category === '搭配') {
      // The default of the other kind is not a grammar category.
      setValue('category', '');
    }
  };

  // The model drafts the item from its title. The draft is not saved: the
  // learner edits it and saves it as an item of their own.
  const generateDraft = () => {
    const title = getValues('title').trim();
    if (!title) {
      setError('title', { type: 'manual', message: '先写一个标题，再让模型来写' });
      return;
    }
    setError('title', { type: 'manual', message: undefined });

    draftController.current = new AbortController();
    draft.mutate(
      { title, kind, signal: draftController.current.signal },
      {
        onSuccess: (suggestion) => {
          reset({
            ...getValues(),
            title,
            category: suggestion.category,
            tags: suggestion.tags,
            summary: suggestion.summary,
            explanation: suggestion.explanation,
            usageNotes: suggestion.usageNotes,
            difficulty: suggestion.difficulty,
            examples: suggestion.examples.map((example) => ({
              sentence: example.sentence,
              translation: example.translation,
              note: example.note ?? '',
            })),
            pitfalls: suggestion.pitfalls.map((pitfall) => ({
              wrong: pitfall.wrong,
              correct: pitfall.correct,
              explanation: pitfall.explanation ?? '',
            })),
          });
          toast.success('草稿已经填好了，改完再保存');
        },
        onError: (cause) => {
          if (isAbortError(cause)) return;
          toast.error(errorMessage(cause));
        },
      },
    );
  };

  const submit = (values: GrammarFormValues) => {
    const continueEntry = continueRef.current;
    continueRef.current = false;
    onSubmit(values, { continueEntry });
  };

  const saveAndContinue = () => {
    continueRef.current = true;
    void handleSubmit(submit)();
  };

  return (
    <form
      onSubmit={handleSubmit(submit, () => (continueRef.current = false))}
      className="flex flex-col gap-6"
      noValidate
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">基本信息</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label>类型</Label>
            <RadioGroup
              value={kind}
              onValueChange={(value) => changeKind(value as EntryKind)}
              className="flex flex-wrap gap-4"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value={EntryKind.GRAMMAR} aria-labelledby="kind-label-grammar" />
                <span id="kind-label-grammar" className="text-sm">
                  语法点
                </span>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem
                  value={EntryKind.EXPRESSION}
                  aria-labelledby="kind-label-expression"
                />
                <span id="kind-label-expression" className="text-sm">
                  表达
                </span>
              </div>
            </RadioGroup>
            <p className="text-xs text-muted-foreground">
              {isExpression
                ? '表达：只填英文表达和中文释义就能保存，其余的可以以后再补。'
                : '语法点：标题写规则名，讲解必填。'}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="title">{copy.titleLabel}</Label>
            <Input
              id="title"
              placeholder={copy.titlePlaceholder}
              {...register('title')}
              aria-invalid={Boolean(errors.title)}
            />
            <p className="text-xs text-muted-foreground">{copy.titleHint}</p>
            <FieldError message={errors.title?.message} />
          </div>

          {showAddToReview && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generateDraft}
                  disabled={draft.isPending}
                >
                  <Sparkles className="size-4" />
                  让模型写一份草稿
                </Button>
                <span className="text-xs text-muted-foreground">
                  草稿只是省点力气，保存前请自己看一遍
                </span>
              </div>
              {draft.isPending && (
                <AiPending
                  seconds={draftSeconds}
                  label="模型正在写草稿"
                  onCancel={() => draftController.current?.abort()}
                />
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="category">{copy.categoryLabel}</Label>
              <Input
                id="category"
                placeholder={copy.categoryPlaceholder}
                {...register('category')}
                aria-invalid={Boolean(errors.category)}
              />
              <FieldError message={errors.category?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="difficulty">{copy.difficultyLabel}</Label>
              <Select
                value={String(difficulty)}
                onValueChange={(value) =>
                  setValue('difficulty', Number(value), { shouldValidate: true })
                }
              >
                <SelectTrigger id="difficulty" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(isExpression ? PROFICIENCIES : DIFFICULTIES).map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>标签</Label>
            <TagInput
              value={tags}
              onChange={(next) => setValue('tags', next, { shouldValidate: true })}
              error={errors.tags?.message}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="summary">{copy.summaryLabel}</Label>
            <Textarea
              id="summary"
              rows={2}
              placeholder={copy.summaryPlaceholder}
              {...register('summary')}
              aria-invalid={Boolean(errors.summary)}
            />
            <FieldError message={errors.summary?.message} />
          </div>
        </CardContent>
      </Card>

      {isExpression ? (
        <FoldableCard
          title="补充讲解"
          hint="可以留空"
          open={explanationOpen}
          onToggle={() => setExplanationOpen((value) => !value)}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="explanation">{copy.explanationLabel}</Label>
            <Textarea
              id="explanation"
              rows={8}
              placeholder={copy.explanationPlaceholder}
              className="font-mono text-sm"
              {...register('explanation')}
              aria-invalid={Boolean(errors.explanation)}
            />
            <FieldError message={errors.explanation?.message} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="usageNotes">{copy.usageLabel}</Label>
            <Textarea
              id="usageNotes"
              rows={5}
              placeholder={copy.usagePlaceholder}
              className="font-mono text-sm"
              {...register('usageNotes')}
              aria-invalid={Boolean(errors.usageNotes)}
            />
            <FieldError message={errors.usageNotes?.message} />
          </div>
        </FoldableCard>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">讲解</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="explanation">{copy.explanationLabel}</Label>
              <Textarea
                id="explanation"
                rows={12}
                placeholder={copy.explanationPlaceholder}
                className="font-mono text-sm"
                {...register('explanation')}
                aria-invalid={Boolean(errors.explanation)}
              />
              <FieldError message={errors.explanation?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="usageNotes">{copy.usageLabel}</Label>
              <Textarea
                id="usageNotes"
                rows={6}
                placeholder={copy.usagePlaceholder}
                className="font-mono text-sm"
                {...register('usageNotes')}
                aria-invalid={Boolean(errors.usageNotes)}
              />
              <FieldError message={errors.usageNotes?.message} />
            </div>
          </CardContent>
        </Card>
      )}

      {isExpression ? (
        <FoldableCard
          title="例句"
          hint="1~3 条就够"
          open={examplesOpen}
          onToggle={() => setExamplesOpen((value) => !value)}
        >
          {examples.fields.length === 0 && (
            <p className="text-sm text-muted-foreground">还没有例句。</p>
          )}

          {examples.fields.map((field, index) => (
            <div key={field.id} className="flex flex-col gap-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">例句 {index + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => examples.remove(index)}
                  aria-label={`删除例句 ${index + 1}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <Input placeholder="英文句子" {...register(`examples.${index}.sentence`)} />
              <FieldError message={errors.examples?.[index]?.sentence?.message} />
              <Input placeholder="中文翻译" {...register(`examples.${index}.translation`)} />
              <FieldError message={errors.examples?.[index]?.translation?.message} />
              <Input placeholder="备注（可选）" {...register(`examples.${index}.note`)} />
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={() => examples.append({ sentence: '', translation: '', note: '' })}
          >
            <Plus className="size-4" />
            添加例句
          </Button>
        </FoldableCard>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">例句</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {examples.fields.length === 0 && (
              <p className="text-sm text-muted-foreground">还没有例句。</p>
            )}

            {examples.fields.map((field, index) => (
              <div key={field.id} className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">例句 {index + 1}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => examples.remove(index)}
                    aria-label={`删除例句 ${index + 1}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <Input placeholder="英文句子" {...register(`examples.${index}.sentence`)} />
                <FieldError message={errors.examples?.[index]?.sentence?.message} />
                <Input placeholder="中文翻译" {...register(`examples.${index}.translation`)} />
                <FieldError message={errors.examples?.[index]?.translation?.message} />
                <Input placeholder="备注（可选）" {...register(`examples.${index}.note`)} />
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              onClick={() => examples.append({ sentence: '', translation: '', note: '' })}
            >
              <Plus className="size-4" />
              添加例句
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">易错点</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {pitfalls.fields.length === 0 && (
            <p className="text-sm text-muted-foreground">还没有易错点。</p>
          )}

          {pitfalls.fields.map((field, index) => (
            <div key={field.id} className="flex flex-col gap-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">易错点 {index + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => pitfalls.remove(index)}
                  aria-label={`删除易错点 ${index + 1}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <Input placeholder="常见的错误写法" {...register(`pitfalls.${index}.wrong`)} />
              <FieldError message={errors.pitfalls?.[index]?.wrong?.message} />
              <Input placeholder="正确的写法" {...register(`pitfalls.${index}.correct`)} />
              <FieldError message={errors.pitfalls?.[index]?.correct?.message} />
              <Textarea
                rows={2}
                placeholder="为什么会错（可选）"
                {...register(`pitfalls.${index}.explanation`)}
              />
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={() => pitfalls.append({ wrong: '', correct: '', explanation: '' })}
          >
            <Plus className="size-4" />
            添加易错点
          </Button>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        {showAddToReview && (
          <div className="flex items-center gap-2">
            <Checkbox
              id="add-to-review"
              checked={watch('addToReview')}
              onCheckedChange={(checked) =>
                setValue('addToReview', checked === true, { shouldDirty: true })
              }
            />
            <Label htmlFor="add-to-review" className="text-sm">
              保存后立即加入复习计划
            </Label>
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            取消
          </Button>
          {allowContinue && isExpression && (
            <Button type="button" variant="outline" onClick={saveAndContinue} disabled={busy}>
              保存并继续录入
            </Button>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? '保存中…' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
