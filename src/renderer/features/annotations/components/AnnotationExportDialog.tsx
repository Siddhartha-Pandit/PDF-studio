import { useEffect, useState } from 'react';
import type { AnnotationExportFormat } from '@shared/domain';
import { Button, Dialog, Select, Textarea } from '@renderer/design-system';
import { t } from '@renderer/lib';
import { mockAnnotationService } from '../services';
import { useAnnotationStore } from '../store';

export interface IAnnotationExportDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly documentId?: string | null;
}

export function AnnotationExportDialog({
  open,
  onOpenChange,
  documentId,
}: IAnnotationExportDialogProps): JSX.Element {
  const { annotations } = useAnnotationStore();
  const [format, setFormat] = useState<AnnotationExportFormat>('markdown');
  const [preview, setPreview] = useState('');
  const [copied, setCopied] = useState(false);

  const docAnnotations = documentId
    ? annotations.filter((a) => a.documentId === documentId)
    : annotations;

  useEffect(() => {
    if (!open) return;
    const bridge = window.pdfStudio?.annotation;
    if (bridge && documentId) {
      void bridge.exportText(documentId, format, docAnnotations).then((res) => {
        if (res.ok) {
          setPreview(res.value);
        }
      });
      return;
    }
    void mockAnnotationService.exportAnnotations(docAnnotations, format).then((res) => {
      if (res.ok) {
        setPreview(res.value);
      }
    });
  }, [open, documentId, docAnnotations, format]);

  const handleCopy = (): void => {
    void navigator.clipboard?.writeText(preview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md">
        <Dialog.Header>
          <Dialog.Title>Export Annotations</Dialog.Title>
          <Dialog.Description>
            Export highlights, notes, and tags into Markdown, JSON, or CSV.
          </Dialog.Description>
        </Dialog.Header>

        <div className="mt-4 space-y-3">
          <Select
            value={format}
            onValueChange={(value) => setFormat(value as AnnotationExportFormat)}
          >
            <Select.Trigger aria-label="Export format">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="markdown">Markdown (.md)</Select.Item>
              <Select.Item value="json">JSON (.json)</Select.Item>
              <Select.Item value="csv">CSV (.csv)</Select.Item>
            </Select.Content>
          </Select>

          <Textarea
            readOnly
            aria-label="Export preview"
            value={preview}
            className="min-h-[180px] font-mono text-xs"
          />
        </div>

        <Dialog.Footer>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
          <Button variant="primary" onClick={handleCopy}>
            {copied ? 'Copied!' : 'Copy Output'}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
