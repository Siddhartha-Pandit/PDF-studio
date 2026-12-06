import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { PDFArray, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  err,
  ok,
  type IAppError,
  type IBoundingBox,
  type IComparePageText,
  type ICompareReport,
  type IComparer,
  type IDiffRegion,
  type Result,
} from '@shared/domain';
import { toUint8Array } from '../utils/pdfFileHelpers';

interface IExtractedLine {
  readonly text: string;
  readonly bbox: IBoundingBox;
}

interface IExtractedPage {
  readonly pageNumber: number;
  readonly fullText: string;
  readonly lines: readonly IExtractedLine[];
}

async function extractPagesWithPdfjs(bytes: Uint8Array): Promise<readonly IExtractedPage[]> {
  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    useSystemFonts: true,
  });

  try {
    const proxy = await loadingTask.promise;
    const pages: IExtractedPage[] = [];

    for (let pageNumber = 1; pageNumber <= proxy.numPages; pageNumber += 1) {
      const page = await proxy.getPage(pageNumber);
      const content = await page.getTextContent();
      const lineBuckets = new Map<number, { texts: string[]; minX: number; minY: number; maxX: number; maxY: number }>();

      for (const item of content.items) {
        if (!('str' in item) || item.str.trim().length === 0) continue;
        const [, , , , x = 0, y = 0] = item.transform;
        const w = Math.max(4, item.width || item.str.length * 5);
        const h = Math.max(10, item.height || 12);
        const bucketKey = Math.round(y / 4) * 4;
        const bucket = lineBuckets.get(bucketKey);
        if (bucket) {
          bucket.texts.push(item.str);
          bucket.minX = Math.min(bucket.minX, x);
          bucket.minY = Math.min(bucket.minY, y);
          bucket.maxX = Math.max(bucket.maxX, x + w);
          bucket.maxY = Math.max(bucket.maxY, y + h);
        } else {
          lineBuckets.set(bucketKey, {
            texts: [item.str],
            minX: x,
            minY: y,
            maxX: x + w,
            maxY: y + h,
          });
        }
      }

      const sortedBuckets = Array.from(lineBuckets.entries()).sort((a, b) => b[0] - a[0]);
      const lines: IExtractedLine[] = sortedBuckets.map(([, b]) => ({
        text: b.texts.join(' ').replace(/\s+/g, ' ').trim(),
        bbox: {
          x: b.minX,
          y: b.minY,
          width: Math.max(16, b.maxX - b.minX),
          height: Math.max(12, b.maxY - b.minY),
        },
      }));

      pages.push({
        pageNumber,
        fullText: lines.map((l) => l.text).join('\n'),
        lines,
      });
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

function lcsMatches(left: readonly string[], right: readonly string[]): Set<string> {
  const m = left.length;
  const n = right.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    if (!row || !nextRow) continue;
    for (let j = n - 1; j >= 0; j -= 1) {
      if (left[i] === right[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const matchedPairs = new Set<string>();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (left[i] === right[j]) {
      matchedPairs.add(`${i}:${j}`);
      i += 1;
      j += 1;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return matchedPairs;
}

function summarizeLineDiff(
  pageNumber: number,
  leftLines: readonly IExtractedLine[],
  rightLines: readonly IExtractedLine[],
): IDiffRegion[] {
  const leftTexts = leftLines.map((l) => l.text);
  const rightTexts = rightLines.map((l) => l.text);
  const pairs = lcsMatches(leftTexts, rightTexts);
  const matchedLeft = new Set<number>();
  const matchedRight = new Set<number>();

  for (const key of pairs) {
    const [li, ri] = key.split(':').map((n) => Number.parseInt(n, 10));
    if (typeof li === 'number' && !Number.isNaN(li)) matchedLeft.add(li);
    if (typeof ri === 'number' && !Number.isNaN(ri)) matchedRight.add(ri);
  }

  const removed = leftLines
    .map((line, idx) => ({ line, idx }))
    .filter(({ idx }) => !matchedLeft.has(idx));
  const added = rightLines
    .map((line, idx) => ({ line, idx }))
    .filter(({ idx }) => !matchedRight.has(idx));

  const diffs: IDiffRegion[] = [];
  const pairCount = Math.min(removed.length, added.length);

  for (let k = 0; k < pairCount; k += 1) {
    const rem = removed[k];
    const add = added[k];
    if (!rem || !add) continue;
    diffs.push({
      id: `diff-p${pageNumber}-mod-${k}`,
      pageNumber,
      kind: 'modified',
      summary: `Changed "${rem.line.text.slice(0, 60)}" -> "${add.line.text.slice(0, 60)}"`,
      leftSnippet: rem.line.text,
      rightSnippet: add.line.text,
      bbox: add.line.bbox,
    });
  }

  for (let k = pairCount; k < removed.length; k += 1) {
    const rem = removed[k];
    if (!rem) continue;
    diffs.push({
      id: `diff-p${pageNumber}-rem-${k}`,
      pageNumber,
      kind: 'removed',
      summary: `Removed: "${rem.line.text.slice(0, 80)}"`,
      leftSnippet: rem.line.text,
      bbox: rem.line.bbox,
    });
  }

  for (let k = pairCount; k < added.length; k += 1) {
    const add = added[k];
    if (!add) continue;
    diffs.push({
      id: `diff-p${pageNumber}-add-${k}`,
      pageNumber,
      kind: 'added',
      summary: `Added: "${add.line.text.slice(0, 80)}"`,
      rightSnippet: add.line.text,
      bbox: add.line.bbox,
    });
  }

  return diffs;
}

async function computePageStructureSignatures(bytes: Uint8Array): Promise<readonly string[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    const hasher = createHash('sha256');
    hasher.update(`${Math.round(width)}x${Math.round(height)}:`);
    const contents = page.node.lookup(PDFName.of('Contents'));
    if (contents instanceof PDFRawStream) {
      hasher.update(contents.getContents());
    } else if (contents instanceof PDFArray) {
      for (let i = 0; i < contents.size(); i += 1) {
        const stream = doc.context.lookup(contents.get(i));
        if (stream instanceof PDFRawStream) {
          hasher.update(stream.getContents());
        }
      }
    }
    const annots = page.node.Annots();
    hasher.update(`:annots=${annots?.size() ?? 0}`);
    return hasher.digest('hex');
  });
}

/**
 * Compares two PDFs using real per-page PDF.js text extraction + LCS diffing
 * and structural/graphics inspection (Apache-2.0 / MIT).
 */
export class PdfCompareService implements IComparer {
  public async compareDocuments(
    leftPath: string,
    rightPath: string,
    mode: 'text' | 'pixel' | 'both',
  ): Promise<Result<ICompareReport, IAppError>> {
    try {
      const resolvedLeft = resolve(leftPath);
      const resolvedRight = resolve(rightPath);
      const [leftRaw, rightRaw] = await Promise.all([
        readFile(resolvedLeft),
        readFile(resolvedRight),
      ]);
      const leftBytes = toUint8Array(leftRaw);
      const rightBytes = toUint8Array(rightRaw);

      const [leftPages, rightPages, leftStruct, rightStruct] = await Promise.all([
        extractPagesWithPdfjs(leftBytes),
        extractPagesWithPdfjs(rightBytes),
        mode === 'pixel' || mode === 'both'
          ? computePageStructureSignatures(leftBytes)
          : Promise.resolve([]),
        mode === 'pixel' || mode === 'both'
          ? computePageStructureSignatures(rightBytes)
          : Promise.resolve([]),
      ]);

      const maxPages = Math.max(leftPages.length, rightPages.length);
      const pageTexts: IComparePageText[] = [];
      const diffs: IDiffRegion[] = [];

      for (let p = 1; p <= maxPages; p += 1) {
        const leftPage = leftPages[p - 1];
        const rightPage = rightPages[p - 1];

        pageTexts.push({
          pageNumber: p,
          leftText: leftPage?.fullText ?? '',
          rightText: rightPage?.fullText ?? '',
        });

        if (!leftPage && rightPage) {
          diffs.push({
            id: `diff-p${p}-page-added`,
            pageNumber: p,
            kind: 'added',
            summary: `Page ${p} added (${rightPage.lines.length} text line(s))`,
            rightSnippet: rightPage.fullText.slice(0, 180),
          });
          continue;
        }

        if (leftPage && !rightPage) {
          diffs.push({
            id: `diff-p${p}-page-removed`,
            pageNumber: p,
            kind: 'removed',
            summary: `Page ${p} removed (${leftPage.lines.length} text line(s))`,
            leftSnippet: leftPage.fullText.slice(0, 180),
          });
          continue;
        }

        if (leftPage && rightPage) {
          const textDiffs =
            mode === 'text' || mode === 'both'
              ? summarizeLineDiff(p, leftPage.lines, rightPage.lines)
              : [];
          diffs.push(...textDiffs);

          if (
            (mode === 'pixel' || mode === 'both') &&
            textDiffs.length === 0 &&
            leftStruct[p - 1] !== rightStruct[p - 1]
          ) {
            diffs.push({
              id: `diff-p${p}-visual`,
              pageNumber: p,
              kind: 'modified',
              summary: `Page ${p} visual/graphic content stream differs`,
              bbox: { x: 36, y: 36, width: 540, height: 720 },
            });
          }
        }
      }

      return ok({
        leftDocumentId: basename(resolvedLeft),
        rightDocumentId: basename(resolvedRight),
        leftPageCount: leftPages.length,
        rightPageCount: rightPages.length,
        pageTexts,
        diffs,
      });
    } catch (cause) {
      return err({
        code: 'COMPARE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to compare PDF documents.',
        cause,
      });
    }
  }
}
