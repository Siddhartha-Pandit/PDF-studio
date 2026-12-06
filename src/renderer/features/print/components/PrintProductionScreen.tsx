import { Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IPrintProductionScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onOpenOutputFile?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function PrintProductionScreen({
  activeTab,
  isRealPdf = false,
  onOpenOutputFile,
  onBack,
}: IPrintProductionScreenProps): JSX.Element {
  const [cyan, setCyan] = useState(true);
  const [magenta, setMagenta] = useState(true);
  const [yellow, setYellow] = useState(true);
  const [black, setBlack] = useState(true);
  const [showBleed, setShowBleed] = useState(true);
  const [addCropMarks, setAddCropMarks] = useState(true);
  const [enableOverprint, setEnableOverprint] = useState(false);
  const [bleedPt, setBleedPt] = useState('9');
  const [info, setInfo] = useState<{
    readonly trimWidthIn: number;
    readonly trimHeightIn: number;
    readonly bleedIn: number;
    readonly colorSpaces: readonly string[];
    readonly hasOverprint: boolean;
  }>({
    trimWidthIn: 8.5,
    trimHeightIn: 11,
    bleedIn: 0.125,
    colorSpaces: ['DeviceRGB'],
    hasOverprint: false,
  });
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const inspectCurrent = useCallback(async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.pro) {
      return;
    }
    const res = await window.pdfStudio.pro.inspectPrint({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
    });
    if (res.ok) {
      setInfo(res.value);
    }
  }, [activeTab, isRealPdf]);

  useEffect(() => {
    void inspectCurrent();
  }, [inspectCurrent]);

  const handleExportPress = async (): Promise<void> => {
    if (
      !isRealPdf ||
      !activeTab?.filePath ||
      !window.pdfStudio?.pro ||
      !window.pdfStudio?.editing
    ) {
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to export a press-ready PDF.');
      return;
    }

    const stem = activeTab.title.replace(/\.pdf$/i, '');
    const picked = await window.pdfStudio.editing.pickSavePdf(`${stem}-press.pdf`);
    if (!picked.ok || !picked.value) return;

    setBusy(true);
    const res = await window.pdfStudio.pro.exportPressPdf({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      bleedPt: Math.max(0, Math.min(72, Number.parseFloat(bleedPt) || 9)),
      addCropMarks,
      enableOverprint,
      outputPath: picked.value,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setStatusMessage(`Exported press-ready PDF to ${res.value}`);
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value);
    }
  };

  const activePlates = [cyan && 'C', magenta && 'M', yellow && 'Y', black && 'K'].filter(Boolean);
  const totalInkEstimate = activePlates.length * 60;

  return (
    <ToolWorkspace
      title="Print Production"
      subtitle="CMYK ink separations, overprint preview, and Trim/Bleed boxes"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Printer size={14} />}
          disabled={busy}
          onClick={() => void handleExportPress()}
        >
          Export Press PDF
        </Button>
      }
    >
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="p-4" scrollable={false}>
          <Panel.Header title="Ink Plates (CMYK)" />
          <PropertyRow
            label="Process Cyan"
            control={<Switch size="sm" checked={cyan} aria-label="Cyan" onCheckedChange={setCyan} />}
          />
          <PropertyRow
            label="Process Magenta"
            control={
              <Switch size="sm" checked={magenta} aria-label="Magenta" onCheckedChange={setMagenta} />
            }
          />
          <PropertyRow
            label="Process Yellow"
            control={
              <Switch size="sm" checked={yellow} aria-label="Yellow" onCheckedChange={setYellow} />
            }
          />
          <PropertyRow
            label="Process Black"
            control={<Switch size="sm" checked={black} aria-label="Black" onCheckedChange={setBlack} />}
          />
        </Panel>

        <Panel className="space-y-2 p-4" scrollable={false}>
          <Panel.Header title="Page Boxes & Marks" />
          <PropertyRow
            label="Show Trim & Bleed Boxes"
            control={
              <Switch
                size="sm"
                checked={showBleed}
                aria-label="Show Trim & Bleed Boxes"
                onCheckedChange={setShowBleed}
              />
            }
          />
          <PropertyRow
            label="Draw Crop Marks"
            control={
              <Switch
                size="sm"
                checked={addCropMarks}
                aria-label="Draw Crop Marks"
                onCheckedChange={setAddCropMarks}
              />
            }
          />
          <PropertyRow
            label="Enable Overprint ExtGState"
            control={
              <Switch
                size="sm"
                checked={enableOverprint}
                aria-label="Enable Overprint"
                onCheckedChange={setEnableOverprint}
              />
            }
          />
          <PropertyRow
            label="Bleed Margin (pt)"
            control={
              <Input
                size="sm"
                type="number"
                min={0}
                max={72}
                className="w-20"
                aria-label="Bleed points"
                value={bleedPt}
                onChange={(e) => setBleedPt(e.target.value)}
              />
            }
          />
          {showBleed ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="neutral">
                Trim: {info.trimWidthIn} × {info.trimHeightIn} in
              </Badge>
              <Badge variant="neutral">Bleed: {info.bleedIn} in</Badge>
              <Badge variant="subtle">Total Ink: {totalInkEstimate}%</Badge>
              <Badge variant="outline">{info.colorSpaces.join(', ')}</Badge>
            </div>
          ) : null}
          {statusMessage ? (
            <div className="pt-2">
              <Badge variant="accent">{statusMessage}</Badge>
            </div>
          ) : null}
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
