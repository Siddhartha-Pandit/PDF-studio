import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import forge from 'node-forge';
import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PdfFormService } from './pdfFormService';
import { PdfSignatureService } from './pdfSignatureService';

function createTestPfx(commonName: string, passphrase: string): Buffer {
  const keys = forge.pki.rsa.generateKeyPair(1024);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  const now = new Date();
  cert.validity.notBefore = new Date(now.getTime() - 60_000);
  cert.validity.notAfter = new Date(now.getTime() + 86_400_000);
  const attrs = [{ name: 'commonName', value: commonName }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], passphrase, {
    algorithm: '3des',
  });
  return Buffer.from(forge.asn1.toDer(p12Asn1).getBytes(), 'binary');
}

describe('PdfSignatureService', () => {
  let tempDir: string;
  let pdfPath: string;
  let pfxPath: string;
  let service: PdfSignatureService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-sign-test-'));
    pdfPath = join(tempDir, 'contract.pdf');
    pfxPath = join(tempDir, 'signer.pfx');

    const doc = await PDFDocument.create();
    doc.setTitle('TamperCheckAgreement');
    const page = doc.addPage([612, 792]);
    page.drawText('Contract Agreement Body', { x: 72, y: 720, size: 16 });
    await writeFile(pdfPath, await doc.save({ useObjectStreams: false }));

    await writeFile(pfxPath, createTestPfx('Elena Vance', 'secret-pass'));
    service = new PdfSignatureService();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('embeds typed and drawn PNG visual signatures cleanly', async () => {
    const typedRes = await service.applyVisualSignature({
      documentId: 'doc-1',
      filePath: pdfPath,
      pageNumber: 1,
      bbox: { x: 72, y: 120, width: 180, height: 48 },
      typedText: 'Grace Hopper',
    });
    expect(typedRes.ok).toBe(true);

    // Minimal valid 1x1 transparent PNG
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const pngRes = await service.applyVisualSignature({
      documentId: 'doc-1',
      filePath: pdfPath,
      pageNumber: 1,
      bbox: { x: 280, y: 120, width: 120, height: 48 },
      pngDataUrl: tinyPngDataUrl,
    });
    expect(pngRes.ok).toBe(true);
  });

  it('appends multiple sequential X.509 signatures incrementally without breaking prior signatures, and detects tampering', async () => {
    const sign1 = await service.signDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      pfxPath,
      passphrase: 'secret-pass',
      reason: 'Legal Approval',
      location: 'NYC',
      visualRect: { pageNumber: 1, bbox: { x: 72, y: 80, width: 200, height: 46 } },
    });
    expect(sign1.ok).toBe(true);
    if (!sign1.ok) return;
    expect(sign1.value.signature.signerName).toBe('Elena Vance');
    expect(sign1.value.signature.valid).toBe(true);

    const afterFirstSize = (await readFile(pdfPath)).length;

    const sign2 = await service.signDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      passphrase: '',
      reason: 'Executive Countersignature',
      commonName: 'Marcus Chen',
      visualRect: { pageNumber: 1, bbox: { x: 300, y: 80, width: 200, height: 46 } },
    });
    expect(sign2.ok).toBe(true);

    const afterSecondBytes = await readFile(pdfPath);
    expect(afterSecondBytes.length).toBeGreaterThan(afterFirstSize);

    const listed = await service.listSignatures(pdfPath);
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.value).toHaveLength(2);
    expect(listed.value[0]?.valid).toBe(true);
    expect(listed.value[1]?.valid).toBe(true);

    // Tamper with early PDF body bytes and confirm verification fails
    const tampered = Buffer.from(afterSecondBytes);
    const bodyIdx = tampered.indexOf('/Helvetica');
    expect(bodyIdx).toBeGreaterThan(-1);
    tampered[bodyIdx + 2] = tampered[bodyIdx + 2] === 101 ? 88 : 101;
    const tamperedPath = join(tempDir, 'tampered.pdf');
    await writeFile(tamperedPath, tampered);

    const tamperedCheck = await service.listSignatures(tamperedPath);
    expect(tamperedCheck.ok).toBe(true);
    if (tamperedCheck.ok) {
      expect(tamperedCheck.value.every((s) => s.valid === false)).toBe(true);
    }
  });

  it('signs an existing unsigned AcroForm signature field incrementally by fieldName', async () => {
    const formService = new PdfFormService();
    const added = await formService.addField({
      documentId: 'doc-1',
      filePath: pdfPath,
      name: 'client_sig',
      type: 'signature',
      pageNumber: 1,
      bbox: { x: 72, y: 120, width: 180, height: 48 },
      required: true,
    });
    expect(added.ok).toBe(true);

    const signed = await service.signDocument({
      documentId: 'doc-1',
      filePath: pdfPath,
      pfxPath,
      passphrase: 'secret-pass',
      reason: 'Field Signature',
      fieldName: 'client_sig',
    });
    expect(signed.ok).toBe(true);
    if (!signed.ok) return;
    expect(signed.value.signature.valid).toBe(true);

    const fields = await formService.listFields({ documentId: 'doc-1', filePath: pdfPath });
    expect(fields.ok).toBe(true);
    if (fields.ok) {
      expect(fields.value.find((f) => f.name === 'client_sig')?.value).toBe('Signed');
    }
  });
});
