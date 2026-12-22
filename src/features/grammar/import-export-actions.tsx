import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import type { ImportResult } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { errorMessage } from '@/lib/api-error';

import { useExportGrammarItems, useImportGrammarItems } from './grammar-queries';

/**
 * The import and the export of the grammar items. The export needs the
 * bearer token, so it is a request and not a plain link.
 */
export function ImportExportActions() {
  const fileInput = useRef<HTMLInputElement>(null);
  const exportItems = useExportGrammarItems();
  const importItems = useImportGrammarItems();
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [addToReview, setAddToReview] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);

  const download = (kind: 'json' | 'csv') => {
    exportItems.mutate(kind, {
      onSuccess: () => toast.success('文件已开始下载'),
      onError: (cause) => toast.error(errorMessage(cause)),
    });
  };

  const upload = (file: File) => {
    setResult(null);
    importItems.mutate(
      { file, format, addToReview },
      {
        onSuccess: (answer) => {
          setResult(answer);
          if (answer.failed.length === 0) {
            toast.success(`已导入 ${answer.imported} 条`);
          } else {
            toast.warning(`已导入 ${answer.imported} 条，${answer.failed.length} 条有问题`);
          }
        },
        onError: (cause) => toast.error(errorMessage(cause)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={format}
          onValueChange={(value) => setFormat(value === 'csv' ? 'csv' : 'json')}
        >
          <SelectTrigger size="sm" className="w-24" aria-label="文件格式">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="json">JSON</SelectItem>
            <SelectItem value="csv">CSV</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fileInput.current?.click()}
          disabled={importItems.isPending}
        >
          <Upload className="size-4" />
          {importItems.isPending ? '导入中…' : '导入'}
        </Button>

        <input
          ref={fileInput}
          type="file"
          accept={format === 'json' ? '.json,application/json' : '.csv,text/csv'}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload(file);
            // The same file can be picked again after a change.
            event.target.value = '';
          }}
        />

        <div className="flex items-center gap-2">
          <Checkbox
            id="import-add-to-review"
            checked={addToReview}
            onCheckedChange={(checked) => setAddToReview(checked === true)}
          />
          <Label htmlFor="import-add-to-review" className="text-sm text-muted-foreground">
            导入后加入复习计划
          </Label>
        </div>

        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => download('json')}
            disabled={exportItems.isPending}
          >
            <Download className="size-4" />
            导出 JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => download('csv')}
            disabled={exportItems.isPending}
          >
            <Download className="size-4" />
            导出 CSV
          </Button>
        </div>
      </div>

      {result && result.failed.length > 0 && (
        <div className="rounded-md bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900">
            导入了 {result.imported} 条，{result.failed.length} 条没有通过检查
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {result.failed.map((failure) => (
              <li key={failure.row} className="text-amber-800">
                第 {failure.row} 行：{failure.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
