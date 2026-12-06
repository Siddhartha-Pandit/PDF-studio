import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommandStack, ModeController, ok, type ICommand } from '@shared/domain';
import { DocumentFileService } from './documentFileService';
import { PdfAnnotationService } from './pdfAnnotationService';
import { PdfEditingService } from './pdfEditingService';
import { PdfSecurityService } from './pdfSecurityService';

function toUint8(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

describe('Core Flows E2E Integration (CLAUDE.md section 10)', () => {
  let tempDir: string;
  let pdfA: string;
  let pdfB: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-e2e-flows-'));
    pdfA = join(tempDir, 'doc-a.pdf');
    pdfB = join(tempDir, 'doc-b.pdf');

    const docA = await PDFDocument.create();
    const fontA = await docA.embedFont(StandardFonts.Helvetica);
    const pA = docA.addPage([612, 792]);
    pA.drawText('CONFIDENTIAL-TOKEN-9911', { x: 72, y: 700, size: 12, font: fontA });
    await writeFile(pdfA, await docA.save({ useObjectStreams: false }));

    const docB = await PDFDocument.create();
    const fontB = await docB.embedFont(StandardFonts.Helvetica);
    docB.addPage([612, 792]).drawText('Appendix B Document', { x: 72, y: 700, size: 12, font: fontB });
    await writeFile(pdfB, await docB.save());
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('Flow 1: open -> highlight -> save (Read mode)', async () => {
    const fileSvc = new DocumentFileService();
    const opened = await fileSvc.inspectPdf(pdfA);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    const annotSvc = new PdfAnnotationService();
    const created = await annotSvc.createAnnotation(opened.value.id, {
      documentId: opened.value.id,
      pageNumber: 1,
      type: 'highlight',
      color: 'yellow',
      quote: 'CONFIDENTIAL-TOKEN-9911',
      comment: 'Review',
      author: 'E2E',
      rects: [{ x: 72, y: 698, width: 180, height: 16 }],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const saved = await annotSvc.saveAnnotationsToFile(opened.value.id, pdfA, [created.value]);
    expect(saved.ok).toBe(true);

    const reloaded = await new PdfAnnotationService().loadFromPdfFile(opened.value.id, pdfA);
    expect(reloaded.ok).toBe(true);
    if (reloaded.ok) {
      expect(reloaded.value).toHaveLength(1);
    }
  });

  it('Flow 2: Edit mode -> edit text -> save (enforcing ModeController)', async () => {
    const mc = new ModeController();
    const stack = new CommandStack(mc);
    const editSvc = new PdfEditingService();

    const blockedCmd: ICommand = {
      id: 'edit-1',
      type: 'edit.text',
      label: 'Edit text',
      mode: 'edit',
      execute: () => ok(undefined),
      undo: () => ok(undefined),
      serialize: () => ({ id: 'edit-1', type: 'edit.text', mode: 'edit', payload: {}, timestamp: 0 }),
    };

    expect((await stack.execute(blockedCmd)).ok).toBe(false);
    mc.enterEditMode();
    expect((await stack.execute(blockedCmd)).ok).toBe(true);

    const editRes = await editSvc.editText({
      documentId: 'doc-a',
      filePath: pdfA,
      pageNumber: 1,
      blockId: 'b1',
      nextText: 'Updated Contract Clause',
      fontFamily: 'Helvetica',
      fontSizePt: 12,
      bbox: { x: 72, y: 650, width: 220, height: 24 },
      coverOriginal: false,
    });
    expect(editRes.ok).toBe(true);
  });

  it('Flow 3: redact -> apply (permanent stream scrub)', async () => {
    const secSvc = new PdfSecurityService();
    const redactedPath = join(tempDir, 'doc-a-redacted.pdf');
    const res = await secSvc.redactDocument({
      documentId: 'doc-a',
      filePath: pdfA,
      termsToStrip: ['CONFIDENTIAL-TOKEN-9911'],
      regions: [],
      outputPath: redactedPath,
    });
    expect(res.ok).toBe(true);
    const raw = (await readFile(redactedPath)).toString('latin1');
    expect(raw).not.toContain('CONFIDENTIAL-TOKEN-9911');
  });

  it('Flow 4: merge multiple PDFs cleanly', async () => {
    const editSvc = new PdfEditingService();
    const mergedPath = join(tempDir, 'merged.pdf');
    const res = await editSvc.mergeDocuments([pdfA, pdfB], mergedPath);
    expect(res.ok).toBe(true);

    const mergedDoc = await PDFDocument.load(toUint8(await readFile(mergedPath)));
    expect(mergedDoc.getPageCount()).toBe(2);
  });
});
