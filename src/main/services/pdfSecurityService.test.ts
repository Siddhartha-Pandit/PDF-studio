import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { isEncrypted } from '@pdfsmaller/pdf-decrypt';
import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PdfSecurityService } from './pdfSecurityService';

function toUint8(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

describe('PdfSecurityService', () => {
  let tempDir: string;
  let pdfPath: string;
  let service: PdfSecurityService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-security-test-'));
    pdfPath = join(tempDir, 'sensitive.pdf');

    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('PUBLIC-HEADER-OK', { x: 72, y: 740, size: 14, font });
    page.drawText('SECRET-SSN-987-65-4321', { x: 72, y: 700, size: 12, font });
    doc.addPage([612, 792]).drawText('Page Two Content', { x: 72, y: 700, size: 12, font });

    doc.setTitle('Confidential Personnel File');
    doc.setAuthor('HR Dept');
    doc.catalog.set(
      PDFName.of('OpenAction'),
      doc.context.obj({ S: 'JavaScript', JS: 'app.alert("hi");' }),
    );
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({ OCGs: [] }));

    await writeFile(pdfPath, await doc.save({ useObjectStreams: false }));
    service = new PdfSecurityService();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('encrypts with AES-256, inspects status, blocks bad passwords on decrypt, and unlocks with valid password', async () => {
    const initialInspect = await service.inspectSecurity({ filePath: pdfPath });
    expect(initialInspect.ok).toBe(true);
    if (initialInspect.ok) {
      expect(initialInspect.value.encrypted).toBe(false);
    }

    const encryptedPath = join(tempDir, 'locked.pdf');
    const encRes = await service.encryptDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      userPassword: 'open-password',
      ownerPassword: 'owner-password',
      algorithm: 'aes-256',
      allowPrinting: true,
      allowCopying: false,
      allowModifying: false,
      outputPath: encryptedPath,
    });
    expect(encRes.ok).toBe(true);

    const encInspect = await service.inspectSecurity({ filePath: encryptedPath });
    expect(encInspect.ok).toBe(true);
    if (encInspect.ok) {
      expect(encInspect.value.encrypted).toBe(true);
      expect(encInspect.value.algorithm).toBe('AES-256');
    }

    const encState = await isEncrypted(toUint8(await readFile(encryptedPath)));
    expect(encState.encrypted).toBe(true);
    expect(encState.algorithm).toBe('AES-256');

    const badDecrypt = await service.decryptDocument({
      filePath: encryptedPath,
      password: 'wrong-password',
      outputPath: join(tempDir, 'bad-unlock.pdf'),
    });
    expect(badDecrypt.ok).toBe(false);

    const unlockedPath = join(tempDir, 'unlocked.pdf');
    const goodDecrypt = await service.decryptDocument({
      filePath: encryptedPath,
      password: 'open-password',
      outputPath: unlockedPath,
    });
    expect(goodDecrypt.ok).toBe(true);

    const unlockedState = await isEncrypted(toUint8(await readFile(unlockedPath)));
    expect(unlockedState.encrypted).toBe(false);
    const loadedUnlocked = await PDFDocument.load(toUint8(await readFile(unlockedPath)));
    expect(loadedUnlocked.getPageCount()).toBe(2);
  });

  it('performs true redaction by stripping underlying text operators and metadata from streams', async () => {
    const redactedPath = join(tempDir, 'redacted.pdf');
    const res = await service.redactDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      termsToStrip: ['SECRET-SSN-987-65-4321'],
      regions: [
        {
          id: 'r1',
          pageNumber: 1,
          bbox: { x: 70, y: 696, width: 220, height: 18 },
          reason: 'PII',
        },
      ],
      outputPath: redactedPath,
    });
    expect(res.ok).toBe(true);

    const rawBytes = await readFile(redactedPath);
    const loaded = await PDFDocument.load(toUint8(rawBytes));
    let combinedDecodedStreams = rawBytes.toString('latin1');
    for (const [, obj] of loaded.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream) {
        try {
          combinedDecodedStreams += inflateSync(obj.getContents()).toString('latin1');
        } catch {
          combinedDecodedStreams += Buffer.from(obj.getContents()).toString('latin1');
        }
      }
    }

    const decodedWithHexStrings = combinedDecodedStreams.replace(
      /<([0-9a-fA-F]{4,})>/g,
      (_m, hex: string) => Buffer.from(hex, 'hex').toString('latin1'),
    );

    expect(decodedWithHexStrings).not.toContain('SECRET-SSN-987-65-4321');
    expect(decodedWithHexStrings).not.toContain('5345435245542D53534E');
    expect(decodedWithHexStrings).toContain('PUBLIC-HEADER-OK');
  });

  it('sanitizes metadata, JavaScript actions, and hidden layers, and stamps Bates numbers', async () => {
    const sanitizedPath = join(tempDir, 'sanitized.pdf');
    const sanitizeRes = await service.sanitizeDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      removeMetadata: true,
      removeJavaScript: true,
      removeEmbeddedFiles: true,
      removeHiddenLayers: true,
      outputPath: sanitizedPath,
    });
    expect(sanitizeRes.ok).toBe(true);

    const sanitizedDoc = await PDFDocument.load(toUint8(await readFile(sanitizedPath)));
    expect(sanitizedDoc.getTitle() ?? '').toBe('');
    expect(sanitizedDoc.getAuthor() ?? '').toBe('');
    expect(sanitizedDoc.catalog.has(PDFName.of('OpenAction'))).toBe(false);
    expect(sanitizedDoc.catalog.has(PDFName.of('OCProperties'))).toBe(false);

    const batesPath = join(tempDir, 'bates.pdf');
    const batesRes = await service.applyBatesNumbering({
      documentId: 'doc-1',
      filePath: sanitizedPath,
      prefix: 'EXH-',
      startNumber: 100,
      digits: 6,
      position: 'bottom-right',
      outputPath: batesPath,
    });
    expect(batesRes.ok).toBe(true);

    const batesDoc = await PDFDocument.load(toUint8(await readFile(batesPath)));
    expect(batesDoc.getPageCount()).toBe(2);
  });

  it('does not corrupt PDF content-stream operators when redacting short terms like "re"', async () => {
    const safePath = join(tempDir, 'safe-redacted.pdf');
    const res = await service.redactDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      termsToStrip: ['re'],
      regions: [],
      outputPath: safePath,
    });
    expect(res.ok).toBe(true);
    const loaded = await PDFDocument.load(toUint8(await readFile(safePath)));
    expect(loaded.getPageCount()).toBe(2);
  });
});
