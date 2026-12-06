import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PdfCompareService } from './pdfCompareService';

describe('PdfCompareService (Phase 7 text + structural diff)', () => {
  let tempDir: string;
  let leftPath: string;
  let rightPath: string;
  let service: PdfCompareService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-compare-test-'));
    leftPath = join(tempDir, 'contract-v1.pdf');
    rightPath = join(tempDir, 'contract-v2.pdf');

    const leftDoc = await PDFDocument.create();
    const lFont = await leftDoc.embedFont(StandardFonts.Helvetica);
    const lP1 = leftDoc.addPage([612, 792]);
    lP1.drawText('Section 1: Architecture Overview', { x: 72, y: 720, size: 14, font: lFont });
    lP1.drawText('Mode enforcement happens in toolbar', { x: 72, y: 690, size: 12, font: lFont });
    const lP2 = leftDoc.addPage([612, 792]);
    lP2.drawText('Unchanged Page Two Text', { x: 72, y: 720, size: 12, font: lFont });
    await writeFile(leftPath, await leftDoc.save());

    const rightDoc = await PDFDocument.create();
    const rFont = await rightDoc.embedFont(StandardFonts.Helvetica);
    const rP1 = rightDoc.addPage([612, 792]);
    rP1.drawText('Section 1: Architecture Overview', { x: 72, y: 720, size: 14, font: rFont });
    rP1.drawText('Mode enforcement happens in ModeController', { x: 72, y: 690, size: 12, font: rFont });
    const rP2 = rightDoc.addPage([612, 792]);
    rP2.drawText('Unchanged Page Two Text', { x: 72, y: 720, size: 12, font: rFont });
    rP2.drawRectangle({ x: 100, y: 400, width: 120, height: 60, color: rgb(0.9, 0.2, 0.1) });
    const rP3 = rightDoc.addPage([612, 792]);
    rP3.drawText('Appendix A: Added Clauses', { x: 72, y: 720, size: 12, font: rFont });
    await writeFile(rightPath, await rightDoc.save());

    service = new PdfCompareService();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('detects text modifications, visual stream changes, and added pages', async () => {
    const res = await service.compareDocuments(leftPath, rightPath, 'both');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.leftPageCount).toBe(2);
    expect(res.value.rightPageCount).toBe(3);
    expect(res.value.pageTexts).toHaveLength(3);

    const p1Diff = res.value.diffs.find((d) => d.pageNumber === 1 && d.kind === 'modified');
    expect(p1Diff).toBeDefined();
    expect(p1Diff?.leftSnippet).toContain('toolbar');
    expect(p1Diff?.rightSnippet).toContain('ModeController');

    const p2Visual = res.value.diffs.find((d) => d.pageNumber === 2);
    expect(p2Visual).toBeDefined();

    const p3Added = res.value.diffs.find((d) => d.pageNumber === 3 && d.kind === 'added');
    expect(p3Added).toBeDefined();
  });
});
