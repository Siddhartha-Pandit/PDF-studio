import { EyeOff, Plus, ScanSearch, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { IBoundingBox, IDocumentTab, IRedactionMark } from '@shared/domain';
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
import { pdfjsEngine } from '@renderer/features/viewer';

export interface IRedactScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onOpenOutputFile?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

interface ILocalRedactionMark extends IRedactionMark {
  readonly bbox?: IBoundingBox;
}

export function RedactScreen({
  activeTab,
  isRealPdf,
  onOpenOutputFile,
  onBack,
}: IRedactScreenProps): JSX.Element {
  const [marks, setMarks] = useState<readonly ILocalRedactionMark[]>([
    { id: 'r1', pageNumber: 1, text: '123-45-6789', reason: 'PII / SSN', status: 'marked' },
    { id: 'r2', pageNumber: 1, text: 'Account #9941-2201', reason: 'Financial', status: 'marked' },
  ]);
  const [termInput, setTermInput] = useState('');
  const [pageInput, setPageInput] = useState('1');
  const [reasonInput, setReasonInput] = useState('Confidential');
  const [regionX, setRegionX] = useState('72');
  const [regionY, setRegionY] = useState('680');
  const [regionW, setRegionW] = useState('220');
  const [regionH, setRegionH] = useState('24');
  const [stage, setStage] = useState<'mark' | 'review' | 'apply'>('mark');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const steps: readonly IStepItem[] = [
    {
      id: 'mark',
      label: '1. Mark for Redaction',
      description: 'Add text strings or exact page regions to permanently purge',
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

  const handleAddMark = async (): Promise<void> => {
    const trimmed = termInput.trim();
    if (!trimmed) return;
    const reason = reasonInput.trim() || 'Sensitive';
    const fallbackPage = Math.max(1, Number.parseInt(pageInput, 10) || 1);

    if (isRealPdf && activeTab && pdfjsEngine.hasSession(activeTab.id)) {
      const lower = trimmed.toLowerCase();
      const located: ILocalRedactionMark[] = [];
      for (let p = 1; p <= activeTab.pageCount; p += 1) {
        const spansRes = await pdfjsEngine.extractTextSpans(activeTab.id, p);
        if (!spansRes.ok) continue;
        for (const span of spansRes.value) {
          if (span.text.toLowerCase().includes(lower)) {
            located.push({
              id: `r-${p}-${Math.round(span.bbox.x)}-${Math.round(span.bbox.y)}-${Date.now()}`,
              pageNumber: p,
              text: trimmed,
              reason,
              status: 'marked',
              bbox: {
                x: Math.max(0, span.bbox.x - 1),
                y: Math.max(0, span.bbox.y - 2),
                width: Math.max(16, span.bbox.width + 2),
                height: Math.max(12, span.bbox.height + 4),
              },
            });
          }
        }
      }
      if (located.length > 0) {
        setMarks((prev) => [...prev, ...located]);
        setTermInput('');
        setStage('mark');
        setStatusMessage(`Located ${located.length} matching region(s) for "${trimmed}".`);
        return;
      }
    }

    setMarks((prev) => [
      ...prev,
      {
        id: `r-${Date.now()}`,
        pageNumber: fallbackPage,
        text: trimmed,
        reason,
        status: 'marked',
      },
    ]);
    setTermInput('');
    setStage('mark');
  };

  const handleAddRegion = (): void => {
    const pageNum = Math.max(1, Number.parseInt(pageInput, 10) || 1);
    const bbox: IBoundingBox = {
      x: Math.max(0, Number.parseFloat(regionX) || 72),
      y: Math.max(0, Number.parseFloat(regionY) || 680),
      width: Math.max(10, Number.parseFloat(regionW) || 220),
      height: Math.max(10, Number.parseFloat(regionH) || 24),
    };
    setMarks((prev) => [
      ...prev,
      {
        id: `reg-${Date.now()}`,
        pageNumber: pageNum,
        text: '',
        reason: reasonInput.trim() || 'Region Redaction',
        status: 'marked',
        bbox,
      },
    ]);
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

    const termsToStrip = Array.from(new Set(marks.map((m) => m.text.trim()).filter(Boolean)));
    const regions = marks
      .filter((m): m is ILocalRedactionMark & { readonly bbox: IBoundingBox } => Boolean(m.bbox))
      .map((m) => ({
        id: m.id,
        pageNumber: m.pageNumber,
        bbox: m.bbox,
        reason: m.reason,
      }));

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.redactDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      termsToStrip,
      regions,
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
          <Panel className="space-y-2.5 p-3" scrollable={false}>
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
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={isRealPdf ? <ScanSearch size={14} /> : <Plus size={14} />}
                onClick={() => void handleAddMark()}
              >
                Mark Text
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-default pt-2 text-xs text-muted">
              <span>Region (pt):</span>
              <Input
                size="sm"
                type="number"
                className="w-16"
                aria-label="Region X"
                value={regionX}
                onChange={(e) => setRegionX(e.target.value)}
              />
              <Input
                size="sm"
                type="number"
                className="w-16"
                aria-label="Region Y"
                value={regionY}
                onChange={(e) => setRegionY(e.target.value)}
              />
              <Input
                size="sm"
                type="number"
                min={10}
                className="w-16"
                aria-label="Region width"
                value={regionW}
                onChange={(e) => setRegionW(e.target.value)}
              />
              <Input
                size="sm"
                type="number"
                min={10}
                className="w-16"
                aria-label="Region height"
                value={regionH}
                onChange={(e) => setRegionH(e.target.value)}
              />
              <Button size="sm" variant="ghost" leadingIcon={<Plus size={13} />} onClick={handleAddRegion}>
                Mark Region
              </Button>
            </div>
          </Panel>

          {marks.map((mark) => (
            <div
              key={mark.id}
              className="flex items-center justify-between rounded-control border border-default bg-surface px-3 py-2.5 text-sm"
            >
              <div>
                <p className="font-mono font-medium text-primary">
                  {mark.text ||
                    `Region (${Math.round(mark.bbox?.x ?? 0)}, ${Math.round(mark.bbox?.y ?? 0)})`}
                </p>
                <p className="text-xs text-muted">
                  Page {mark.pageNumber} • {mark.reason}
                  {mark.bbox
                    ? ` • [${Math.round(mark.bbox.x)}, ${Math.round(mark.bbox.y)}, ${Math.round(mark.bbox.width)}×${Math.round(mark.bbox.height)}]`
                    : ' • Stream text match'}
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
                    aria-label={`Remove mark ${mark.text || mark.id}`}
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
