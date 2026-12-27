import { CardStatus, EntryKind, type GrammarSource } from '@/api/types';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const SOURCE_LABELS: Record<GrammarSource, string> = {
  MANUAL: '手动录入',
  AI_ASSISTED: 'AI 辅助',
};

export function SourceBadge({ source }: { source: GrammarSource }) {
  return <Badge variant="outline">{SOURCE_LABELS[source]}</Badge>;
}

const KIND_LABELS: Record<EntryKind, string> = {
  GRAMMAR: '语法点',
  EXPRESSION: '表达',
};

/** Which of the two shapes the entry has. */
export function KindBadge({ kind }: { kind: EntryKind }) {
  return <Badge variant="outline">{KIND_LABELS[kind]}</Badge>;
}

const DIFFICULTY_LABELS = ['', '入门', '基础', '中等', '较难', '高级'];

export function DifficultyBadge({ difficulty }: { difficulty: number }) {
  return (
    <Badge variant="secondary" title={`难度 ${difficulty} / 5`}>
      {DIFFICULTY_LABELS[difficulty] ?? `难度 ${difficulty}`}
    </Badge>
  );
}

const PROFICIENCY_LABELS = ['', '生疏', '一般', '熟悉', '熟练', '精通'];

/** The difficulty of an expression, read as how well it is known. */
export function ProficiencyBadge({ proficiency }: { proficiency: number }) {
  return (
    <Badge variant="secondary" title={`熟练度 ${proficiency} / 5`}>
      {PROFICIENCY_LABELS[proficiency] ?? `熟练度 ${proficiency}`}
    </Badge>
  );
}

const CARD_STATUS_LABELS: Record<CardStatus, string> = {
  NEW: '新卡',
  LEARNING: '学习中',
  REVIEW: '复习中',
  MASTERED: '已掌握',
};

const CARD_STATUS_STYLES: Record<CardStatus, string> = {
  NEW: 'bg-sky-100 text-sky-700 hover:bg-sky-100',
  LEARNING: 'bg-amber-100 text-amber-700 hover:bg-amber-100',
  REVIEW: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100',
  MASTERED: 'bg-slate-200 text-slate-600 hover:bg-slate-200',
};

export function CardStatusBadge({ status, className }: { status: CardStatus; className?: string }) {
  return (
    <Badge className={cn(CARD_STATUS_STYLES[status], className)}>
      {CARD_STATUS_LABELS[status]}
    </Badge>
  );
}
