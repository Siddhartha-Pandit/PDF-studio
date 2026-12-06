import { PdfjsEngine } from '@renderer/features/viewer';

export interface IPixelDiffStats {
  readonly diffCount: number;
  readonly totalPixels: number;
  readonly diffPercent: number;
}

/**
 * Computes a pixel-by-pixel RGBA visual diff between two page bitmaps.
 */
export function computeRgbaPixelDiff(
  left: ImageData,
  right: ImageData,
  outBuffer: Uint8ClampedArray,
  threshold = 28,
): IPixelDiffStats {
  const width = Math.min(left.width, right.width);
  const height = Math.min(left.height, right.height);
  const totalPixels = Math.max(1, width * height);
  let diffCount = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const li = (y * left.width + x) * 4;
      const ri = (y * right.width + x) * 4;
      const oi = (y * width + x) * 4;

      const lr = left.data[li] ?? 255;
      const lg = left.data[li + 1] ?? 255;
      const lb = left.data[li + 2] ?? 255;

      const rr = right.data[ri] ?? 255;
      const rg = right.data[ri + 1] ?? 255;
      const rb = right.data[ri + 2] ?? 255;

      const delta = Math.abs(lr - rr) + Math.abs(lg - rg) + Math.abs(lb - rb);
      if (delta > threshold) {
        diffCount += 1;
        outBuffer[oi] = 219;
        outBuffer[oi + 1] = 92;
        outBuffer[oi + 2] = 3;
        outBuffer[oi + 3] = 255;
      } else {
        const luma = Math.round((lr + lg + lb) * 0.1 + 178);
        outBuffer[oi] = luma;
        outBuffer[oi + 1] = luma;
        outBuffer[oi + 2] = luma;
        outBuffer[oi + 3] = 255;
      }
    }
  }

  return {
    diffCount,
    totalPixels,
    diffPercent: Number(((diffCount / totalPixels) * 100).toFixed(2)),
  };
}

/**
 * Renders the specified page of two PDF files onto offscreen canvases and paints a pixel diff heatmap.
 */
export async function renderComparePagePixelDiff(
  leftFilePath: string,
  rightFilePath: string,
  pageNumber: number,
  targetCanvas: HTMLCanvasElement,
): Promise<IPixelDiffStats | null> {
  const engine = new PdfjsEngine();
  const leftId = `cmp-left-${Date.now()}`;
  const rightId = `cmp-right-${Date.now()}`;

  try {
    const [leftOpen, rightOpen] = await Promise.all([
      engine.openSession({ sessionId: leftId, filePath: leftFilePath }),
      engine.openSession({ sessionId: rightId, filePath: rightFilePath }),
    ]);
    if (!leftOpen.ok || !rightOpen.ok) {
      return null;
    }

    const leftCanvas = document.createElement('canvas');
    const rightCanvas = document.createElement('canvas');
    const [lRender, rRender] = await Promise.all([
      engine.renderPageToCanvas(
        leftId,
        Math.min(pageNumber, leftOpen.value.pageCount),
        1,
        leftCanvas,
      ),
      engine.renderPageToCanvas(
        rightId,
        Math.min(pageNumber, rightOpen.value.pageCount),
        1,
        rightCanvas,
      ),
    ]);
    if (!lRender.ok || !rRender.ok) {
      return null;
    }

    const lCtx = leftCanvas.getContext('2d');
    const rCtx = rightCanvas.getContext('2d');
    const tCtx = targetCanvas.getContext('2d');
    if (!lCtx || !rCtx || !tCtx) {
      return null;
    }

    const width = Math.max(1, Math.min(leftCanvas.width, rightCanvas.width));
    const height = Math.max(1, Math.min(leftCanvas.height, rightCanvas.height));
    targetCanvas.width = width;
    targetCanvas.height = height;

    const lImg = lCtx.getImageData(0, 0, leftCanvas.width, leftCanvas.height);
    const rImg = rCtx.getImageData(0, 0, rightCanvas.width, rightCanvas.height);
    const outImg = tCtx.createImageData(width, height);
    const stats = computeRgbaPixelDiff(lImg, rImg, outImg.data);
    tCtx.putImageData(outImg, 0, 0);
    return stats;
  } finally {
    engine.closeSession(leftId);
    engine.closeSession(rightId);
  }
}
