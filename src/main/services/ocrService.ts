import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createWorker } from 'tesseract.js';
import type { JobProgressPayload, OcrSummaryPayload, RunOcrInput } from '@shared/contracts';
import {
  err,
  ok,
  type IAppError,
  type IOcrEngine,
  type IOcrOptions,
  type IOcrPageResult,
  type IOcrWord,
  type Result,
} from '@shared/domain';

function toUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

export class TesseractOcrEngine implements IOcrEngine {
  public readonly id = 'tesseract';
  public readonly label = 'Tesseract.js';
  public readonly supportedLanguages = ['eng', 'deu', 'fra', 'spa', 'jpn'] as const;

  public async recognizePage(
    imageBytes: Uint8Array,
    pageNumber: number,
    options: IOcrOptions,
  ): Promise<Result<IOcrPageResult, IAppError>> {
    const langSpec = options.languages.join('+') || 'eng';
    const worker = await createWorker(langSpec);
    try {
      const buffer = Buffer.from(imageBytes.buffer, imageBytes.byteOffset, imageBytes.byteLength);
      const { data } = await worker.recognize(buffer);
      const words: IOcrWord[] = [];
      const blocks = data.blocks ?? [];

      for (const block of blocks) {
        for (const para of block.paragraphs) {
          for (const line of para.lines) {
            for (const word of line.words) {
              words.push({
                text: word.text,
                confidence: word.confidence,
                bbox: {
                  x: word.bbox.x0,
                  y: word.bbox.y0,
                  width: Math.max(1, word.bbox.x1 - word.bbox.x0),
                  height: Math.max(1, word.bbox.y1 - word.bbox.y0),
                },
              });
            }
          }
        }
      }

      return ok({
        pageNumber,
        fullText: data.text.trim(),
        words,
      });
    } catch (cause) {
      return err({
        code: 'OCR_RECOGNITION_FAILED',
        message: cause instanceof Error ? cause.message : 'OCR recognition failed.',
        cause,
      });
    } finally {
      await worker.terminate();
    }
  }
}

export class OcrJobService {
  private readonly engine: IOcrEngine;

  public constructor(engine: IOcrEngine = new TesseractOcrEngine()) {
    this.engine = engine;
  }

  public async runOcrJob(
    input: RunOcrInput,
    onProgress: (progress: JobProgressPayload) => void,
    isCancelled: () => boolean,
  ): Promise<Result<OcrSummaryPayload, IAppError>> {
    const pages = input.pageImages ?? [];
    if (pages.length === 0) {
      return err({
        code: 'NO_OCR_PAGES',
        message: 'No rendered page images provided for OCR.',
      });
    }

    const results: IOcrPageResult[] = [];
    for (let i = 0; i < pages.length; i += 1) {
      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'OCR job was cancelled.' });
      }
      const pageImg = pages[i];
      if (!pageImg) continue;

      onProgress({
        jobId: input.jobId,
        stage: 'ocr',
        percent: Math.round((i / pages.length) * 85),
        message: `Running OCR on page ${pageImg.pageNumber} of ${pages.length}...`,
      });

      const recognized = await this.engine.recognizePage(
        pageImg.pngBytes,
        pageImg.pageNumber,
        {
          languages: input.languages,
          dpi: input.dpi,
          embedTextLayer: input.embedTextLayer,
        },
      );

      if (!recognized.ok) {
        return recognized;
      }
      results.push(recognized.value);
    }

    if (isCancelled()) {
      return err({ code: 'JOB_CANCELLED', message: 'OCR job was cancelled.' });
    }

    let finalOutputPath: string | undefined;
    if (input.embedTextLayer && input.filePath) {
      onProgress({
        jobId: input.jobId,
        stage: 'embed',
        percent: 92,
        message: 'Embedding searchable OCR text layer...',
      });

      const targetPath = resolve(input.outputPath ?? input.filePath);
      const raw = await readFile(resolve(input.filePath));
      const pdfDoc = await PDFDocument.load(toUint8Array(raw));
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const pdfPages = pdfDoc.getPages();

      const scaleFactor = 72 / Math.max(72, input.dpi);

      for (const pageResult of results) {
        const pdfPage = pdfPages[pageResult.pageNumber - 1];
        if (!pdfPage) continue;
        const { height } = pdfPage.getSize();

        for (const word of pageResult.words) {
          if (!word.text.trim()) continue;
          const xPt = word.bbox.x * scaleFactor;
          const yPt = Math.max(8, height - (word.bbox.y + word.bbox.height) * scaleFactor);
          const fontSize = Math.max(6, Math.min(24, word.bbox.height * scaleFactor));
          pdfPage.drawText(word.text, {
            x: xPt,
            y: yPt,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: 0,
          });
        }
      }

      await mkdir(dirname(targetPath), { recursive: true });
      const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tempPath, await pdfDoc.save());
      await rename(tempPath, targetPath);
      finalOutputPath = targetPath;
    }

    onProgress({
      jobId: input.jobId,
      stage: 'done',
      percent: 100,
      message: `Completed OCR across ${results.length} page(s).`,
    });

    return ok({
      pagesProcessed: results.length,
      extractedText: results.map((r) => `--- Page ${r.pageNumber} ---\n${r.fullText}`).join('\n\n'),
      outputPath: finalOutputPath,
    });
  }
}
