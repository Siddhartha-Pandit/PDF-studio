import { useEffect, useRef, type ReactNode } from 'react';
import type { IBoundingBox, IPageMetrics } from '@shared/domain';
import { Badge, Skeleton } from '@renderer/design-system';
import { cn } from '@renderer/lib';
import { pdfjsEngine } from '../pdfjsEngine';
import '../pdfTextLayer.css';

export interface IPdfPageViewProps {
  readonly sessionId: string;
  readonly pageNumber: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly rotation: 0 | 90 | 180 | 270;
  readonly scale: number;
  readonly isActivePage: boolean;
  readonly isVisibleInWindow: boolean;
  readonly onSelectPage: (pageNumber: number) => void;
  readonly onTextSelected: (
    text: string,
    pageNumber: number,
    screenRects: readonly IBoundingBox[],
    metrics: IPageMetrics,
    scale: number,
  ) => void;
  readonly renderOverlay?: (metrics: IPageMetrics, scale: number) => ReactNode;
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
  rotation,
  scale,
  isActivePage,
  isVisibleInWindow,
  onSelectPage,
  onTextSelected,
  renderOverlay,
}: IPdfPageViewProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const pixelWidth = Math.max(120, Math.round(widthPt * scale));
  const pixelHeight = Math.max(160, Math.round(heightPt * scale));
  const metrics: IPageMetrics = { pageNumber, widthPt, heightPt, rotation };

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
    const selection = window.getSelection();
    const selected = selection?.toString().trim() ?? '';
    const pageEl = containerRef.current;
    if (selected.length > 0 && selection && selection.rangeCount > 0 && pageEl) {
      const pageBox = pageEl.getBoundingClientRect();
      const rects = Array.from(selection.getRangeAt(0).getClientRects())
        .filter((r) => r.width >= 1 && r.height >= 1)
        .map((r) => ({
          x: r.left - pageBox.left,
          y: r.top - pageBox.top,
          width: r.width,
          height: r.height,
        }));
      onTextSelected(selected, pageNumber, rects, metrics, scale);
    }
  };

  return (
    <div
      ref={containerRef}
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
          {renderOverlay ? renderOverlay(metrics, scale) : null}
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
