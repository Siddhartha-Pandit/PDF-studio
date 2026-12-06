import { Accessibility, ArrowDown, ArrowUp, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  StepList,
  ToolWorkspace,
  type IStepItem,
} from '@renderer/design-system';

export interface IAccessibilityScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

const SAMPLE_STEPS: readonly IStepItem[] = [
  { id: 'a1', label: 'Tagged PDF Structure', status: 'done' },
  { id: 'a2', label: 'Primary Document Language (en-US)', status: 'done' },
  {
    id: 'a3',
    label: 'Figure Alternate Text',
    description: 'Page 2 figure missing alt description',
    status: 'error',
  },
  { id: 'a4', label: 'Logical Reading Order', status: 'done' },
];

export function AccessibilityScreen({
  activeTab,
  isRealPdf = false,
  onReloadFilePath,
  onBack,
}: IAccessibilityScreenProps): JSX.Element {
  const [checked, setChecked] = useState(false);
  const [issues, setIssues] = useState<readonly IStepItem[]>(SAMPLE_STEPS);
  const [readingOrder, setReadingOrder] = useState<string[]>([
    'p.1: Executive Summary',
    'p.1: Architecture Overview',
    'p.2: Security & Compliance',
  ]);
  const [language, setLanguage] = useState('en-US');
  const [figureAltText, setFigureAltText] = useState('Document diagram');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleRunCheck = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.pro) {
      setChecked(true);
      setStatusMessage('Sample audit complete.');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.pro.auditAccessibility({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setChecked(true);
    setIssues(res.value.issues);
    if (res.value.language) setLanguage(res.value.language);
    if (res.value.readingOrder.length > 0) {
      setReadingOrder([...res.value.readingOrder]);
    }
    const errCount = res.value.issues.filter((i) => i.status === 'error').length;
    setStatusMessage(errCount === 0 ? 'PDF/UA checks passed.' : `${errCount} accessibility issue(s) found.`);
  };

  const handleAutoTagAndFix = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.pro) {
      setIssues((prev) => prev.map((i) => ({ ...i, status: 'done' })));
      setStatusMessage('Sample mode: applied tags and reading order.');
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.pro.fixAccessibility({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      language: language.trim() || 'en-US',
      figureAltText: figureAltText.trim() || undefined,
      readingOrder,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setStatusMessage('Applied PDF/UA structure tags, language, alt text, and reading order.');
    await handleRunCheck();
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  const moveReadingItem = (index: number, delta: -1 | 1): void => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= readingOrder.length) return;
    const copy = [...readingOrder];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(nextIdx, 0, item);
    setReadingOrder(copy);
  };

  const errorCount = issues.filter((i) => i.status === 'error').length;

  return (
    <ToolWorkspace
      title="Accessibility Checker"
      subtitle="Audit PDF/UA compliance, document tags, alt text, and reading order"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Sparkles size={14} />}
            disabled={busy}
            onClick={() => void handleAutoTagAndFix()}
          >
            Auto-Tag &amp; Fix
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Accessibility size={14} />}
            disabled={busy}
            onClick={() => void handleRunCheck()}
          >
            Run Full Check
          </Button>
        </div>
      }
    >
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="p-4" scrollable={false}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-primary">PDF/UA Audit Summary</span>
            <Badge variant={checked ? 'accent' : 'neutral'}>
              {checked ? `${errorCount} issue(s) to fix` : 'Ready to audit'}
            </Badge>
          </div>
          <StepList steps={issues} />
          <div className="mt-4 space-y-2 border-t border-default pt-3">
            <PropertyRow
              label="Primary Language"
              control={
                <Input
                  size="sm"
                  className="w-28"
                  aria-label="Document language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                />
              }
            />
            <PropertyRow
              label="Default Figure Alt Text"
              control={
                <Input
                  size="sm"
                  className="w-44"
                  aria-label="Figure alt text"
                  value={figureAltText}
                  onChange={(e) => setFigureAltText(e.target.value)}
                />
              }
            />
          </div>
        </Panel>

        <Panel className="p-4" scrollable={false}>
          <Panel.Header
            title="Reading Order"
            subtitle="Reorder logical structure elements before tagging"
          />
          <div className="mt-3 space-y-1.5">
            {readingOrder.map((block, idx) => (
              <div
                key={`${idx}-${block}`}
                className="flex items-center justify-between gap-2 rounded-control border border-default bg-surface px-2.5 py-1.5 text-xs"
              >
                <span className="truncate text-primary">
                  {idx + 1}. {block}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move reading item ${idx + 1} up`}
                    disabled={idx === 0}
                    onClick={() => moveReadingItem(idx, -1)}
                  >
                    <ArrowUp size={12} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move reading item ${idx + 1} down`}
                    disabled={idx === readingOrder.length - 1}
                    onClick={() => moveReadingItem(idx, 1)}
                  >
                    <ArrowDown size={12} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {statusMessage ? (
            <div className="mt-3">
              <Badge variant="accent">{statusMessage}</Badge>
            </div>
          ) : null}
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
