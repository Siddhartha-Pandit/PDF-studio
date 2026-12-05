import { Eraser, FileKey2, PenTool, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { IDocumentTab, ISignatureRecord } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IFillSignScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function FillSignScreen({
  activeTab,
  isRealPdf,
  onReloadFilePath,
  onBack,
}: IFillSignScreenProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [typedSignature, setTypedSignature] = useState('Alex Rivera');
  const [pageNumber, setPageNumber] = useState(String(activeTab?.currentPage ?? 1));
  const [reason, setReason] = useState('Approved and reviewed');
  const [location, setLocation] = useState('Local Workstation');
  const [pfxPath, setPfxPath] = useState<string>('');
  const [passphrase, setPassphrase] = useState('');
  const [signatures, setSignatures] = useState<readonly ISignatureRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadSignatures = useCallback(async (): Promise<void> => {
    const filePath = activeTab?.filePath;
    if (!isRealPdf || !activeTab || !filePath || !window.pdfStudio?.security) {
      setSignatures([]);
      return;
    }
    const res = await window.pdfStudio.security.listSignatures({
      documentId: activeTab.id,
      filePath,
    });
    if (res.ok) {
      setSignatures(res.value);
    }
  }, [activeTab, isRealPdf]);

  useEffect(() => {
    void loadSignatures();
  }, [loadSignatures]);

  const startDraw = (event: PointerEvent<HTMLCanvasElement>): void => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    drawingRef.current = true;
    setHasDrawing(true);
    ctx.strokeStyle = '#191919';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(event.clientX - rect.left, event.clientY - rect.top);
  };

  const moveDraw = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(event.clientX - rect.left, event.clientY - rect.top);
    ctx.stroke();
  };

  const endDraw = (): void => {
    drawingRef.current = false;
  };

  const clearPad = (): void => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasDrawing(false);
    setStatusMessage(null);
  };

  const handleApplyVisual = async (): Promise<void> => {
    const targetPage = Math.max(1, Number.parseInt(pageNumber, 10) || 1);
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage(`Visual signature placed on Page ${targetPage} (sample preview)`);
      return;
    }

    const pngDataUrl = hasDrawing ? canvasRef.current?.toDataURL('image/png') : undefined;
    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.applyVisualSignature({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      pageNumber: targetPage,
      bbox: { x: 72, y: 72, width: 180, height: 64 },
      ...(pngDataUrl ? { pngDataUrl } : { typedText: typedSignature }),
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setStatusMessage(`Visual signature embedded onto Page ${targetPage}.`);
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  const handlePickPfx = async (): Promise<void> => {
    if (!window.pdfStudio?.security) return;
    const res = await window.pdfStudio.security.pickCertificate();
    if (res.ok && res.value) {
      setPfxPath(res.value);
    }
  };

  const handleCertificateSign = async (): Promise<void> => {
    const targetPage = Math.max(1, Number.parseInt(pageNumber, 10) || 1);
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Open a real PDF via Ctrl+O to apply an X.509 incremental signature.');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.signDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      ...(pfxPath.trim() ? { pfxPath: pfxPath.trim() } : {}),
      passphrase,
      reason: reason.trim() || 'Approved',
      ...(location.trim() ? { location: location.trim() } : {}),
      commonName: typedSignature.trim() || 'PDF Studio Signer',
      visualRect: {
        pageNumber: targetPage,
        bbox: { x: 72, y: Math.max(36, 40 + signatures.length * 56), width: 200, height: 48 },
      },
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setStatusMessage(
      `Incremental X.509 signature applied by ${res.value.signature.signerName} (${res.value.signature.valid ? 'Verified' : 'Unverified'}).`,
    );
    await loadSignatures();
    if (onReloadFilePath) {
      await onReloadFilePath(res.value.outputPath);
    }
  };

  return (
    <ToolWorkspace
      title="Fill & Sign"
      subtitle="Draw or type visual signatures or apply X.509 certificate incremental signatures"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<PenTool size={14} />}
            disabled={busy}
            onClick={() => void handleApplyVisual()}
          >
            Place Visual Signature
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<ShieldCheck size={14} />}
            disabled={busy}
            onClick={() => void handleCertificateSign()}
          >
            Sign with X.509 Cert
          </Button>
        </div>
      }
    >
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="p-4" scrollable={false}>
          <Panel.Header
            title="Signature Pad"
            subtitle="Draw with mouse or stylus"
            actions={
              <Button size="sm" variant="ghost" leadingIcon={<Eraser size={13} />} onClick={clearPad}>
                Clear
              </Button>
            }
          />
          <canvas
            ref={canvasRef}
            width={340}
            height={150}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            onPointerLeave={endDraw}
            aria-label="Signature drawing pad"
            className="mt-3 w-full cursor-crosshair rounded-control border border-strong bg-page"
          />
        </Panel>

        <Panel className="p-4" scrollable={false}>
          <Panel.Header title="Typed Signer & Placement" />
          <div className="mt-3 space-y-3">
            <Input
              aria-label="Full name for signature"
              value={typedSignature}
              onChange={(e) => setTypedSignature(e.target.value)}
            />
            <div className="rounded-control border border-default bg-page p-4 text-center">
              <p className="font-serif text-xl italic text-primary">{typedSignature || 'Signature'}</p>
            </div>
            <PropertyRow
              label="Target Page"
              control={
                <Input
                  size="sm"
                  type="number"
                  min={1}
                  className="w-24"
                  aria-label="Signature target page"
                  value={pageNumber}
                  onChange={(e) => setPageNumber(e.target.value)}
                />
              }
            />
          </div>
        </Panel>

        <Panel className="p-4 md:col-span-2" scrollable={false}>
          <Panel.Header
            title="X.509 Certificate Signature (Incremental Save)"
            subtitle="Preserves previous signatures intact via PDF incremental revision"
            actions={
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<FileKey2 size={14} />}
                onClick={() => void handlePickPfx()}
              >
                Choose .PFX / .P12
              </Button>
            }
          />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PropertyRow
              label="PFX Certificate"
              control={
                <Input
                  size="sm"
                  className="w-52"
                  placeholder="Optional (auto self-signed cert)"
                  value={pfxPath}
                  onChange={(e) => setPfxPath(e.target.value)}
                />
              }
            />
            <PropertyRow
              label="PFX Passphrase"
              control={
                <Input
                  size="sm"
                  type="password"
                  className="w-44"
                  placeholder="Optional"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                />
              }
            />
            <PropertyRow
              label="Signing Reason"
              control={
                <Input
                  size="sm"
                  className="w-52"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              }
            />
            <PropertyRow
              label="Location"
              control={
                <Input
                  size="sm"
                  className="w-44"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              }
            />
          </div>

          {signatures.length > 0 ? (
            <div className="mt-4 space-y-1.5 border-t border-default pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Embedded Signatures ({signatures.length})
              </p>
              {signatures.map((sig) => (
                <div
                  key={sig.id}
                  className="flex items-center justify-between rounded-control border border-default bg-page px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-primary">{sig.signerName}</span>
                    <span className="ml-2 text-muted">• {sig.reason}</span>
                  </div>
                  <Badge variant={sig.valid ? 'accent' : 'outline'}>
                    {sig.valid ? 'Valid SHA-256' : 'Invalid'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}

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
