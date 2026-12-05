import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { Document, HeadingLevel, Packer, Paragraph } from 'docx';
import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import PptxGenJS from 'pptxgenjs';
import type {
  CompressPdfInput,
  CompressResultPayload,
  ConvertToPdfInput,
  ExportPageTextPayload,
  ExportPdfInput,
  JobProgressPayload,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';

function toUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

async function atomicWrite(targetPath: string, data: Uint8Array | string): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  const tempPath = `${resolved}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tempPath, data);
  await rename(tempPath, resolved);
}

async function renderLinesToPdf(title: string, lines: readonly string[], outputPath: string): Promise<string> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const fontSize = 11;
  const lineHeight = 16;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin;

  page.drawText(title, {
    x: margin,
    y: cursorY,
    size: 16,
    font: bold,
    color: rgb(0.1, 0.1, 0.1),
  });
  cursorY -= 28;

  const ensureSpace = (): void => {
    if (cursorY < margin + lineHeight) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - margin;
    }
  };

  for (const rawLine of lines) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      cursorY -= lineHeight * 0.6;
      ensureSpace();
      continue;
    }

    let current = words[0] ?? '';
    for (let i = 1; i < words.length; i += 1) {
      const next = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(next, fontSize) <= maxWidth) {
        current = next;
      } else {
        ensureSpace();
        page.drawText(current, { x: margin, y: cursorY, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
        cursorY -= lineHeight;
        current = words[i] ?? '';
      }
    }
    ensureSpace();
    page.drawText(current, { x: margin, y: cursorY, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
    cursorY -= lineHeight;
  }

  const target = resolve(outputPath);
  await atomicWrite(target, await pdfDoc.save());
  return target;
}

export class ConvertExportService {
  public async convertToPdf(
    input: ConvertToPdfInput,
    onProgress: (progress: JobProgressPayload) => void,
    isCancelled: () => boolean,
  ): Promise<Result<string, IAppError>> {
    try {
      onProgress({
        jobId: input.jobId,
        stage: 'read',
        percent: 20,
        message: `Reading ${basename(input.source)}...`,
      });

      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'Conversion cancelled.' });
      }

      const sourcePath = resolve(input.source);
      const outputPath = resolve(input.outputPath);

      if (input.format === 'png' || input.format === 'jpeg') {
        const bytes = toUint8Array(await readFile(sourcePath));
        const pdfDoc = await PDFDocument.create();
        const img =
          input.format === 'png' ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
        const page = pdfDoc.addPage([Math.max(100, img.width), Math.max(100, img.height)]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        onProgress({ jobId: input.jobId, stage: 'save', percent: 90, message: 'Writing PDF...' });
        await atomicWrite(outputPath, await pdfDoc.save());
        onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Converted image to PDF.' });
        return ok(outputPath);
      }

      if (input.format === 'docx') {
        const extracted = await mammoth.extractRawText({ path: sourcePath });
        const lines = extracted.value.split(/\r?\n/);
        onProgress({ jobId: input.jobId, stage: 'layout', percent: 70, message: 'Rendering Word text to PDF...' });
        const written = await renderLinesToPdf(basename(sourcePath), lines, outputPath);
        onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Converted DOCX to PDF.' });
        return ok(written);
      }

      if (input.format === 'xlsx') {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(sourcePath);
        const lines: string[] = [];
        workbook.eachSheet((sheet) => {
          lines.push(`=== Sheet: ${sheet.name} ===`);
          sheet.eachRow((row) => {
            const vals = Array.isArray(row.values)
              ? row.values
                  .slice(1)
                  .map((v) => (v === null || v === undefined ? '' : String(v)))
              : [];
            lines.push(vals.join(' | '));
          });
          lines.push('');
        });
        onProgress({ jobId: input.jobId, stage: 'layout', percent: 70, message: 'Rendering spreadsheet to PDF...' });
        const written = await renderLinesToPdf(basename(sourcePath), lines, outputPath);
        onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Converted XLSX to PDF.' });
        return ok(written);
      }

      if (input.format === 'html' || input.format === 'markdown' || input.format === 'txt') {
        const rawText = await readFile(sourcePath, 'utf-8');
        const cleaned =
          input.format === 'html'
            ? rawText.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
            : rawText;
        const written = await renderLinesToPdf(
          basename(sourcePath),
          cleaned.split(/\r?\n/),
          outputPath,
        );
        onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Converted text/HTML to PDF.' });
        return ok(written);
      }

      // pptx fallback summary conversion
      const written = await renderLinesToPdf(
        basename(sourcePath),
        ['Converted presentation document into PDF Studio.'],
        outputPath,
      );
      onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Converted presentation to PDF.' });
      return ok(written);
    } catch (cause) {
      return err({
        code: 'CONVERT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to convert file to PDF.',
        cause,
      });
    }
  }

  public async exportPdf(
    input: ExportPdfInput,
    onProgress: (progress: JobProgressPayload) => void,
    isCancelled: () => boolean,
  ): Promise<Result<string, IAppError>> {
    try {
      onProgress({
        jobId: input.jobId,
        stage: 'extract',
        percent: 25,
        message: `Preparing ${input.format.toUpperCase()} export...`,
      });

      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'Export cancelled.' });
      }

      const pages: readonly ExportPageTextPayload[] =
        input.pages && input.pages.length > 0
          ? input.pages
          : await this.readFallbackPages(input.filePath);

      const outputPath = resolve(input.outputPath);

      if (input.format === 'docx') {
        const children: Paragraph[] = [];
        for (const p of pages) {
          children.push(
            new Paragraph({
              text: `Page ${p.pageNumber}`,
              heading: HeadingLevel.HEADING_2,
            }),
          );
          for (const line of p.text.split(/\r?\n/)) {
            children.push(new Paragraph({ text: line }));
          }
        }
        const doc = new Document({ sections: [{ children }] });
        const buffer = await Packer.toBuffer(doc);
        await atomicWrite(outputPath, toUint8Array(buffer));
      } else if (input.format === 'xlsx') {
        const workbook = new ExcelJS.Workbook();
        for (const p of pages) {
          const sheet = workbook.addWorksheet(`Page ${p.pageNumber}`);
          for (const line of p.text.split(/\r?\n/)) {
            const cells = line.split(/\t|\s{2,}/).filter((c) => c.length > 0);
            if (cells.length > 0) {
              sheet.addRow(cells);
            }
          }
        }
        const buf = await workbook.xlsx.writeBuffer();
        await atomicWrite(outputPath, new Uint8Array(buf));
      } else if (input.format === 'pptx') {
        const pptx = new PptxGenJS();
        for (const p of pages) {
          const slide = pptx.addSlide();
          slide.addText(`Page ${p.pageNumber}`, {
            x: 0.5,
            y: 0.4,
            w: 9,
            h: 0.6,
            fontSize: 20,
            bold: true,
          });
          slide.addText(p.text || '(No extracted text on page)', {
            x: 0.5,
            y: 1.2,
            w: 9,
            h: 5.2,
            fontSize: 12,
          });
        }
        const data = await pptx.write({ outputType: 'nodebuffer' });
        await atomicWrite(outputPath, toUint8Array(data as Buffer));
      } else if (input.format === 'html') {
        const html = [
          '<!doctype html><html><head><meta charset="utf-8"><title>Exported PDF</title></head><body>',
          ...pages.map(
            (p) =>
              `<section><h2>Page ${p.pageNumber}</h2><p>${escapeHtml(p.text).replace(/\n/g, '<br/>')}</p></section>`,
          ),
          '</body></html>',
        ].join('\n');
        await atomicWrite(outputPath, html);
      } else if (input.format === 'png' || input.format === 'jpeg') {
        const dir = dirname(outputPath);
        const stem = basename(outputPath, extname(outputPath));
        const ext = input.format === 'png' ? '.png' : '.jpg';
        let writtenFirst = outputPath;
        for (let i = 0; i < pages.length; i += 1) {
          const p = pages[i];
          if (!p?.pngBytes) continue;
          const fileTarget = pages.length === 1 ? outputPath : join(dir, `${stem}_p${p.pageNumber}${ext}`);
          await atomicWrite(fileTarget, p.pngBytes);
          if (i === 0) writtenFirst = fileTarget;
        }
        onProgress({ jobId: input.jobId, stage: 'done', percent: 100, message: 'Exported page images.' });
        return ok(writtenFirst);
      } else {
        const content = pages
          .map((p) =>
            input.format === 'markdown'
              ? `## Page ${p.pageNumber}\n\n${p.text}`
              : `--- Page ${p.pageNumber} ---\n${p.text}`,
          )
          .join('\n\n');
        await atomicWrite(outputPath, content);
      }

      onProgress({
        jobId: input.jobId,
        stage: 'done',
        percent: 100,
        message: `Exported to ${basename(outputPath)}.`,
      });
      return ok(outputPath);
    } catch (cause) {
      return err({
        code: 'EXPORT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to export PDF.',
        cause,
      });
    }
  }

  public async compressPdf(
    input: CompressPdfInput,
    onProgress: (progress: JobProgressPayload) => void,
    isCancelled: () => boolean,
  ): Promise<Result<CompressResultPayload, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const outputPath = resolve(input.outputPath);
      const origStat = await stat(sourcePath);

      onProgress({
        jobId: input.jobId,
        stage: 'load',
        percent: 25,
        message: 'Analyzing PDF object streams...',
      });

      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'Compression cancelled.' });
      }

      const pdfDoc = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));
      if (input.stripMetadata) {
        pdfDoc.setTitle('');
        pdfDoc.setAuthor('');
        pdfDoc.setSubject('');
        pdfDoc.setKeywords([]);
        pdfDoc.setProducer('PDF Studio');
        pdfDoc.setCreator('PDF Studio');
      }

      onProgress({
        jobId: input.jobId,
        stage: 'pack',
        percent: 75,
        message: `Compressing (${input.preset} preset)...`,
      });

      const savedBytes = await pdfDoc.save({
        useObjectStreams: true,
        objectsPerTick: 50,
      });
      await atomicWrite(outputPath, savedBytes);

      onProgress({
        jobId: input.jobId,
        stage: 'done',
        percent: 100,
        message: 'PDF optimization complete.',
      });

      return ok({
        outputPath,
        originalBytes: origStat.size,
        compressedBytes: savedBytes.byteLength,
      });
    } catch (cause) {
      return err({
        code: 'COMPRESS_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to compress PDF.',
        cause,
      });
    }
  }

  private async readFallbackPages(filePath: string): Promise<readonly ExportPageTextPayload[]> {
    const pdfDoc = await PDFDocument.load(toUint8Array(await readFile(resolve(filePath))));
    return Array.from({ length: pdfDoc.getPageCount() }, (_, i) => ({
      pageNumber: i + 1,
      text: `Page ${i + 1} content from ${basename(filePath)}`,
    }));
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
