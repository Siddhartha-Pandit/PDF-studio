import { Bookmark, MessageSquare, Mic } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import type {
  AnnotationColorKey,
  AnnotationType,
  IAnnotationGeometry,
  IPageMetrics,
} from '@shared/domain';
import { ANNOTATION_COLOR_MAP } from '@renderer/design-system';
import { cn } from '@renderer/lib';
import {
  pdfPointToScreenPoint,
  screenPointToPdfPoint,
  screenRectToPdfRect,
  pdfRectToScreenRect,
  type IScreenPoint,
} from '../coordinateMapping';
import { formatDynamicStampLabel, isDynamicStampPreset } from '../dynamicStamps';

export interface IPdfAnnotationOverlayProps {
  readonly documentId: string;
  readonly pageNumber: number;
  readonly pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>;
  readonly scale: number;
  readonly annotations: readonly IAnnotationGeometry[];
  readonly activeTool: AnnotationType | null;
  readonly activeColor: AnnotationColorKey;
  readonly activeStampLabel: string;
  readonly selectedAnnotationId: string | null;
  readonly onSelectAnnotation: (id: string) => void;
  readonly onCreateAnnotation: (item: Omit<IAnnotationGeometry, 'id' | 'createdAt'>) => void;
}

export function PdfAnnotationOverlay({
  documentId,
  pageNumber,
  pageMetrics,
  scale,
  annotations,
  activeTool,
  activeColor,
  activeStampLabel,
  selectedAnnotationId,
  onSelectAnnotation,
  onCreateAnnotation,
}: IPdfAnnotationOverlayProps): JSX.Element {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [draftPoints, setDraftPoints] = useState<readonly IScreenPoint[]>([]);
  const [shapeOrigin, setShapeOrigin] = useState<IScreenPoint | null>(null);
  const [shapeCurrent, setShapeCurrent] = useState<IScreenPoint | null>(null);

  const isDrawingTool =
    activeTool === 'ink' ||
    activeTool === 'shape' ||
    activeTool === 'note' ||
    activeTool === 'stamp' ||
    activeTool === 'callout' ||
    activeTool === 'voice' ||
    activeTool === 'bookmark';

  const getLocalPoint = (event: PointerEvent<HTMLDivElement>): IScreenPoint => {
    const box = overlayRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return {
      x: Math.max(0, event.clientX - box.left),
      y: Math.max(0, event.clientY - box.top),
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (!isDrawingTool) return;
    const pt = getLocalPoint(event);

    if (activeTool === 'ink') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDraftPoints([pt]);
      return;
    }

    if (activeTool === 'shape') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setShapeOrigin(pt);
      setShapeCurrent(pt);
      return;
    }

    const isDynStamp = activeTool === 'stamp' && isDynamicStampPreset(activeStampLabel);
    const defaultWidth = activeTool === 'callout' ? 160 : isDynStamp ? 190 : activeTool === 'stamp' ? 120 : 26;
    const defaultHeight = activeTool === 'callout' ? 48 : isDynStamp ? 44 : activeTool === 'stamp' ? 32 : 26;
    const pdfRect = screenRectToPdfRect(
      { x: pt.x, y: pt.y, width: defaultWidth, height: defaultHeight },
      pageMetrics,
      scale,
    );

    const quote =
      activeTool === 'stamp'
        ? formatDynamicStampLabel(activeStampLabel, 'You')
        : activeTool === 'callout'
          ? 'Callout annotation'
          : activeTool === 'voice'
            ? 'Voice memo (0:08)'
            : activeTool === 'bookmark'
              ? `Bookmark p.${pageNumber}`
              : 'Page note';

    onCreateAnnotation({
      documentId,
      pageNumber,
      type: activeTool,
      color: activeColor,
      quote,
      comment: activeTool === 'callout' ? 'Callout text' : '',
      author: 'You',
      rects: [pdfRect],
    });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (activeTool === 'ink' && draftPoints.length > 0) {
      setDraftPoints((prev) => [...prev, getLocalPoint(event)]);
    } else if (activeTool === 'shape' && shapeOrigin) {
      setShapeCurrent(getLocalPoint(event));
    }
  };

  const handlePointerUp = (): void => {
    if (activeTool === 'ink' && draftPoints.length > 1) {
      const pdfPoints = draftPoints.map((pt) => screenPointToPdfPoint(pt, pageMetrics, scale));
      const xs = draftPoints.map((p) => p.x);
      const ys = draftPoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const screenBounds = {
        x: minX,
        y: minY,
        width: Math.max(8, Math.max(...xs) - minX),
        height: Math.max(8, Math.max(...ys) - minY),
      };
      onCreateAnnotation({
        documentId,
        pageNumber,
        type: 'ink',
        color: activeColor,
        quote: 'Ink stroke',
        comment: '',
        author: 'You',
        rects: [screenRectToPdfRect(screenBounds, pageMetrics, scale)],
        inkPaths: [pdfPoints],
      });
    } else if (activeTool === 'shape' && shapeOrigin && shapeCurrent) {
      const x = Math.min(shapeOrigin.x, shapeCurrent.x);
      const y = Math.min(shapeOrigin.y, shapeCurrent.y);
      const width = Math.max(24, Math.abs(shapeCurrent.x - shapeOrigin.x));
      const height = Math.max(20, Math.abs(shapeCurrent.y - shapeOrigin.y));
      onCreateAnnotation({
        documentId,
        pageNumber,
        type: 'shape',
        color: activeColor,
        quote: 'Rectangle shape',
        comment: '',
        author: 'You',
        rects: [screenRectToPdfRect({ x, y, width, height }, pageMetrics, scale)],
      });
    }

    setDraftPoints([]);
    setShapeOrigin(null);
    setShapeCurrent(null);
  };

  const pageWidthPx = Math.round(pageMetrics.widthPt * scale);
  const pageHeightPx = Math.round(pageMetrics.heightPt * scale);

  return (
    <div
      ref={overlayRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={cn(
        'absolute inset-0 z-[3]',
        isDrawingTool ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none',
      )}
    >
      {/* Vector layer for Ink strokes */}
      <svg
        width={pageWidthPx}
        height={pageHeightPx}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {annotations
          .filter((ann) => ann.type === 'ink' && ann.inkPaths && ann.inkPaths.length > 0)
          .map((ann) => {
            const colorDef = ANNOTATION_COLOR_MAP[ann.color];
            return ann.inkPaths?.map((path, pathIdx) => {
              const pointsAttr = path
                .map((pt) => {
                  const sp = pdfPointToScreenPoint(pt, pageMetrics, scale);
                  return `${sp.x},${sp.y}`;
                })
                .join(' ');
              return (
                <polyline
                  key={`${ann.id}-ink-${pathIdx}`}
                  fill="none"
                  stroke={colorDef.strokeHex}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pointsAttr}
                />
              );
            });
          })}

        {draftPoints.length > 1 ? (
          <polyline
            fill="none"
            stroke={ANNOTATION_COLOR_MAP[activeColor].strokeHex}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={draftPoints.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        ) : null}

        {shapeOrigin && shapeCurrent ? (
          <rect
            x={Math.min(shapeOrigin.x, shapeCurrent.x)}
            y={Math.min(shapeOrigin.y, shapeCurrent.y)}
            width={Math.abs(shapeCurrent.x - shapeOrigin.x)}
            height={Math.abs(shapeCurrent.y - shapeOrigin.y)}
            fill="none"
            stroke={ANNOTATION_COLOR_MAP[activeColor].strokeHex}
            strokeWidth={2}
          />
        ) : null}
      </svg>

      {/* Positioned DOM overlays for highlights, underlines, strikes, notes, stamps, callouts, shapes */}
      {annotations.map((ann) => {
        if (ann.type === 'ink') return null;
        const colorDef = ANNOTATION_COLOR_MAP[ann.color];
        const isSelected = ann.id === selectedAnnotationId;

        return ann.rects.map((pdfRect, idx) => {
          const rect = pdfRectToScreenRect(pdfRect, pageMetrics, scale);
          const styleBase = {
            left: `${rect.x}px`,
            top: `${rect.y}px`,
            width: `${Math.max(16, rect.width)}px`,
            height: `${Math.max(14, rect.height)}px`,
          };

          if (ann.type === 'highlight') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{
                  ...styleBase,
                  backgroundColor: colorDef.hex,
                  opacity: 0.38,
                }}
                className={cn(
                  'pointer-events-auto absolute rounded-xs',
                  isSelected ? 'ring-2 ring-focus' : '',
                )}
                title={ann.comment || ann.quote}
              />
            );
          }

          if (ann.type === 'underline') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{
                  ...styleBase,
                  borderBottom: `2px solid ${colorDef.strokeHex}`,
                }}
                className="pointer-events-auto absolute"
                title={ann.comment || ann.quote}
              />
            );
          }

          if (ann.type === 'strikethrough') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={styleBase}
                className="pointer-events-auto absolute flex items-center"
                title={ann.comment || ann.quote}
              >
                <span
                  className="block h-0.5 w-full"
                  style={{ backgroundColor: colorDef.strokeHex }}
                />
              </div>
            );
          }

          if (ann.type === 'shape') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{
                  ...styleBase,
                  border: `2px solid ${colorDef.strokeHex}`,
                }}
                className="pointer-events-auto absolute rounded-xs"
                title={ann.quote}
              />
            );
          }

          if (ann.type === 'stamp') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{
                  ...styleBase,
                  border: `2px solid ${colorDef.strokeHex}`,
                  color: colorDef.strokeHex,
                }}
                className="pointer-events-auto absolute flex items-center justify-center whitespace-pre-line rounded-control px-2 py-1 text-center text-xs font-bold uppercase leading-tight tracking-wider"
              >
                {ann.quote}
              </div>
            );
          }

          if (ann.type === 'callout') {
            return (
              <div
                key={`${ann.id}-r${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                style={{
                  ...styleBase,
                  border: `1.5px solid ${colorDef.strokeHex}`,
                  backgroundColor: colorDef.hex,
                }}
                className="pointer-events-auto absolute rounded-control px-2 py-1 text-xs font-medium text-primary shadow-elevated"
              >
                {ann.comment || ann.quote}
              </div>
            );
          }

          // note / voice / bookmark pin
          return (
            <button
              key={`${ann.id}-r${idx}`}
              type="button"
              aria-label={ann.quote}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnnotation(ann.id);
              }}
              style={{
                left: `${rect.x}px`,
                top: `${rect.y}px`,
                backgroundColor: colorDef.hex,
                borderColor: colorDef.strokeHex,
              }}
              className="pointer-events-auto absolute flex h-6 w-6 items-center justify-center rounded-full border text-primary shadow-elevated"
            >
              {ann.type === 'voice' ? (
                <Mic size={12} aria-hidden="true" />
              ) : ann.type === 'bookmark' ? (
                <Bookmark size={12} aria-hidden="true" />
              ) : (
                <MessageSquare size={12} aria-hidden="true" />
              )}
            </button>
          );
        });
      })}
    </div>
  );
}
