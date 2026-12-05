import { EyeOff, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab, IRedactionMark } from '@shared/domain';
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  Panel,
  StepList,
  ToolWorkspace,
  type IStepItem,
} from '@renderer/design-system';

export interface IRedactScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onOpenOutputFile?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function RedactScreen({
  activeTab,
  isRealPdf,
  onOpenOutputFile,
  onBack,
}: IRedactScreenProps): JSX.Element {
  const [marks, setMarks] = useState<readonly IRedactionMark[]>([
    { id: 'r1', pageNumber: 1, text: '123-45-6789', reason: 'PII / SSN', status: 'marked' },
    { id: 'r2', pageNumber: 1, text: 'Account #9941-2201', reason: 'Financial', status: 'marked' },
  ]);
  const [termInput, setTermInput] = useState('');
  const [pageInput, setPageInput] = useState('1');
  const [reasonInput, setReasonInput] = useState('Confidential');
  const [stage, setStage] = useState<'mark' | 'review' | 'apply'>('mark');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const steps: readonly IStepItem[] = [
    {
      id: 'mark',
      label: '1. Mark for Redaction',
      description: 'Add text strings or page regions to permanently purge',
      status: stage === 'mark' ? 'active' : 'done',
    },
    {
      id: 'review',
      label: '2. Review Marks',
      description: `${marks.length} marks pending inspection`,
      status: stage === 'review' ? 'active' : stage === 'apply' ? 'done' : 'pending',
    },
    {
      id: 'apply',
      label: '3. Apply Permanently',
      description: 'Strip underlying PDF text operators, metadata & draw boxes',
      status: stage === 'apply' ? 'done' : 'pending',
    },
  ];

  const handleAddMark = (): void => {
    const trimmed = termInput.trim();
    if (!trimmed) return;
    setMarks((prev) => [
      ...prev,
      {
        id: `r-${Date.now()}`,
        pageNumber: Math.max(1, Number.parseInt(pageInput, 10) || 1),
        text: trimmed,
        reason: reasonInput.trim() || 'Sensitive',
        status: 'marked',
      },
    ]);
    setTermInput('');
    setStage('mark');
  };

  const handleRemoveMark = (id: string): void => {
    setMarks((prev) => prev.filter((m) => m.id !== id));
  };

  const handleApply = async (): Promise<void> => {
    setConfirmOpen(false);
    if (
      !isRealPdf ||
      !activeTab?.filePath ||
      !window.pdfStudio?.security ||
      !window.pdfStudio?.editing
    ) {
      setMarks((prev) => prev.map((m) => ({ ...m, status: 'applied' })));
      setStage('apply');
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to execute true stream redaction.');
      return;
    }

    const baseName = activeTab.title.replace(/\.pdf$/i, '');
    const savePick = await window.pdfStudio.editing.pickSavePdf(`${baseName}-redacted.pdf`);
    if (!savePick.ok || !savePick.value) return;

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.redactDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      termsToStrip: marks.map((m) => m.text),
      regions: marks.map((m, idx) => ({
        id: m.id,
        pageNumber: m.pageNumber,
        bbox: { x: 72, y: Math.max(60, 700 - idx * 36), width: 220, height: 18 },
        reason: m.reason,
      })),
      outputPath: savePick.value,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setMarks((prev) => prev.map((m) => ({ ...m, status: 'applied' })));
    setStage('apply');
    setStatusMessage(`Redacted PDF saved cleanly to ${res.value}.`);
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value);
    }
  };

  return (
    <ToolWorkspace
      title="Redact"
      subtitle="Mark -> Review -> Permanently strip underlying PDF content & metadata"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setStage('review')}
            disabled={stage !== 'mark' || marks.length === 0}
          >
            Review Marks
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<EyeOff size={14} />}
            onClick={() => setConfirmOpen(true)}
            disabled={busy || marks.length === 0 || stage === 'apply'}
          >
            Apply Redactions
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <StepList steps={steps} />
        <div className="space-y-3 lg:col-span-2">
          <Panel className="p-3" scrollable={false}>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                size="sm"
                className="min-w-44 flex-1"
                aria-label="Sensitive text to strip"
                placeholder="Exact text/PII to purge from streams..."
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
              />
              <Input
                size="sm"
                type="number"
                min={1}
                className="w-20"
                aria-label="Redaction page"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
              />
              <Input
                size="sm"
                className="w-32"
                aria-label="Redaction reason"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
              />
              <Button size="sm" variant="secondary" leadingIcon={<Plus size={14} />} onClick={handleAddMark}>
                Mark Text
              </Button>
            </div>
          </Panel>

          {marks.map((mark) => (
            <div
              key={mark.id}
              className="flex items-center justify-between rounded-control border border-default bg-surface px-3 py-2.5 text-sm"
            >
              <div>
                <p className="font-mono font-medium text-primary">{mark.text}</p>
                <p className="text-xs text-muted">
                  Page {mark.pageNumber} • {mark.reason}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={mark.status === 'applied' ? 'accent' : 'neutral'}>
                  {mark.status}
                </Badge>
                {stage !== 'apply' ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove mark ${mark.text}`}
                    onClick={() => handleRemoveMark(mark.id)}
                  >
                    <Trash2 size={13} />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}

          {statusMessage ? (
            <Badge variant="accent">{statusMessage}</Badge>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Permanently apply redactions?"
        description="This rewrites page content streams to remove matched text, annotations, and metadata irreversibly into a redacted copy."
        confirmLabel="Apply Permanently"
        onConfirm={() => void handleApply()}
      />
    </ToolWorkspace>
  );
}
