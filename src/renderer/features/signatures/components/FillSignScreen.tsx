import { Eraser, PenTool } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { Badge, Button, Input, Panel, ToolWorkspace } from '@renderer/design-system';

export interface IFillSignScreenProps {
  readonly onBack: () => void;
}

export function FillSignScreen({ onBack }: IFillSignScreenProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [typedSignature, setTypedSignature] = useState('Alex Rivera');
  const [applied, setApplied] = useState(false);

  const startDraw = (event: PointerEvent<HTMLCanvasElement>): void => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    drawingRef.current = true;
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
    setApplied(false);
  };

  return (
    <ToolWorkspace
      title="Fill & Sign"
      subtitle="Draw or type a signature and place it on the page"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<PenTool size={14} />}
          onClick={() => setApplied(true)}
        >
          Apply Signature
        </Button>
      }
    >
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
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
          <Panel.Header title="Typed Signature & Initials" />
          <div className="mt-3 space-y-3">
            <Input
              aria-label="Full name for signature"
              value={typedSignature}
              onChange={(e) => setTypedSignature(e.target.value)}
            />
            <div className="rounded-control border border-default bg-page p-4 text-center">
              <p className="font-serif text-xl italic text-primary">{typedSignature || 'Signature'}</p>
            </div>
            {applied ? <Badge variant="accent">Signature placed on Page 3</Badge> : null}
          </div>
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
