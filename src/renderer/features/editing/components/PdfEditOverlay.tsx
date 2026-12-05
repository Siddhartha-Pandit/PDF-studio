import { useRef, useState, type PointerEvent } from 'react';
import type { IBoundingBox, IPageMetrics, ITextSpan } from '@shared/domain';
import { cn } from '@renderer/lib';
import {
  pdfRectToScreenRect,
  screenPointToPdfPoint,
  screenRectToPdfRect,
} from '@renderer/features/annotations';
import type { ISelectedEditTarget } from '../store';

export interface IPdfEditOverlayProps {
  readonly documentId: string;
  readonly pageNumber: number;
  readonly pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>;
  readonly scale: number;
  readonly activeToolId: string | null;
  readonly selectedTarget: ISelectedEditTarget | null;
  readonly onResolveTextSpans?: (
    documentId: string,
    pageNumber: number,
  ) => Promise<readonly ITextSpan[]>;
  readonly onSelectTarget: (target: ISelectedEditTarget) => void;
}

const REGION_TOOLS = new Set(['edit.addImage', 'edit.image', 'edit.link', 'edit.crop']);

export function PdfEditOverlay({
  documentId,
  pageNumber,
  pageMetrics,
  scale,
  activeToolId,
  selectedTarget,
  onResolveTextSpans,
  onSelectTarget,
}: IPdfEditOverlayProps): JSX.Element {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  const isCanvasEditTool =
    activeToolId === 'edit.text' ||
    activeToolId === 'edit.addText' ||
    (activeToolId !== null && REGION_TOOLS.has(activeToolId));

  const getLocalPoint = (event: PointerEvent<HTMLDivElement>): { x: number; y: number } => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, event.clientX - rect.left),
      y: Math.max(0, event.clientY - rect.top),
    };
  };

  const handlePointerDown = async (event: PointerEvent<HTMLDivElement>): Promise<void> => {
    if (!isCanvasEditTool) return;
    const pt = getLocalPoint(event);

    if (activeToolId && REGION_TOOLS.has(activeToolId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragOrigin(pt);
      setDragCurrent(pt);
      return;
    }

    const pdfPt = screenPointToPdfPoint(pt, pageMetrics, scale);

    if (activeToolId === 'edit.addText') {
      onSelectTarget({
        documentId,
        pageNumber,
        blockId: `new-text-${Date.now()}`,
        bbox: {
          x: Math.max(24, pdfPt.x),
          y: Math.max(24, pdfPt.y - 24),
          width: 240,
          height: 28,
        },
        text: 'New PDF text block',
        fontName: 'Helvetica',
        fontSizePt: 12,
        isNewBlock: true,
      });
      return;
    }

    if (activeToolId === 'edit.text') {
      const spans = onResolveTextSpans ? await onResolveTextSpans(documentId, pageNumber) : [];
      const nearest = findNearestTextSpan(spans, pdfPt);
      if (nearest) {
        onSelectTarget({
          documentId,
          pageNumber,
          blockId: `span-${pageNumber}-${Math.round(nearest.bbox.x)}-${Math.round(nearest.bbox.y)}`,
          bbox: {
            x: nearest.bbox.x,
            y: nearest.bbox.y,
            width: Math.max(120, nearest.bbox.width),
            height: Math.max(14, nearest.bbox.height),
          },
          text: nearest.text,
          fontName: nearest.fontName,
          fontSizePt: Math.max(10, Math.min(20, Math.round(nearest.bbox.height) || 12)),
          isNewBlock: false,
        });
      } else {
        onSelectTarget({
          documentId,
          pageNumber,
          blockId: `block-${Date.now()}`,
          bbox: {
            x: Math.max(24, pdfPt.x),
            y: Math.max(24, pdfPt.y - 24),
            width: 260,
            height: 24,
          },
          text: 'Edited text content',
          fontName: 'Helvetica',
          fontSizePt: 12,
          isNewBlock: false,
        });
      }
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!dragOrigin) return;
    setDragCurrent(getLocalPoint(event));
  };

  const handlePointerUp = (): void => {
    if (!dragOrigin || !dragCurrent || !activeToolId) return;
    const x = Math.min(dragOrigin.x, dragCurrent.x);
    const y = Math.min(dragOrigin.y, dragCurrent.y);
    const width = Math.max(48, Math.abs(dragCurrent.x - dragOrigin.x));
    const height = Math.max(24, Math.abs(dragCurrent.y - dragOrigin.y));

    const pdfBox = screenRectToPdfRect({ x, y, width, height }, pageMetrics, scale);
    onSelectTarget({
      documentId,
      pageNumber,
      blockId: `region-${Date.now()}`,
      bbox: pdfBox,
      text: '',
      isNewBlock: true,
    });

    setDragOrigin(null);
    setDragCurrent(null);
  };

  const selectedOnPage =
    selectedTarget &&
    selectedTarget.documentId === documentId &&
    selectedTarget.pageNumber === pageNumber
      ? pdfRectToScreenRect(selectedTarget.bbox, pageMetrics, scale)
      : null;

  return (
    <div
      ref={overlayRef}
      onPointerDown={(e) => void handlePointerDown(e)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={cn(
        'absolute inset-0 z-[4]',
        isCanvasEditTool ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none',
      )}
    >
      {selectedOnPage ? (
        <div
          style={{
            left: `${selectedOnPage.x}px`,
            top: `${selectedOnPage.y}px`,
            width: `${Math.max(24, selectedOnPage.width)}px`,
            height: `${Math.max(16, selectedOnPage.height)}px`,
          }}
          className="pointer-events-none absolute rounded-xs border-2 border-accent bg-accent-subtle"
        />
      ) : null}

      {dragOrigin && dragCurrent ? (
        <div
          style={{
            left: `${Math.min(dragOrigin.x, dragCurrent.x)}px`,
            top: `${Math.min(dragOrigin.y, dragCurrent.y)}px`,
            width: `${Math.abs(dragCurrent.x - dragOrigin.x)}px`,
            height: `${Math.abs(dragCurrent.y - dragOrigin.y)}px`,
          }}
          className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent-subtle"
        />
      ) : null}
    </div>
  );
}

function findNearestTextSpan(
  spans: readonly ITextSpan[],
  pt: { readonly x: number; readonly y: number },
): ITextSpan | null {
  let best: ITextSpan | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const span of spans) {
    const box: IBoundingBox = span.bbox;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const dist = Math.hypot(cx - pt.x, cy - pt.y);
    if (dist < bestDist && dist < 140) {
      bestDist = dist;
      best = span;
    }
  }
  return best;
}
