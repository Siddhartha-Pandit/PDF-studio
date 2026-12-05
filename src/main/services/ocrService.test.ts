import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';
import { ok, type IOcrEngine } from '@shared/domain';
import { OcrJobService } from './ocrService';

describe('OcrJobService (Phase 5)', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('recognizes pages, emits progress, embeds invisible text layer, and supports cancel', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-ocr-'));
    const pdfPath = join(tempDir, 'scan.pdf');
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    await writeFile(pdfPath, await doc.save());

    const mockEngine: IOcrEngine = {
      id: 'mock-tesseract',
      label: 'Mock Tesseract',
      supportedLanguages: ['eng'],
      recognizePage: async (_bytes, pageNumber) =>
        ok({
          pageNumber,
          fullText: 'Scanned Invoice Total',
          words: [
            { text: 'Scanned', confidence: 98, bbox: { x: 40, y: 40, width: 60, height: 18 } },
            { text: 'Invoice', confidence: 97, bbox: { x: 110, y: 40, width: 55, height: 18 } },
          ],
        }),
    };

    const service = new OcrJobService(mockEngine);
    const percents: number[] = [];

    const result = await service.runOcrJob(
      {
        jobId: 'ocr-1',
        documentId: 'doc-1',
        filePath: pdfPath,
        languages: ['eng'],
        dpi: 150,
        embedTextLayer: true,
        pageImages: [
          { pageNumber: 1, pngBytes: new Uint8Array([1, 2, 3]), widthPt: 612, heightPt: 792 },
        ],
      },
      (p) => percents.push(p.percent),
      () => false,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.pagesProcessed).toBe(1);
      expect(result.value.extractedText).toContain('Scanned Invoice Total');
      expect(result.value.outputPath).toBe(pdfPath);
    }
    expect(percents[percents.length - 1]).toBe(100);

    // Reload PDF to confirm embedded invisible text wrote cleanly
    const reloadedBytes = await readFile(pdfPath);
    const reloaded = await PDFDocument.load(
      new Uint8Array(reloadedBytes.buffer, reloadedBytes.byteOffset, reloadedBytes.byteLength),
    );
    expect(reloaded.getPageCount()).toBe(1);

    // Cancellation path
    const cancelled = await service.runOcrJob(
      {
        jobId: 'ocr-cancel',
        documentId: 'doc-1',
        languages: ['eng'],
        dpi: 150,
        embedTextLayer: false,
        pageImages: [
          { pageNumber: 1, pngBytes: new Uint8Array([1]), widthPt: 612, heightPt: 792 },
        ],
      },
      () => undefined,
      () => true,
    );
    expect(cancelled.ok).toBe(false);
    if (!cancelled.ok) {
      expect(cancelled.error.code).toBe('JOB_CANCELLED');
    }
  });
});
