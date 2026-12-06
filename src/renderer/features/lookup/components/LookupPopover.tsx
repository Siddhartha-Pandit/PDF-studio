import { BookOpen, Languages, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ILookupResult } from '@shared/domain';
import { Badge, IconButton, Popover, Spinner, Tabs } from '@renderer/design-system';
import { mockLookupService } from '../services';

export interface ILookupPopoverProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly term: string;
  readonly initialTab?: 'define' | 'translate';
}

export function LookupPopover({
  open,
  onOpenChange,
  term,
  initialTab = 'define',
}: ILookupPopoverProps): JSX.Element {
  const [result, setResult] = useState<ILookupResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !term.trim()) return;
    setLoading(true);
    const extrasBridge = window.pdfStudio?.extras;
    const promise = extrasBridge
      ? extrasBridge.lookup({ term })
      : mockLookupService.lookup(term);
    void promise.then((res) => {
      if (res.ok) {
        setResult(res.value);
      }
      setLoading(false);
    });
  }, [open, term]);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Popover.Anchor className="fixed left-1/2 top-28" />
      <Popover.Content size="md" align="center">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-primary">
              {result?.term ?? term}
            </span>
            {result ? <Badge variant="neutral">{result.partOfSpeech}</Badge> : null}
          </div>
          <IconButton
            aria-label="Close lookup"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            <X size={14} />
          </IconButton>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Spinner size="sm" tone="accent" />
          </div>
        ) : result ? (
          <Tabs defaultValue={initialTab} className="mt-3">
            <Tabs.List className="w-full">
              <Tabs.Trigger value="define" className="flex-1">
                <BookOpen size={13} /> Define
              </Tabs.Trigger>
              <Tabs.Trigger value="translate" className="flex-1">
                <Languages size={13} /> Translate
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="define" className="text-xs leading-relaxed text-secondary">
              {result.definition}
            </Tabs.Content>
            <Tabs.Content value="translate" className="space-y-1.5 text-xs text-secondary">
              <p>{result.translationEs}</p>
              <p>{result.translationFr}</p>
            </Tabs.Content>
          </Tabs>
        ) : null}
      </Popover.Content>
    </Popover>
  );
}
