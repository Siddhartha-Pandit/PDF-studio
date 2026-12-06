import { FileDiff, FolderOpen, GitCompare } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ICompareReport, IDiffRegion, IDocumentTab } from '@shared/domain';
import { Badge, Button, Input, Panel, Tabs, ToolWorkspace } from '@renderer/design-system';
import { renderComparePagePixelDiff, type IPixelDiffStats } from '../pixelDiff';

export interface ICompareScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onBack: () => void;
}

const SAMPLE_REPORT: ICompareReport = {
  leftDocumentId: 'Vendor_Agreement_v2.pdf',
  rightDocumentId: 'Vendor_Agreement_v3.pdf',
  leftPageCount: 5,
  rightPageCount: 5,
  pageTexts: [
    {
      pageNumber: 1,
      leftText: 'Mode enforcement happens in the toolbar layer before dispatching updates.',
      rightText: 'Mode enforcement happens in ModeController before any ICommand executes.',
    },
  ],
  diffs: [
    {
      id: 'd1',
      pageNumber: 1,
      kind: 'modified',
      summary: 'Updated ModeController error code to MODE_VIOLATION',
      leftSnippet: 'Mode enforcement happens in the toolbar layer before dispatching updates.',
      rightSnippet: 'Mode enforcement happens in ModeController before any ICommand executes.',
    },
    {
      id: 'd2',
      pageNumber: 3,
      kind: 'added',
      summary: 'Added incremental save note for X.509 signatures',
      rightSnippet: 'All X.509 certificate signatures use append-only incremental saves.',
    },
    {
      id: 'd3',
      pageNumber: 5,
      kind: 'removed',
      summary: 'Removed legacy Ghostscript fallback reference',
      leftSnippet: 'Fallback to Ghostscript CLI when rasterizing.',
    },
  ],
};

export function CompareScreen({
  activeTab,
  isRealPdf = false,
  onBack,
}: ICompareScreenProps): JSX.Element {
  const [view, setView] = useState('side-by-side');
  const [leftPath, setLeftPath] = useState(() => (isRealPdf && activeTab?.filePath ? activeTab.filePath : ''));
  const [rightPath, setRightPath] = useState('');
  const [report, setReport] = useState<ICompareReport>(SAMPLE_REPORT);
  const [selectedPage, setSelectedPage] = useState(1);
  const [pixelStats, setPixelStats] = useState<IPixelDiffStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const pixelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const pickPdfFor = async (side: 'left' | 'right'): Promise<void> => {
    if (!window.pdfStudio?.compare) return;
    const res = await window.pdfStudio.compare.pickPdf();
    if (res.ok && res.value) {
      if (side === 'left') setLeftPath(res.value);
      else setRightPath(res.value);
    }
  };

  const handleRunCompare = async (): Promise<void> => {
    if (!leftPath.trim() || !rightPath.trim() || !window.pdfStudio?.compare) {
      setStatusMessage('Select both Baseline (Left) and Revised (Right) PDFs to compare.');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.compare.run({
      leftPath: leftPath.trim(),
      rightPath: rightPath.trim(),
      mode: 'both',
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setReport(res.value);
    setSelectedPage(1);
    setStatusMessage(`Compared ${res.value.leftDocumentId} vs ${res.value.rightDocumentId}.`);
  };

  useEffect(() => {
    const canvas = pixelCanvasRef.current;
    if (view !== 'pixel-diff' || !canvas || !leftPath.trim() || !rightPath.trim()) {
      return;
    }
    let cancelled = false;
    void renderComparePagePixelDiff(leftPath.trim(), rightPath.trim(), selectedPage, canvas).then(
      (stats) => {
        if (!cancelled) {
          setPixelStats(stats);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [leftPath, rightPath, selectedPage, view, report]);

  const activePageText =
    report.pageTexts?.find((p) => p.pageNumber === selectedPage) ?? report.pageTexts?.[0];
  const maxPages = Math.max(report.leftPageCount ?? 1, report.rightPageCount ?? 1);

  return (
    <ToolWorkspace
      title="Compare Files"
      subtitle={`${report.leftDocumentId} vs ${report.rightDocumentId}`}
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Badge variant="accent">{report.diffs.length} changes</Badge>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<GitCompare size={14} />}
            disabled={busy}
            onClick={() => void handleRunCompare()}
          >
            Compare PDFs
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Panel className="grid grid-cols-1 gap-3 p-3 md:grid-cols-2" scrollable={false}>
          <div className="flex items-center gap-2">
            <Input
              size="sm"
              className="flex-1"
              aria-label="Baseline PDF path"
              placeholder="Baseline PDF (Old Version)..."
              value={leftPath}
              onChange={(e) => setLeftPath(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={<FolderOpen size={13} />}
              onClick={() => void pickPdfFor('left')}
            >
              Browse Left
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Input
              size="sm"
              className="flex-1"
              aria-label="Revised PDF path"
              placeholder="Revised PDF (New Version)..."
              value={rightPath}
              onChange={(e) => setRightPath(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={<FolderOpen size={13} />}
              onClick={() => void pickPdfFor('right')}
            >
              Browse Right
            </Button>
          </div>
        </Panel>

        <Tabs value={view} onValueChange={setView}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tabs.List>
              <Tabs.Trigger value="side-by-side">Side-by-Side</Tabs.Trigger>
              <Tabs.Trigger value="text-diff">Text Diff</Tabs.Trigger>
              <Tabs.Trigger value="pixel-diff">Pixel Diff</Tabs.Trigger>
            </Tabs.List>

            <div className="flex items-center gap-2 text-xs text-muted">
              <span>Page:</span>
              <Input
                size="sm"
                type="number"
                min={1}
                max={maxPages}
                className="w-16"
                aria-label="Compare page number"
                value={String(selectedPage)}
                onChange={(e) =>
                  setSelectedPage(
                    Math.max(1, Math.min(maxPages, Number.parseInt(e.target.value, 10) || 1)),
                  )
                }
              />
              <span>of {maxPages}</span>
            </div>
          </div>

          <Tabs.Content value="side-by-side">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Panel className="p-4" scrollable={false}>
                <Panel.Header title={`Old: ${report.leftDocumentId}`} />
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-secondary">
                  {activePageText?.leftText || 'No extracted text on this page.'}
                </pre>
              </Panel>
              <Panel className="p-4" scrollable={false}>
                <Panel.Header title={`New: ${report.rightDocumentId}`} />
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-primary">
                  {activePageText?.rightText || 'No extracted text on this page.'}
                </pre>
              </Panel>
            </div>
          </Tabs.Content>

          <Tabs.Content value="text-diff">
            <div className="space-y-2">
              {report.diffs.length === 0 ? (
                <Panel className="p-4" scrollable={false}>
                  <p className="text-sm text-secondary">No differences detected between documents.</p>
                </Panel>
              ) : (
                report.diffs.map((diff: IDiffRegion) => (
                  <div
                    key={diff.id}
                    className="space-y-1 rounded-control border border-default bg-surface px-3 py-2 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-primary">
                        <FileDiff size={14} />
                        {diff.summary}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="neutral">Page {diff.pageNumber}</Badge>
                        <Badge variant={diff.kind === 'modified' ? 'accent' : 'subtle'}>
                          {diff.kind}
                        </Badge>
                      </div>
                    </div>
                    {diff.leftSnippet ? (
                      <p className="font-mono text-xs text-muted">- {diff.leftSnippet}</p>
                    ) : null}
                    {diff.rightSnippet ? (
                      <p className="font-mono text-xs text-primary">+ {diff.rightSnippet}</p>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </Tabs.Content>

          <Tabs.Content value="pixel-diff">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-secondary">
                  {pixelStats
                    ? `${pixelStats.diffCount.toLocaleString()} changed pixels (${pixelStats.diffPercent}%) on Page ${selectedPage}`
                    : leftPath && rightPath
                      ? `Rendering RGBA pixel diff for Page ${selectedPage}...`
                      : 'Select two real PDF files above to render a live RGBA pixel diff overlay.'}
                </p>
                {pixelStats ? (
                  <Badge variant={pixelStats.diffCount > 0 ? 'accent' : 'subtle'}>
                    {pixelStats.diffPercent}% delta
                  </Badge>
                ) : null}
              </div>
              <div className="overflow-auto rounded-control border border-default bg-page p-2">
                <canvas ref={pixelCanvasRef} aria-label="Pixel diff heatmap" className="mx-auto block max-w-full" />
              </div>
            </Panel>
          </Tabs.Content>
        </Tabs>

        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </div>
    </ToolWorkspace>
  );
}
