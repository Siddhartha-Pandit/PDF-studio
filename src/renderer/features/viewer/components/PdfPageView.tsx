import { useEffect, useRef } from 'react';
import { Badge, Skeleton } from '@renderer/design-system';
import { cn } from '@renderer/lib';
import { pdfjsEngine } from '../pdfjsEngine';
import '../pdfTextLayer.css';

export interface IPdfPageViewProps {
  readonly sessionId: string;
  readonly pageNumber: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly scale: number;
  readonly isActivePage: boolean;
  readonly isVisibleInWindow: boolean;
  readonly onSelectPage: (pageNumber: number) => void;
  readonly onTextSelected: (text: string, pageNumber: number) => void;
}

/**
 * Renders a single PDF.js page canvas + selectable TextLayer when inside the
 * virtualized visible +/- 2 window, or an exact-size Skeleton placeholder otherwise.
 */
export function PdfPageView({
  sessionId,
  pageNumber,
  widthPt,
  heightPt,
  scale,
  isActivePage,
  isVisibleInWindow,
  onSelectPage,
  onTextSelected,
}: IPdfPageViewProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const pixelWidth = Math.max(120, Math.round(widthPt * scale));
  const pixelHeight = Math.max(160, Math.round(heightPt * scale));

  useEffect(() => {
    if (!isVisibleInWindow) {
      return;
    }
    const canvas = canvasRef.current;
    const textLayer = textLayerRef.current;
    if (!canvas) {
      return;
    }

    let cancelled = false;
    void pdfjsEngine
      .renderPageToCanvas(sessionId, pageNumber, scale, canvas, textLayer)
      .then(() => {
        if (cancelled && textLayer) {
          textLayer.replaceChildren();
        }
      });

    return () => {
      cancelled = true;
      pdfjsEngine.cancelRender(sessionId, pageNumber);
    };
  }, [sessionId, pageNumber, scale, isVisibleInWindow]);

  const handleMouseUp = (): void => {
    const selected = window.getSelection()?.toString().trim() ?? '';
    if (selected.length > 0) {
      onTextSelected(selected, pageNumber);
    }
  };

  return (
    <div
      data-page-number={pageNumber}
      onClick={() => onSelectPage(pageNumber)}
      onMouseUp={handleMouseUp}
      style={{ width: pixelWidth, height: pixelHeight }}
      className={cn(
        'relative shrink-0 overflow-hidden rounded-control border bg-page shadow-elevated transition-shadow',
        isActivePage ? 'border-accent' : 'border-default',
      )}
    >
      {isVisibleInWindow ? (
        <>
          <canvas ref={canvasRef} className="block h-full w-full" />
          <div ref={textLayerRef} className="textLayer" />
        </>
      ) : (
        <Skeleton variant="panel" className="h-full w-full rounded-none" />
      )}
      <div className="pointer-events-none absolute bottom-2 right-2 z-10">
        <Badge variant="neutral">p.{pageNumber}</Badge>
      </div>
    </div>
  );
}
