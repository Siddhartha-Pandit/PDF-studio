import type { IBoundingBox, IPageMetrics } from '@shared/domain';

export interface IScreenPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Converts a CSS-pixel point (origin top-left of rendered page) to PDF point
 * coordinates (origin bottom-left, unrotated PDF page space).
 */
export function screenPointToPdfPoint(
  point: IScreenPoint,
  pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>,
  scale: number,
): IScreenPoint {
  const safeScale = scale > 0 ? scale : 1;
  const vx = point.x / safeScale;
  const vy = point.y / safeScale;

  switch (pageMetrics.rotation) {
    case 90:
      return {
        x: vy,
        y: vx,
      };
    case 180:
      return {
        x: pageMetrics.widthPt - vx,
        y: vy,
      };
    case 270:
      return {
        x: pageMetrics.heightPt - vy,
        y: pageMetrics.widthPt - vx,
      };
    case 0:
    default:
      return {
        x: vx,
        y: pageMetrics.heightPt - vy,
      };
  }
}

/**
 * Converts a PDF-space point (origin bottom-left) into CSS-pixel coordinates
 * (origin top-left of rendered page).
 */
export function pdfPointToScreenPoint(
  point: IScreenPoint,
  pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>,
  scale: number,
): IScreenPoint {
  const safeScale = scale > 0 ? scale : 1;

  switch (pageMetrics.rotation) {
    case 90:
      return {
        x: point.y * safeScale,
        y: point.x * safeScale,
      };
    case 180:
      return {
        x: (pageMetrics.widthPt - point.x) * safeScale,
        y: point.y * safeScale,
      };
    case 270:
      return {
        x: (pageMetrics.widthPt - point.y) * safeScale,
        y: (pageMetrics.heightPt - point.x) * safeScale,
      };
    case 0:
    default:
      return {
        x: point.x * safeScale,
        y: (pageMetrics.heightPt - point.y) * safeScale,
      };
  }
}

/**
 * Converts a DOM screen rectangle (top-left origin, CSS px) into PDF-space
 * bounding box (bottom-left origin, PDF points).
 */
export function screenRectToPdfRect(
  rect: IBoundingBox,
  pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>,
  scale: number,
): IBoundingBox {
  const p1 = screenPointToPdfPoint({ x: rect.x, y: rect.y }, pageMetrics, scale);
  const p2 = screenPointToPdfPoint(
    { x: rect.x + rect.width, y: rect.y + rect.height },
    pageMetrics,
    scale,
  );
  const minX = Math.min(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxX = Math.max(p1.x, p2.x);
  const maxY = Math.max(p1.y, p2.y);

  return {
    x: roundCoord(minX),
    y: roundCoord(minY),
    width: roundCoord(maxX - minX),
    height: roundCoord(maxY - minY),
  };
}

/**
 * Converts a PDF-space rectangle (bottom-left origin, PDF points) into a DOM
 * screen rectangle (top-left origin, CSS px).
 */
export function pdfRectToScreenRect(
  rect: IBoundingBox,
  pageMetrics: Pick<IPageMetrics, 'widthPt' | 'heightPt' | 'rotation'>,
  scale: number,
): IBoundingBox {
  const p1 = pdfPointToScreenPoint({ x: rect.x, y: rect.y }, pageMetrics, scale);
  const p2 = pdfPointToScreenPoint(
    { x: rect.x + rect.width, y: rect.y + rect.height },
    pageMetrics,
    scale,
  );
  const minX = Math.min(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxX = Math.max(p1.x, p2.x);
  const maxY = Math.max(p1.y, p2.y);

  return {
    x: roundCoord(minX),
    y: roundCoord(minY),
    width: roundCoord(maxX - minX),
    height: roundCoord(maxY - minY),
  };
}

/**
 * Extracts per-line client rectangles of a DOM Selection relative to a page element.
 */
export function domSelectionToScreenRects(
  selection: Selection | null,
  pageElement: HTMLElement | null,
): readonly IBoundingBox[] {
  if (!selection || selection.rangeCount === 0 || !pageElement) {
    return [];
  }
  const range = selection.getRangeAt(0);
  if (!pageElement.contains(range.commonAncestorContainer)) {
    return [];
  }
  const pageBox = pageElement.getBoundingClientRect();
  const clientRects = Array.from(range.getClientRects());

  const merged: IBoundingBox[] = [];
  for (const r of clientRects) {
    if (r.width < 1 || r.height < 1) continue;
    merged.push({
      x: roundCoord(r.left - pageBox.left),
      y: roundCoord(r.top - pageBox.top),
      width: roundCoord(r.width),
      height: roundCoord(r.height),
    });
  }
  return merged;
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}
