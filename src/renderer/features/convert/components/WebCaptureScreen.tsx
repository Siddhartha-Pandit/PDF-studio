import { Globe } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Panel,
  ProgressDialog,
  PropertyRow,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';
import { useWorkerJob } from '@renderer/lib';

export interface IWebCaptureScreenProps {
  readonly onBack: () => void;
  readonly onOpenCapturedFile?: (filePath: string) => void;
}

export function WebCaptureScreen({
  onBack,
  onOpenCapturedFile,
}: IWebCaptureScreenProps): JSX.Element {
  const [url, setUrl] = useState('https://example.com');
  const [includeBg, setIncludeBg] = useState(true);
  const [landscape, setLandscape] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const workerJob = useWorkerJob();

  const handleCapture = async (): Promise<void> => {
    const workerBridge = window.pdfStudio?.worker;
    const editingBridge = window.pdfStudio?.editing;
    if (!workerBridge || !editingBridge) {
      setStatusMessage(`Sample snapshot staged for ${url}`);
      return;
    }

    const out = await editingBridge.pickSavePdf('Web_Capture.pdf');
    if (!out.ok || !out.value) return;

    const res = await workerJob.run(`Capturing ${url}...`, (jobId) =>
      workerBridge.webCapture({
        jobId,
        url: url.trim(),
        outputPath: out.value ?? '',
        includeBackground: includeBg,
        landscape,
      }),
    );

    if (!res) return;
    if (res.ok) {
      setStatusMessage(`Captured PDF -> ${res.value}`);
      onOpenCapturedFile?.(res.value);
    } else {
      setStatusMessage(res.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="Web Capture"
      subtitle="Convert live web pages and HTML into PDF via Chromium printToPDF"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          disabled={workerJob.running || !url.trim()}
          leadingIcon={<Globe size={14} />}
          onClick={() => void handleCapture()}
        >
          Create PDF
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <Input
          aria-label="Target URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
        />
        <PropertyRow
          label="Print Background Graphics"
          control={
            <Switch
              size="sm"
              checked={includeBg}
              aria-label="Print Background Graphics"
              onCheckedChange={setIncludeBg}
            />
          }
        />
        <PropertyRow
          label="Landscape Orientation"
          control={
            <Switch
              size="sm"
              checked={landscape}
              aria-label="Landscape Orientation"
              onCheckedChange={setLandscape}
            />
          }
        />
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </Panel>

      <ProgressDialog
        open={workerJob.running}
        title="Capturing Web Page"
        message={workerJob.message}
        progress={workerJob.percent}
        onCancel={() => void workerJob.cancel()}
      />
    </ToolWorkspace>
  );
}
