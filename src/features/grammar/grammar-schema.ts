import { z } from 'zod';

import { EntryKind } from '@/api/types';

const exampleSchema = z.object({
  sentence: z.string().trim().min(1, '例句不能为空').max(2000),
  translation: z.string().trim().min(1, '翻译不能为空').max(2000),
  note: z.string().trim().max(1000, '备注太长了').optional(),
});

const pitfallSchema = z.object({
  wrong: z.string().trim().min(1, '错误的句子不能为空').max(2000),
  correct: z.string().trim().min(1, '正确的句子不能为空').max(2000),
  explanation: z.string().trim().max(2000, '讲解太长了').optional(),
});

/**
 * The rules of the form. They mirror the schema the API validates the body
 * with, so that the form refuses what the API would refuse anyway.
 */
export const grammarFormSchema = z
  .object({
    kind: z.enum([EntryKind.GRAMMAR, EntryKind.EXPRESSION]).default(EntryKind.GRAMMAR),
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题太长了'),
    category: z.string().trim().min(1, '分类不能为空').max(80, '分类太长了'),
    tags: z.array(z.string().trim().min(1).max(40, '标签太长了')).max(20, '标签最多 20 个'),
    summary: z.string().trim().min(1, '摘要不能为空').max(500, '摘要太长了'),
    explanation: z.string().trim().max(50_000),
    usageNotes: z.string().trim().max(50_000),
    difficulty: z.number().int().min(1).max(5),
    examples: z.array(exampleSchema).max(30, '例句最多 30 条'),
    pitfalls: z.array(pitfallSchema).max(30, '易错点最多 30 条'),
    addToReview: z.boolean(),
  })
  .superRefine((values, ctx) => {
    // The explanation is the point of a grammar point, so it is required
    // there. An expression is worth saving with only its English and its
    // Chinese, so there the explanation is optional.
    if (values.kind === EntryKind.GRAMMAR && !values.explanation) {
      ctx.addIssue({
        code: 'custom',
        path: ['explanation'],
        message: '讲解不能为空',
      });
    }
  });

export type GrammarFormValues = z.infer<typeof grammarFormSchema>;

/**
 * What the form holds before the schema has read it. The kind may be missing
 * here: the schema gives it its default.
 */
export type GrammarFormInput = z.input<typeof grammarFormSchema>;
