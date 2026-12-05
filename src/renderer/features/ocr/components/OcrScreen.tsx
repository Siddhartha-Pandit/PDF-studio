import { ScanText } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Panel,
  ProgressDialog,
  PropertyRow,
  Select,
  Switch,
  Textarea,
  ToolWorkspace,
} from '@renderer/design-system';
import { useWorkerJob } from '@renderer/lib';
import { renderTabPagesToPng } from '@renderer/features/convert';

export interface IOcrScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function OcrScreen({
  activeTab,
  isRealPdf,
  onReloadFilePath,
  onBack,
}: IOcrScreenProps): JSX.Element {
  const [language, setLanguage] = useState('eng');
  const [dpi, setDpi] = useState('150');
  const [searchableImage, setSearchableImage] = useState(true);
  const [ocrText, setOcrText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const workerJob = useWorkerJob();

  const handleRunOcr = async (): Promise<void> => {
    const bridge = window.pdfStudio?.worker;
    if (!isRealPdf || !activeTab || !bridge) {
      setStatusMessage('Sample OCR preview: open a real PDF via Ctrl+O to run Tesseract worker.');
      return;
    }

    const numericDpi = Number.parseInt(dpi, 10) || 150;
    const scale = numericDpi / 72;
    const pageImages = await renderTabPagesToPng(activeTab, scale);

    const res = await workerJob.run('Starting Tesseract OCR worker...', (jobId) =>
      bridge.runOcr({
        jobId,
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        languages: [language],
        dpi: numericDpi,
        embedTextLayer: searchableImage,
        pageImages,
      }),
    );

    if (!res) return;
    if (res.ok) {
      setOcrText(res.value.extractedText);
      setStatusMessage(
        `Recognized ${res.value.pagesProcessed} page(s)${
          res.value.outputPath ? ' and embedded searchable text layer.' : '.'
        }`,
      );
      if (searchableImage) {
        await onReloadFilePath?.(activeTab.filePath);
      }
    } else {
      setStatusMessage(res.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="OCR Text Recognition"
      subtitle="Recognize scanned pages in an isolated Tesseract utilityProcess worker"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          disabled={workerJob.running}
          leadingIcon={<ScanText size={14} />}
          onClick={() => void handleRunOcr()}
        >
          Recognize Text
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="space-y-3 p-4" scrollable={false}>
          <PropertyRow
            label="Primary Language"
            control={
              <Select value={language} onValueChange={setLanguage}>
                <Select.Trigger aria-label="OCR Language" size="sm" className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="eng">English (eng)</Select.Item>
                  <Select.Item value="deu">German (deu)</Select.Item>
                  <Select.Item value="fra">French (fra)</Select.Item>
                  <Select.Item value="spa">Spanish (spa)</Select.Item>
                  <Select.Item value="jpn">Japanese (jpn)</Select.Item>
                </Select.Content>
              </Select>
            }
          />
          <PropertyRow
            label="Render DPI"
            control={
              <Select value={dpi} onValueChange={setDpi}>
                <Select.Trigger aria-label="OCR DPI" size="sm" className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="150">150 DPI (Fast)</Select.Item>
                  <Select.Item value="300">300 DPI (Standard)</Select.Item>
                </Select.Content>
              </Select>
            }
          />
          <PropertyRow
            label="Embed Searchable Text Layer"
            control={
              <Switch
                size="sm"
                checked={searchableImage}
                aria-label="Embed Searchable Text Layer"
                onCheckedChange={setSearchableImage}
              />
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">
              {activeTab ? `${activeTab.title} • ${activeTab.pageCount} page(s)` : 'No PDF'}
            </Badge>
            {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
          </div>
        </Panel>

        {ocrText ? (
          <Panel className="p-4" scrollable={false}>
            <Panel.Header title="Recognized Text" />
            <Textarea
              readOnly
              value={ocrText}
              aria-label="Recognized OCR text"
              className="mt-2 min-h-[180px] font-mono text-xs"
            />
          </Panel>
        ) : null}
      </div>

      <ProgressDialog
        open={workerJob.running}
        title="Running OCR Worker"
        message={workerJob.message}
        progress={workerJob.percent}
        onCancel={() => void workerJob.cancel()}
      />
    </ToolWorkspace>
  );
}
