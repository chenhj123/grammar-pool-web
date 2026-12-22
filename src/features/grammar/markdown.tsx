import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { cn } from '@/lib/utils';

/**
 * Renders the Markdown the API carries in `explanation` and `usageNotes`.
 * Raw HTML is not rendered: the text comes from a language model and from
 * the learner, and neither is a source to trust.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  if (!children.trim()) {
    return null;
  }
  return (
    <div className={cn('prose max-w-none prose-slate prose-pre:rounded-lg', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
