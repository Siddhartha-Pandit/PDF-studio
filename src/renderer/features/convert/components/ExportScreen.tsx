import { FileOutput } from 'lucide-react';
import { useState } from 'react';
import type { ExportOutputFormat, IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  ProgressDialog,
  ToolCard,
  ToolWorkspace,
} from '@renderer/design-system';
import { useWorkerJob } from '@renderer/lib';
import { pdfjsEngine } from '@renderer/features/viewer';
import { renderTabPagesToPng } from '../pageRenderUtils';

export interface IExportScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onBack: () => void;
}

const EXPORT_TARGETS: ReadonlyArray<{
  readonly id: ExportOutputFormat;
  readonly title: string;
  readonly desc: string;
}> = [
  { id: 'docx', title: 'Microsoft Word (.docx)', desc: 'Preserve paragraphs and headings' },
  { id: 'xlsx', title: 'Microsoft Excel (.xlsx)', desc: 'Extract tabular rows into worksheets' },
  { id: 'pptx', title: 'PowerPoint (.pptx)', desc: 'Convert each PDF page into a slide' },
  { id: 'html', title: 'HTML5 Document', desc: 'Responsive web bundle' },
  { id: 'png', title: 'PNG Images', desc: 'Rasterize pages at 150 DPI' },
  { id: 'markdown', title: 'Plain Text / Markdown', desc: 'Structured reading-order text export' },
];

export function ExportScreen({
  activeTab,
  isRealPdf,
  onBack,
}: IExportScreenProps): JSX.Element {
  const [selected, setSelected] = useState<ExportOutputFormat>('docx');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const workerJob = useWorkerJob();

  const handleExport = async (): Promise<void> => {
    const bridge = window.pdfStudio?.worker;
    if (!isRealPdf || !activeTab || !bridge) {
      setStatusMessage(`Sample export (${selected.toUpperCase()}): open a real PDF via Ctrl+O.`);
      return;
    }

    const stem = activeTab.title.replace(/\.pdf$/i, '');
    const picked = await bridge.pickExportPath(selected, stem);
    if (!picked.ok || !picked.value) return;

    const isImage = selected === 'png' || selected === 'jpeg';
    const pages: Array<{ pageNumber: number; text: string; pngBytes?: Uint8Array }> = [];

    if (isImage) {
      const rendered = await renderTabPagesToPng(activeTab, 150 / 72);
      for (const item of rendered) {
        pages.push({ pageNumber: item.pageNumber, text: '', pngBytes: item.pngBytes });
      }
    } else {
      for (const page of activeTab.pages) {
        const textRes = await pdfjsEngine.extractPageText(activeTab.id, page.pageNumber);
        pages.push({
          pageNumber: page.pageNumber,
          text: textRes.ok ? textRes.value : '',
        });
      }
    }

    const res = await workerJob.run(`Exporting to ${selected.toUpperCase()}...`, (jobId) =>
      bridge.exportPdf({
        jobId,
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        format: selected,
        outputPath: picked.value ?? '',
        pages,
      }),
    );

    if (!res) return;
    setStatusMessage(
      res.ok ? `Exported to ${res.value}` : res.error.message,
    );
  };

  return (
    <ToolWorkspace
      title="Export PDF"
      subtitle="Convert PDF pages to Word, Excel, PowerPoint, HTML, or images"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          disabled={workerJob.running}
          leadingIcon={<FileOutput size={14} />}
          onClick={() => void handleExport()}
        >
          Export as {selected.toUpperCase()}
        </Button>
      }
    >
      <div className="space-y-4">
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORT_TARGETS.map((target) => (
            <ToolCard
              key={target.id}
              title={target.title}
              description={target.desc}
              icon={<FileOutput size={18} />}
              badge={selected === target.id ? 'Selected' : undefined}
              onClick={() => setSelected(target.id)}
            />
          ))}
        </div>
      </div>

      <ProgressDialog
        open={workerJob.running}
        title={`Exporting to ${selected.toUpperCase()}`}
        message={workerJob.message}
        progress={workerJob.percent}
        onCancel={() => void workerJob.cancel()}
      />
    </ToolWorkspace>
  );
}
