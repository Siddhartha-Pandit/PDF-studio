import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';
import { ConvertExportService } from './convertExportService';

describe('ConvertExportService (Phase 5)', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('converts PNG, Markdown, and XLSX to PDF and compresses a PDF', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-conv-'));
    const service = new ConvertExportService();
    const events: number[] = [];

    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const pngPath = join(tempDir, 'img.png');
    const pngPdfPath = join(tempDir, 'img.pdf');
    await writeFile(pngPath, Buffer.from(pngBase64, 'base64'));

    const resPng = await service.convertToPdf(
      { jobId: 'j1', source: pngPath, format: 'png', outputPath: pngPdfPath },
      (p) => events.push(p.percent),
      () => false,
    );
    expect(resPng.ok).toBe(true);
    expect(events).toContain(100);

    const mdPath = join(tempDir, 'notes.md');
    const mdPdfPath = join(tempDir, 'notes.pdf');
    await writeFile(mdPath, '# Heading\n\nLine of text for PDF Studio.', 'utf-8');
    const resMd = await service.convertToPdf(
      { jobId: 'j2', source: mdPath, format: 'markdown', outputPath: mdPdfPath },
      () => undefined,
      () => false,
    );
    expect(resMd.ok).toBe(true);

    const xlsxPath = join(tempDir, 'sheet.xlsx');
    const xlsxPdfPath = join(tempDir, 'sheet.pdf');
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Summary');
    sheet.addRow(['Item', 'Value']);
    sheet.addRow(['Pages', 12]);
    await wb.xlsx.writeFile(xlsxPath);

    const resXlsx = await service.convertToPdf(
      { jobId: 'j3', source: xlsxPath, format: 'xlsx', outputPath: xlsxPdfPath },
      () => undefined,
      () => false,
    );
    expect(resXlsx.ok).toBe(true);

    const compressedPath = join(tempDir, 'compressed.pdf');
    const compressed = await service.compressPdf(
      {
        jobId: 'j4',
        documentId: 'doc',
        filePath: mdPdfPath,
        outputPath: compressedPath,
        preset: 'balanced',
        stripMetadata: true,
      },
      () => undefined,
      () => false,
    );
    expect(compressed.ok).toBe(true);
    if (compressed.ok) {
      expect(compressed.value.compressedBytes).toBeGreaterThan(0);
    }
  });

  it('exports PDF to DOCX, XLSX, PPTX, HTML, Markdown and supports cancellation', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-exp-'));
    const service = new ConvertExportService();

    const pdfPath = join(tempDir, 'source.pdf');
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    await writeFile(pdfPath, await doc.save());

    const pages = [{ pageNumber: 1, text: 'Quarterly\tReport\nRevenue\t1200' }];

    for (const [format, ext] of [
      ['docx', 'docx'],
      ['xlsx', 'xlsx'],
      ['pptx', 'pptx'],
      ['html', 'html'],
      ['markdown', 'md'],
    ] as const) {
      const outPath = join(tempDir, `out.${ext}`);
      const res = await service.exportPdf(
        {
          jobId: `exp-${format}`,
          documentId: 'doc',
          filePath: pdfPath,
          format,
          outputPath: outPath,
          pages,
        },
        () => undefined,
        () => false,
      );
      expect(res.ok).toBe(true);
      const info = await stat(outPath);
      expect(info.size).toBeGreaterThan(20);
    }

    const htmlContent = await readFile(join(tempDir, 'out.html'), 'utf-8');
    expect(htmlContent).toContain('Quarterly');

    // Verify cancellation
    const cancelled = await service.exportPdf(
      {
        jobId: 'exp-cancel',
        documentId: 'doc',
        filePath: pdfPath,
        format: 'docx',
        outputPath: join(tempDir, 'cancelled.docx'),
        pages,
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
