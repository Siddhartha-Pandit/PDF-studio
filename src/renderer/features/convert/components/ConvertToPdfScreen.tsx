import { FilePlus2, FolderOpen } from 'lucide-react';
import { useState } from 'react';
import type { ConvertInputFormat } from '@shared/domain';
import {
  Badge,
  Button,
  FileDropZone,
  Panel,
  ProgressDialog,
  ToolWorkspace,
} from '@renderer/design-system';
import { useWorkerJob } from '@renderer/lib';

export interface IConvertToPdfScreenProps {
  readonly onBack: () => void;
  readonly onOpenConvertedFile?: (filePath: string) => void;
}

function detectFormat(fileName: string): ConvertInputFormat {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.pptx')) return 'pptx';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.png')) return 'png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpeg';
  return 'markdown';
}

export function ConvertToPdfScreen({
  onBack,
  onOpenConvertedFile,
}: IConvertToPdfScreenProps): JSX.Element {
  const [sourcePath, setSourcePath] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const workerJob = useWorkerJob();

  const handlePickSource = async (): Promise<void> => {
    const bridge = window.pdfStudio?.worker;
    if (!bridge) return;
    const res = await bridge.pickConvertSource();
    if (res.ok && res.value) {
      setSourcePath(res.value);
    }
  };

  const handleConvert = async (): Promise<void> => {
    const workerBridge = window.pdfStudio?.worker;
    const editingBridge = window.pdfStudio?.editing;
    if (!sourcePath || !workerBridge || !editingBridge) {
      setStatusMessage('Pick an Office, image, HTML, or Markdown file to convert.');
      return;
    }

    const out = await editingBridge.pickSavePdf('Converted.pdf');
    if (!out.ok || !out.value) return;

    const format = detectFormat(sourcePath);
    const res = await workerJob.run(`Converting ${format.toUpperCase()} to PDF...`, (jobId) =>
      workerBridge.convertToPdf({
        jobId,
        source: sourcePath,
        format,
        outputPath: out.value ?? '',
      }),
    );

    if (!res) return;
    if (res.ok) {
      setStatusMessage(`Converted -> ${res.value}`);
      onOpenConvertedFile?.(res.value);
    } else {
      setStatusMessage(res.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="Convert to PDF"
      subtitle="Create PDFs from Word (.docx), Excel (.xlsx), images, HTML, or Markdown"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<FolderOpen size={14} />}
            onClick={() => void handlePickSource()}
          >
            Choose File...
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!sourcePath || workerJob.running}
            leadingIcon={<FilePlus2 size={14} />}
            onClick={() => void handleConvert()}
          >
            Convert to PDF
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <FileDropZone
          accept=".docx,.xlsx,.pptx,.html,.htm,.md,.txt,.png,.jpg,.jpeg"
          title="Drop Office, image, HTML, or text files to convert to PDF"
          onFilesSelected={(files) => {
            const first = files[0];
            if (!first) return;
            const path = window.pdfStudio?.document.getPathForFile(first) ?? first.name;
            setSourcePath(path);
          }}
        />
        {sourcePath ? (
          <Panel className="p-3" scrollable={false}>
            <p className="text-xs text-muted">Selected source</p>
            <p className="truncate text-sm font-medium text-primary">{sourcePath}</p>
          </Panel>
        ) : null}
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </div>

      <ProgressDialog
        open={workerJob.running}
        title="Converting to PDF"
        message={workerJob.message}
        progress={workerJob.percent}
        onCancel={() => void workerJob.cancel()}
      />
    </ToolWorkspace>
  );
}
