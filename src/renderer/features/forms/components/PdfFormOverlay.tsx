import { Check } from 'lucide-react';
import { useState } from 'react';
import type { IAcroFormField, IPageMetrics } from '@shared/domain';
import { Badge, Checkbox, IconButton, Input, Select } from '@renderer/design-system';
import { pdfRectToScreenRect } from '@renderer/features/annotations';

export interface IPdfFormOverlayProps {
  readonly pageNumber: number;
  readonly pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>;
  readonly scale: number;
  readonly fields: readonly IAcroFormField[];
  readonly onCommitFieldValue: (fieldName: string, value: string | boolean) => Promise<void>;
}

/**
 * Renders interactive AcroForm fields directly at their PDF page coordinates.
 */
export function PdfFormOverlay({
  pageNumber,
  pageMetrics,
  scale,
  fields,
  onCommitFieldValue,
}: IPdfFormOverlayProps): JSX.Element | null {
  const pageFields = fields.filter((field) => field.pageNumber === pageNumber);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  if (pageFields.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      {pageFields.map((field) => {
        const rect = pdfRectToScreenRect(field.bbox, pageMetrics, scale);
        const left = `${Math.max(0, rect.x)}px`;
        const top = `${Math.max(0, rect.y)}px`;
        const width = `${Math.max(20, rect.width)}px`;
        const height = `${Math.max(18, rect.height)}px`;

        if (field.type === 'checkbox') {
          return (
            <div
              key={field.id}
              style={{ left, top, width, height }}
              className="pointer-events-auto absolute flex items-center justify-center rounded-xs bg-surface/85 ring-1 ring-focus"
              onClick={(e) => e.stopPropagation()}
            >
              <Checkbox
                size="sm"
                aria-label={`Fill ${field.name}`}
                checked={Boolean(field.value)}
                onCheckedChange={(checked) => void onCommitFieldValue(field.name, Boolean(checked))}
              />
            </div>
          );
        }

        if (field.type === 'signature') {
          return (
            <div
              key={field.id}
              style={{ left, top, width, height }}
              className="pointer-events-auto absolute flex items-center justify-center rounded-xs border border-dashed border-accent bg-accent-subtle/60 px-1"
            >
              <Badge variant={field.value ? 'accent' : 'outline'}>
                {field.value ? 'Signed' : `Sign: ${field.name}`}
              </Badge>
            </div>
          );
        }

        if ((field.type === 'dropdown' || field.type === 'radio') && field.options?.length) {
          return (
            <div
              key={field.id}
              style={{ left, top, width, height }}
              className="pointer-events-auto absolute"
              onClick={(e) => e.stopPropagation()}
            >
              <Select
                value={String(field.value || field.options[0] || '')}
                onValueChange={(val) => void onCommitFieldValue(field.name, val)}
              >
                <Select.Trigger
                  size="sm"
                  aria-label={`Fill ${field.name}`}
                  className="h-full w-full bg-surface/95 text-xs"
                >
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {field.options.map((opt) => (
                    <Select.Item key={opt} value={opt}>
                      {opt}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          );
        }

        const currentText = drafts[field.name] ?? String(field.value ?? '');
        return (
          <div
            key={field.id}
            style={{ left, top, width, height }}
            className="pointer-events-auto absolute flex items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Input
              size="sm"
              aria-label={`Fill ${field.name}`}
              value={currentText}
              onChange={(e) =>
                setDrafts((prev) => ({ ...prev, [field.name]: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void onCommitFieldValue(field.name, currentText);
                }
              }}
              className="h-full min-w-0 flex-1 bg-surface/95 px-1.5 text-xs"
            />
            <IconButton
              aria-label={`Save ${field.name}`}
              size="sm"
              variant="secondary"
              onClick={() => void onCommitFieldValue(field.name, currentText)}
            >
              <Check size={12} />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
