import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** The notice shown while the model is writing. */
export function AiPending({
  seconds,
  onCancel,
  label = '模型正在写',
}: {
  seconds: number;
  onCancel: () => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-100 px-3 py-2 text-sm">
      <Loader2 className="size-4 animate-spin" />
      <span className="text-muted-foreground">
        {label}，已经等了 {seconds} 秒
      </span>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        取消
      </Button>
    </div>
  );
}
