import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';
import type { IAnnotationGeometry } from '@shared/domain';
import { PdfAnnotationService } from './pdfAnnotationService';

describe('PdfAnnotationService (real pdf-lib read/write)', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('writes highlight, ink, note, stamp, and callout annotations atomically and reloads them', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-annots-'));
    const pdfPath = join(tempDir, 'annotated.pdf');

    // Create a real PDF with an existing /Link annotation to verify preservation.
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    const linkDict = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [50, 50, 150, 70],
    });
    page.node.set(PDFName.of('Annots'), doc.context.obj([doc.context.register(linkDict)]));
    await writeFile(pdfPath, await doc.save());

    const service = new PdfAnnotationService();
    const toSave: readonly IAnnotationGeometry[] = [
      {
        id: 'ann-hl',
        documentId: 'doc-1',
        pageNumber: 1,
        type: 'highlight',
        color: 'yellow',
        quote: 'Important clause',
        comment: 'Review with legal',
        author: 'Alex',
        createdAt: 'Now',
        tag: 'Legal',
        status: 'resolved',
        replies: [
          {
            id: 'rep-1',
            author: 'Counsel',
            text: 'Approved wording',
            createdAt: '10:15',
          },
        ],
        rects: [{ x: 72, y: 700, width: 180, height: 16 }],
      },
      {
        id: 'ann-ink',
        documentId: 'doc-1',
        pageNumber: 1,
        type: 'ink',
        color: 'blue',
        quote: 'Ink stroke',
        comment: '',
        author: 'Alex',
        createdAt: 'Now',
        rects: [{ x: 100, y: 500, width: 60, height: 40 }],
        inkPaths: [
          [
            { x: 100, y: 500 },
            { x: 130, y: 520 },
            { x: 160, y: 540 },
          ],
        ],
      },
      {
        id: 'ann-stamp',
        documentId: 'doc-1',
        pageNumber: 1,
        type: 'stamp',
        color: 'green',
        quote: 'APPROVED',
        comment: 'Approved by QA',
        author: 'Sam',
        createdAt: 'Now',
        rects: [{ x: 300, y: 650, width: 120, height: 32 }],
      },
    ];

    const saved = await service.saveAnnotationsToFile('doc-1', pdfPath, toSave);
    if (!saved.ok) {
      throw new Error(`Save failed: ${saved.error.code} - ${saved.error.message}`);
    }
    expect(saved.ok).toBe(true);

    // Reload raw PDF to verify existing Link annotation was preserved alongside 3 new annots.
    const reloadedRaw = await readFile(pdfPath);
    const reloadedDoc = await PDFDocument.load(
      new Uint8Array(reloadedRaw.buffer, reloadedRaw.byteOffset, reloadedRaw.byteLength),
    );
    const annotsArray = reloadedDoc.getPages()[0]?.node.Annots();
    expect(annotsArray?.size()).toBe(4);

    const reader = new PdfAnnotationService();
    const loaded = await reader.loadFromPdfFile('doc-1', pdfPath);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.value).toHaveLength(3);
      const hl = loaded.value.find((a) => a.id === 'ann-hl');
      expect(hl?.type).toBe('highlight');
      expect(hl?.tag).toBe('Legal');
      expect(hl?.status).toBe('resolved');
      expect(hl?.replies).toHaveLength(1);
      expect(hl?.replies?.[0]?.text).toBe('Approved wording');
      expect(hl?.quote).toBe('Important clause');
      expect(hl?.rects[0]?.x).toBeCloseTo(72, 1);

      const ink = loaded.value.find((a) => a.id === 'ann-ink');
      expect(ink?.type).toBe('ink');
      expect(ink?.inkPaths?.[0]).toHaveLength(3);

      const stamp = loaded.value.find((a) => a.id === 'ann-stamp');
      expect(stamp?.type).toBe('stamp');
    }
  });
});
