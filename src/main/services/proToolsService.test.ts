import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ActionWizardService } from './actionWizardService';
import { ConvertExportService } from './convertExportService';
import { OcrJobService } from './ocrService';
import { PdfEditingService } from './pdfEditingService';
import { PdfFormService } from './pdfFormService';
import { PdfPreflightService } from './pdfPreflightService';
import { PdfProToolsService } from './pdfProToolsService';
import { PdfSecurityService } from './pdfSecurityService';

function toUint8(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

describe('Phase 9 Pro Services (Preflight, Accessibility, Print, Action Wizard)', () => {
  let tempDir: string;
  let pdfPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-pro-test-'));
    pdfPath = join(tempDir, 'pro-sample.pdf');
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('Section 1: Annual Report', { x: 72, y: 720, size: 14, font });
    page.drawText('Financial Metrics Table', { x: 72, y: 690, size: 12, font });
    await writeFile(pdfPath, await doc.save());
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('validates and auto-fixes PDF/A-2b and PDF/X-4 compliance via PdfPreflightService', async () => {
    const preflight = new PdfPreflightService();

    const initial = await preflight.validate(pdfPath, 'pdfa-2b');
    expect(initial.ok).toBe(true);
    if (!initial.ok) return;
    expect(initial.value.compliant).toBe(false);
    expect(initial.value.issues.some((i) => i.code === 'MISSING_OUTPUT_INTENT')).toBe(true);

    const fixed = await preflight.autoFixFile({
      documentId: 'doc-1',
      filePath: pdfPath,
      standard: 'pdfa-2b',
    });
    expect(fixed.ok).toBe(true);
    if (!fixed.ok) return;
    expect(fixed.value.report.compliant).toBe(true);

    const pdfxFixed = await preflight.autoFixFile({
      documentId: 'doc-1',
      filePath: pdfPath,
      standard: 'pdfx-4',
    });
    expect(pdfxFixed.ok).toBe(true);
    if (pdfxFixed.ok) expect(pdfxFixed.value.report.compliant).toBe(true);
  });

  it('audits and fixes PDF/UA accessibility, tags, language, and reading order', async () => {
    const proTools = new PdfProToolsService();
    const auditBefore = await proTools.auditAccessibility({ documentId: 'doc-1', filePath: pdfPath });
    expect(auditBefore.ok).toBe(true);
    if (!auditBefore.ok) return;
    expect(auditBefore.value.tagged).toBe(false);
    expect(auditBefore.value.readingOrder.length).toBeGreaterThan(0);

    const fixed = await proTools.fixAccessibility({
      documentId: 'doc-1',
      filePath: pdfPath,
      language: 'en-US',
      figureAltText: 'Chart 1',
      readingOrder: ['p.1: Section 1: Annual Report'],
    });
    expect(fixed.ok).toBe(true);

    const reloaded = await PDFDocument.load(toUint8(await readFile(pdfPath)));
    expect(reloaded.catalog.has(PDFName.of('StructTreeRoot'))).toBe(true);
    expect(reloaded.catalog.has(PDFName.of('MarkInfo'))).toBe(true);
    expect(reloaded.catalog.has(PDFName.of('Lang'))).toBe(true);
  });

  it('inspects print boxes and exports press-ready PDF with trim/bleed/crop marks', async () => {
    const proTools = new PdfProToolsService();
    const pressPath = join(tempDir, 'press.pdf');
    const exp = await proTools.exportPressPdf({
      documentId: 'doc-1',
      filePath: pdfPath,
      bleedPt: 9,
      addCropMarks: true,
      enableOverprint: true,
      outputPath: pressPath,
    });
    expect(exp.ok).toBe(true);

    const inspected = await proTools.inspectPrint({ documentId: 'doc-1', filePath: pressPath });
    expect(inspected.ok).toBe(true);
    if (!inspected.ok) return;
    expect(inspected.value.hasTrimBox).toBe(true);
    expect(inspected.value.hasBleedBox).toBe(true);
    expect(inspected.value.bleedIn).toBeCloseTo(0.125, 2);
  });

  it('executes multi-step Action Wizard sequences via ActionStepRegistry', async () => {
    const wizard = new ActionWizardService({
      ocrJobService: new OcrJobService(),
      convertExportService: new ConvertExportService(),
      pdfEditingService: new PdfEditingService(),
      pdfFormService: new PdfFormService(),
      pdfSecurityService: new PdfSecurityService(),
      pdfPreflightService: new PdfPreflightService(),
      pdfProToolsService: new PdfProToolsService(),
    });

    const outPath = join(tempDir, 'action-out.pdf');
    const res = await wizard.runSequence({
      documentId: 'doc-1',
      filePath: pdfPath,
      stepIds: ['pro.preflight', 'protect.sanitize', 'protect.bates'],
      outputPath: outPath,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.executedSteps).toHaveLength(3);
    expect(res.value.executedSteps.every((s) => s.ok)).toBe(true);
  });
});
