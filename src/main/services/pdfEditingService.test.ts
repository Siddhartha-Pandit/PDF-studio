import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';
import { PdfEditingService } from './pdfEditingService';

async function createSamplePdf(path: string, pageCount: number): Promise<void> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Sample Page ${i + 1}`, { x: 72, y: 720, size: 14 });
  }
  await writeFile(path, await doc.save());
}

async function loadPdf(path: string): Promise<PDFDocument> {
  const raw = await readFile(path);
  return await PDFDocument.load(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
}

describe('PdfEditingService (real pdf-lib Phase 4 operations)', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('edits text with font matching & reflow, adds link, watermark, header/footer, background, and crop', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-edit-'));
    const pdfPath = join(tempDir, 'editable.pdf');
    await createSamplePdf(pdfPath, 2);

    const service = new PdfEditingService();

    const textRes = await service.editText({
      documentId: 'doc-1',
      filePath: pdfPath,
      pageNumber: 1,
      blockId: 'b1',
      nextText: 'This is a long replacement sentence that should reflow cleanly inside the column width.',
      fontFamily: 'Times-Bold',
      fontSizePt: 12,
      bbox: { x: 72, y: 680, width: 180, height: 24 },
      coverOriginal: true,
    });
    expect(textRes.ok).toBe(true);

    const linkRes = await service.addLink({
      documentId: 'doc-1',
      filePath: pdfPath,
      pageNumber: 1,
      bbox: { x: 72, y: 600, width: 140, height: 20 },
      targetUrl: 'https://example.com',
    });
    expect(linkRes.ok).toBe(true);

    const wmRes = await service.applyWatermark({
      documentId: 'doc-1',
      filePath: pdfPath,
      text: 'CONFIDENTIAL',
      opacity: 0.25,
      rotationDeg: -45,
      pageRange: '1-2',
    });
    expect(wmRes.ok).toBe(true);

    const hfRes = await service.applyHeaderFooter({
      documentId: 'doc-1',
      filePath: pdfPath,
      headerLeft: 'Spec',
      footerCenter: 'Page {page} of {total}',
    });
    expect(hfRes.ok).toBe(true);

    const bgRes = await service.applyBackground({
      documentId: 'doc-1',
      filePath: pdfPath,
      colorHex: '#FFF8EC',
      opacity: 0.4,
    });
    expect(bgRes.ok).toBe(true);

    const cropRes = await service.setCropBox({
      documentId: 'doc-1',
      filePath: pdfPath,
      pageNumber: 1,
      cropBox: { x: 36, y: 36, width: 540, height: 720 },
      applyToAllPages: false,
    });
    expect(cropRes.ok).toBe(true);

    const reloaded = await loadPdf(pdfPath);
    const page1 = reloaded.getPages()[0];
    expect(page1?.getCropBox()).toEqual({ x: 36, y: 36, width: 540, height: 720 });
    expect(page1?.node.Annots()?.size()).toBe(1);
    const linkAnnot = page1?.node.Annots()?.lookup(0);
    expect(linkAnnot?.toString()).toContain('Link');
    expect(page1?.node.get(PDFName.of('Contents'))).toBeDefined();
  });

  it('inserts PNG image and runs organize (rotate, reorder, delete), merge, split, and extract', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-org-'));
    const pdfA = join(tempDir, 'a.pdf');
    const pdfB = join(tempDir, 'b.pdf');
    const mergedPath = join(tempDir, 'merged.pdf');
    const extractedPath = join(tempDir, 'extracted.pdf');
    const splitDir = join(tempDir, 'splits');

    // Minimal valid 1x1 transparent PNG
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const pngPath = join(tempDir, 'pixel.png');
    await writeFile(pngPath, Buffer.from(pngBase64, 'base64'));

    await createSamplePdf(pdfA, 2);
    await createSamplePdf(pdfB, 2);

    const service = new PdfEditingService();

    const imgRes = await service.insertImage({
      documentId: 'a',
      filePath: pdfA,
      pageNumber: 1,
      imagePath: pngPath,
      bbox: { x: 100, y: 400, width: 80, height: 80 },
      opacity: 0.9,
    });
    expect(imgRes.ok).toBe(true);

    const merged = await service.mergeDocuments([pdfA, pdfB], mergedPath);
    expect(merged.ok).toBe(true);
    expect((await loadPdf(mergedPath)).getPageCount()).toBe(4);

    // Rotate page 1 of merged by 90 deg
    const rotated = await service.organizePages({
      documentId: 'm',
      filePath: mergedPath,
      operation: 'rotate',
      pageNumbers: [1],
      rotationDegrees: 90,
    });
    expect(rotated.ok).toBe(true);
    expect((await loadPdf(mergedPath)).getPages()[0]?.getRotation().angle).toBe(90);

    // Delete page 4 -> 3 pages remain
    const deleted = await service.organizePages({
      documentId: 'm',
      filePath: mergedPath,
      operation: 'delete',
      pageNumbers: [4],
    });
    expect(deleted.ok).toBe(true);
    expect((await loadPdf(mergedPath)).getPageCount()).toBe(3);

    // Reorder [3, 1, 2]
    const reordered = await service.organizePages({
      documentId: 'm',
      filePath: mergedPath,
      operation: 'reorder',
      pageNumbers: [3, 1, 2],
    });
    expect(reordered.ok).toBe(true);
    expect((await loadPdf(mergedPath)).getPages()[1]?.getRotation().angle).toBe(90);

    // Extract pages [1, 3]
    const extracted = await service.extractPages({
      documentId: 'm',
      filePath: mergedPath,
      pageNumbers: [1, 3],
      outputPath: extractedPath,
    });
    expect(extracted.ok).toBe(true);
    expect((await loadPdf(extractedPath)).getPageCount()).toBe(2);

    // Split merged (3 pages) into 2-page chunks -> 2 files
    const split = await service.splitDocument({
      filePath: mergedPath,
      outputDir: splitDir,
      pagesPerChunk: 2,
    });
    expect(split.ok).toBe(true);
    if (split.ok) {
      expect(split.value).toHaveLength(2);
    }
  });
});
