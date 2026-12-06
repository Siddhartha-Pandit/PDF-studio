import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PdfFormService } from './pdfFormService';

function toUint8(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

describe('PdfFormService', () => {
  let tempDir: string;
  let pdfPath: string;
  let service: PdfFormService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-forms-test-'));
    pdfPath = join(tempDir, 'form-sample.pdf');
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    doc.addPage([612, 792]);
    await writeFile(pdfPath, await doc.save());
    service = new PdfFormService();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('adds, lists, updates, and flattens AcroForm fields cleanly', async () => {
    const addText = await service.addField({
      documentId: 'doc-1',
      filePath: pdfPath,
      name: 'applicant_name',
      type: 'text',
      pageNumber: 1,
      bbox: { x: 72, y: 680, width: 200, height: 24 },
      required: true,
    });
    expect(addText.ok).toBe(true);

    const addCheck = await service.addField({
      documentId: 'doc-1',
      filePath: pdfPath,
      name: 'accept_terms',
      type: 'checkbox',
      pageNumber: 1,
      bbox: { x: 72, y: 640, width: 18, height: 18 },
      required: false,
    });
    expect(addCheck.ok).toBe(true);

    const addDropdown = await service.addField({
      documentId: 'doc-1',
      filePath: pdfPath,
      name: 'country',
      type: 'dropdown',
      pageNumber: 2,
      bbox: { x: 72, y: 600, width: 160, height: 24 },
      required: false,
      options: ['USA', 'Canada', 'UK'],
    });
    expect(addDropdown.ok).toBe(true);

    const addSig = await service.addField({
      documentId: 'doc-1',
      filePath: pdfPath,
      name: 'client_sig',
      type: 'signature',
      pageNumber: 2,
      bbox: { x: 72, y: 120, width: 180, height: 48 },
      required: true,
    });
    expect(addSig.ok).toBe(true);

    const listed = await service.listFields({ documentId: 'doc-1', filePath: pdfPath });
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.value).toHaveLength(4);
    expect(listed.value.find((f) => f.name === 'country')?.pageNumber).toBe(2);
    expect(listed.value.find((f) => f.name === 'client_sig')?.type).toBe('signature');

    const setRes1 = await service.setFieldValue({
      documentId: 'doc-1',
      filePath: pdfPath,
      fieldName: 'applicant_name',
      value: 'Ada Lovelace',
    });
    expect(setRes1.ok).toBe(true);

    const setRes2 = await service.setFieldValue({
      documentId: 'doc-1',
      filePath: pdfPath,
      fieldName: 'accept_terms',
      value: true,
    });
    expect(setRes2.ok).toBe(true);

    const afterSet = await service.listFields({ documentId: 'doc-1', filePath: pdfPath });
    expect(afterSet.ok).toBe(true);
    if (afterSet.ok) {
      expect(afterSet.value.find((f) => f.name === 'applicant_name')?.value).toBe('Ada Lovelace');
      expect(afterSet.value.find((f) => f.name === 'accept_terms')?.value).toBe(true);
    }

    const delRes = await service.deleteField({
      documentId: 'doc-1',
      filePath: pdfPath,
      fieldName: 'country',
    });
    expect(delRes.ok).toBe(true);
    if (delRes.ok) {
      expect(delRes.value.some((f) => f.name === 'country')).toBe(false);
    }

    const flatRes = await service.flattenForm({ documentId: 'doc-1', filePath: pdfPath });
    expect(flatRes.ok).toBe(true);

    const reloaded = await PDFDocument.load(toUint8(await readFile(pdfPath)));
    expect(reloaded.getForm().getFields()).toHaveLength(0);
  });
});
