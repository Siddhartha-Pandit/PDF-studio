import { Minimize2 } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Panel,
  Progress,
  ProgressDialog,
  PropertyRow,
  Select,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';
import { useWorkerJob } from '@renderer/lib';

export interface IOptimizeScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onBack: () => void;
}

export function OptimizeScreen({
  activeTab,
  isRealPdf,
  onBack,
}: IOptimizeScreenProps): JSX.Element {
  const [preset, setPreset] = useState<'screen' | 'balanced' | 'print'>('balanced');
  const [stripMeta, setStripMeta] = useState(true);
  const [resultSummary, setResultSummary] = useState<string | null>(null);
  const [savingsPercent, setSavingsPercent] = useState<number>(0);
  const workerJob = useWorkerJob();

  const handleCompress = async (): Promise<void> => {
    const workerBridge = window.pdfStudio?.worker;
    const editingBridge = window.pdfStudio?.editing;
    if (!isRealPdf || !activeTab || !workerBridge || !editingBridge) {
      setSavingsPercent(72);
      setResultSummary('Sample compression: 2.4 MB -> 680 KB (-72%)');
      return;
    }

    const out = await editingBridge.pickSavePdf(`Compressed_${activeTab.title}`);
    if (!out.ok || !out.value) return;

    const res = await workerJob.run('Compressing PDF object streams...', (jobId) =>
      workerBridge.compressPdf({
        jobId,
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        outputPath: out.value ?? '',
        preset,
        stripMetadata: stripMeta,
      }),
    );

    if (!res) return;
    if (res.ok) {
      const origKb = Math.max(1, Math.round(res.value.originalBytes / 1024));
      const compKb = Math.max(1, Math.round(res.value.compressedBytes / 1024));
      const pct = Math.max(
        0,
        Math.round(((res.value.originalBytes - res.value.compressedBytes) / Math.max(1, res.value.originalBytes)) * 100),
      );
      setSavingsPercent(pct);
      setResultSummary(`Saved to ${res.value.outputPath} (${origKb} KB -> ${compKb} KB, -${pct}%)`);
    } else {
      setResultSummary(res.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="Optimize & Compress"
      subtitle="Shrink PDF size via object stream compression and metadata cleanup"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          disabled={workerJob.running}
          leadingIcon={<Minimize2 size={14} />}
          onClick={() => void handleCompress()}
        >
          Compress PDF
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <PropertyRow
          label="Compression Preset"
          control={
            <Select
              value={preset}
              onValueChange={(v) => setPreset(v as 'screen' | 'balanced' | 'print')}
            >
              <Select.Trigger aria-label="Compression Preset" size="sm" className="w-44">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="screen">Smallest (72 DPI)</Select.Item>
                <Select.Item value="balanced">Balanced (150 DPI)</Select.Item>
                <Select.Item value="print">Print Quality (300 DPI)</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <PropertyRow
          label="Strip Unused Metadata"
          control={
            <Switch
              size="sm"
              checked={stripMeta}
              aria-label="Strip Unused Metadata"
              onCheckedChange={setStripMeta}
            />
          }
        />
        <div className="space-y-1.5 rounded-control border border-default bg-panel p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span>Compression status</span>
            <Badge variant={resultSummary ? 'accent' : 'neutral'}>
              {resultSummary ?? 'Ready to compress'}
            </Badge>
          </div>
          <Progress value={savingsPercent} size="sm" label="Compression savings" />
        </div>
      </Panel>

      <ProgressDialog
        open={workerJob.running}
        title="Compressing PDF"
        message={workerJob.message}
        progress={workerJob.percent}
        onCancel={() => void workerJob.cancel()}
      />
    </ToolWorkspace>
  );
}
