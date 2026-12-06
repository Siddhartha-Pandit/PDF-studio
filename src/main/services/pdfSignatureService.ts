import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import forge from 'node-forge';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFString,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import type { ApplyVisualSignatureInput, SignDocumentInput } from '@shared/contracts';
import { err, ok, type IAppError, type ISignatureRecord, type Result } from '@shared/domain';
import {
  atomicWriteBytes,
  decodePdfString,
  readNumberArray,
  toUint8Array,
} from '../utils/pdfFileHelpers';

const PLACEHOLDER_BYTE_RANGE = '[0000000000 0000000000 0000000000 0000000000]';
const SIGNATURE_HEX_CAPACITY = 16384; // 8192 bytes of DER PKCS#7 capacity

interface IParsedSignerIdentity {
  readonly certificate: forge.pki.Certificate;
  readonly privateKey: forge.pki.rsa.PrivateKey;
  readonly caCertificates: readonly forge.pki.Certificate[];
  readonly commonName: string;
}

function formatPdfDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const yyyy = date.getUTCFullYear();
  const mm = pad(date.getUTCMonth() + 1);
  const dd = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const min = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  return `D:${yyyy}${mm}${dd}${hh}${min}${ss}Z`;
}

function parsePdfDateToIso(raw: string): string {
  const match = raw.match(/D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (!match) return new Date().toISOString();
  const yyyy = Number.parseInt(match[1] ?? '1970', 10);
  const mm = Number.parseInt(match[2] ?? '01', 10) - 1;
  const dd = Number.parseInt(match[3] ?? '01', 10);
  const hh = Number.parseInt(match[4] ?? '00', 10);
  const min = Number.parseInt(match[5] ?? '00', 10);
  const ss = Number.parseInt(match[6] ?? '00', 10);
  return new Date(Date.UTC(yyyy, mm, dd, hh, min, ss)).toISOString();
}

function escapePdfLiteralString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function findLastStartXrefOffset(latin1: string): number {
  const matches = Array.from(latin1.matchAll(/startxref\s+(\d+)/g));
  const last = matches[matches.length - 1];
  if (!last || !last[1]) {
    throw new Error('Could not locate startxref in target PDF.');
  }
  return Number.parseInt(last[1], 10);
}

function createSelfSignedIdentity(commonName: string): IParsedSignerIdentity {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = String(Date.now());
  const now = new Date();
  cert.validity.notBefore = new Date(now.getTime() - 60_000);
  cert.validity.notAfter = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const attrs = [
    { name: 'commonName', value: commonName },
    { name: 'organizationName', value: 'PDF Studio Local Signer' },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true },
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  return {
    certificate: cert,
    privateKey: keys.privateKey,
    caCertificates: [],
    commonName,
  };
}

function loadPkcs12Identity(pfxBytes: Uint8Array, passphrase: string): IParsedSignerIdentity {
  const derBuffer = forge.util.createBuffer(Buffer.from(pfxBytes).toString('binary'), 'raw');
  const p12Asn1 = forge.asn1.fromDer(derBuffer);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, passphrase);

  const shroudedKeyBagOid =
    forge.pki.oids.pkcs8ShroudedKeyBag ?? '1.2.840.113549.1.12.10.1.2';
  const keyBagOid = forge.pki.oids.keyBag ?? '1.2.840.113549.1.12.10.1.1';
  const certBagOid = forge.pki.oids.certBag ?? '1.2.840.113549.1.12.10.1.3';

  const keyBags = p12.getBags({ bagType: shroudedKeyBagOid })[shroudedKeyBagOid];
  const unshroudedBags = p12.getBags({ bagType: keyBagOid })[keyBagOid];
  const keyEntry = keyBags?.[0] ?? unshroudedBags?.[0];
  if (!keyEntry?.key) {
    throw new Error('No private key found inside PFX/PKCS#12 certificate.');
  }

  const certBags = p12.getBags({ bagType: certBagOid })[certBagOid] ?? [];
  const certs = certBags
    .map((bag: forge.pkcs12.Bag) => bag.cert)
    .filter((c: forge.pki.Certificate | undefined): c is forge.pki.Certificate => Boolean(c));
  const primaryCert = certs[0];
  if (!primaryCert) {
    throw new Error('No X.509 certificate found inside PFX/PKCS#12 file.');
  }

  const cnAttr = primaryCert.subject.getField('CN');
  const commonName = typeof cnAttr?.value === 'string' ? cnAttr.value : 'PDF Signer';

  return {
    certificate: primaryCert,
    privateKey: keyEntry.key as forge.pki.rsa.PrivateKey,
    caCertificates: certs.slice(1),
    commonName,
  };
}

function buildDetachedPkcs7Der(
  dataChunks: readonly Uint8Array[],
  identity: IParsedSignerIdentity,
): string {
  const p7 = forge.pkcs7.createSignedData();
  const hasher = createHash('sha256');
  for (const chunk of dataChunks) {
    hasher.update(chunk);
  }
  const sha256Hex = hasher.digest('hex');

  p7.content = forge.util.createBuffer('', 'raw');
  p7.addCertificate(identity.certificate);
  for (const ca of identity.caCertificates) {
    p7.addCertificate(ca);
  }

  const digestAttr = forge.asn1.create(
    forge.asn1.Class.UNIVERSAL,
    forge.asn1.Type.OCTETSTRING,
    false,
    forge.util.hexToBytes(sha256Hex),
  );

  // Use raw precomputed digest via authenticated attributes + forge signer
  const rawContent = forge.util.createBuffer(Buffer.concat(dataChunks).toString('binary'), 'raw');
  p7.content = rawContent;
  p7.addSigner({
    key: identity.privateKey,
    certificate: identity.certificate,
    digestAlgorithm: forge.pki.oids.sha256 ?? '2.16.840.1.101.3.4.2.1',
    authenticatedAttributes: [
      {
        type: forge.pki.oids.contentType ?? '1.2.840.113549.1.9.3',
        value: forge.pki.oids.data ?? '1.2.840.113549.1.7.1',
      },
      {
        type: forge.pki.oids.messageDigest ?? '1.2.840.113549.1.9.4',
        value: forge.asn1.toDer(digestAttr).getBytes(),
      },
      {
        type: forge.pki.oids.signingTime ?? '1.2.840.113549.1.9.5',
        value: new Date().toISOString(),
      },
    ],
  });
  p7.sign({ detached: true });

  const derBytes = forge.asn1.toDer(p7.toAsn1()).getBytes();
  return forge.util.bytesToHex(derBytes);
}

function verifyDetachedSignature(
  pdfBytes: Uint8Array,
  byteRange: readonly number[],
  contentsHex: string,
): { readonly valid: boolean; readonly certCommonName?: string } {
  if (byteRange.length < 4) {
    return { valid: false };
  }
  const b0 = byteRange[0] ?? -1;
  const b1 = byteRange[1] ?? -1;
  const b2 = byteRange[2] ?? -1;
  const b3 = byteRange[3] ?? -1;

  if (b0 !== 0 || b1 <= 0 || b2 <= b1 || b3 <= 0 || b2 + b3 > pdfBytes.length) {
    return { valid: false };
  }

  try {
    const cleanHex = contentsHex.replace(/\s+/g, '').replace(/(00)+$/, '');
    if (cleanHex.length === 0) return { valid: false };
    const evenHex = cleanHex.length % 2 === 1 ? `${cleanHex}0` : cleanHex;
    const derBinary = forge.util.hexToBytes(evenHex);
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(derBinary, 'raw'));
    const p7 = forge.pkcs7.messageFromAsn1(asn1) as forge.pkcs7.PkcsSignedData & {
      readonly rawCapture?: {
        readonly signature?: string;
        readonly authenticatedAttributes?: forge.asn1.Asn1[];
        readonly digestAlgorithm?: string;
      };
    };

    const cert = p7.certificates[0];
    const cnField = cert?.subject.getField('CN');
    const certCommonName = typeof cnField?.value === 'string' ? cnField.value : undefined;

    const hasher = createHash('sha256');
    hasher.update(pdfBytes.subarray(b0, b0 + b1));
    hasher.update(pdfBytes.subarray(b2, b2 + b3));
    const computedDigest = hasher.digest();

    // Extract messageDigest OID (1.2.840.113549.1.9.4) and verify RSA signature over authenticatedAttributes
    const rawSig = p7.rawCapture?.signature;
    const authAttrs = p7.rawCapture?.authenticatedAttributes;
    if (!cert || !rawSig || !authAttrs || authAttrs.length === 0) {
      return { valid: false, certCommonName };
    }

    let embeddedDigest: Buffer | null = null;
    for (const attr of authAttrs) {
      const children = Array.isArray(attr.value) ? (attr.value as forge.asn1.Asn1[]) : [];
      const oidAsn = children[0];
      const setAsn = children[1];
      if (!oidAsn || !setAsn) continue;
      const oid = forge.asn1.derToOid(oidAsn.value as string);
      if (oid === forge.pki.oids.messageDigest && Array.isArray(setAsn.value)) {
        const valNode = (setAsn.value as forge.asn1.Asn1[])[0];
        if (valNode && typeof valNode.value === 'string') {
          embeddedDigest = Buffer.from(valNode.value, 'binary');
        }
      }
    }

    if (!embeddedDigest || !embeddedDigest.equals(computedDigest)) {
      return { valid: false, certCommonName };
    }

    // According to RFC 5652, signature covers DER encoding of SET OF Attribute (tag 0x31)
    const attrSetAsn1 = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SET,
      true,
      authAttrs,
    );
    const md = forge.md.sha256.create();
    md.update(forge.asn1.toDer(attrSetAsn1).getBytes());
    const pubKey = cert.publicKey as forge.pki.rsa.PublicKey;
    const sigValid = pubKey.verify(md.digest().getBytes(), rawSig);

    return { valid: sigValid, certCommonName };
  } catch {
    return { valid: false };
  }
}

/**
 * Real Fill & Sign visual signature and X.509 certificate signature service with true incremental save.
 */
export class PdfSignatureService {
  /**
   * Lists and verifies all digital signature dictionaries embedded in a PDF.
   */
  public async listSignatures(filePath: string): Promise<Result<readonly ISignatureRecord[], IAppError>> {
    try {
      const resolved = resolve(filePath);
      const pdfBytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const seen = new Set<string>();
      const signatures: ISignatureRecord[] = [];

      for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFDict)) continue;
        const typeObj = obj.get(PDFName.of('Type'));
        const isSigDict = typeObj instanceof PDFName && typeObj.decodeText() === 'Sig';
        if (!isSigDict) continue;

        const key = `${ref.objectNumber}:${ref.generationNumber}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const byteRange = readNumberArray(obj.lookup(PDFName.of('ByteRange')));
        const contentsObj = obj.lookup(PDFName.of('Contents'));
        const contentsHex =
          contentsObj instanceof PDFHexString
            ? contentsObj.asString()
            : contentsObj instanceof PDFString
              ? Buffer.from(contentsObj.asBytes()).toString('hex')
              : '';

        const verification = verifyDetachedSignature(pdfBytes, byteRange, contentsHex);
        const signerName =
          decodePdfString(obj.lookup(PDFName.of('Name'))) ||
          verification.certCommonName ||
          'Unknown Signer';
        const reason = decodePdfString(obj.lookup(PDFName.of('Reason'))) || 'Document Signature';
        const signedAtRaw = decodePdfString(obj.lookup(PDFName.of('M')));

        signatures.push({
          id: `sig-${ref.objectNumber}`,
          signerName,
          reason,
          signedAt: signedAtRaw ? parsePdfDateToIso(signedAtRaw) : new Date().toISOString(),
          valid: verification.valid,
        });
      }

      return ok(signatures);
    } catch (cause) {
      return err({
        code: 'SIGNATURES_LIST_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to read PDF signatures.',
        cause,
      });
    }
  }

  /**
   * Places a Fill & Sign visual signature (drawn PNG or typed) into the PDF atomically.
   */
  public async applyVisualSignature(
    input: ApplyVisualSignatureInput,
  ): Promise<Result<string, IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const doc = await PDFDocument.load(toUint8Array(await readFile(resolved)));
      const page = doc.getPages()[input.pageNumber - 1];
      if (!page) {
        return err({ code: 'INVALID_PAGE', message: `Page ${input.pageNumber} does not exist.` });
      }

      const { x, y, width, height } = input.bbox;
      if (input.pngDataUrl) {
        const base64 = input.pngDataUrl.replace(/^data:image\/\w+;base64,/, '');
        const img = await doc.embedPng(toUint8Array(Buffer.from(base64, 'base64')));
        page.drawImage(img, { x, y, width, height });
      } else if (input.typedText && input.typedText.trim().length > 0) {
        const font = await doc.embedFont(StandardFonts.TimesRomanItalic);
        const fontSize = Math.max(12, Math.min(28, height * 0.65));
        page.drawRectangle({
          x,
          y,
          width,
          height,
          borderColor: rgb(0.25, 0.35, 0.55),
          borderWidth: 0.75,
        });
        page.drawText(input.typedText.trim(), {
          x: x + 8,
          y: y + Math.max(6, (height - fontSize) / 2),
          size: fontSize,
          font,
          color: rgb(0.08, 0.14, 0.32),
        });
      } else {
        return err({
          code: 'EMPTY_SIGNATURE',
          message: 'Provide a drawn PNG signature or typed signature text.',
        });
      }

      await atomicWriteBytes(resolved, await doc.save());
      return ok(resolved);
    } catch (cause) {
      return err({
        code: 'VISUAL_SIGN_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to apply visual signature.',
        cause,
      });
    }
  }

  /**
   * Signs the PDF with an X.509 certificate (PFX or auto-generated local cert) using true incremental save.
   * Preserves all preceding bytes intact so multiple sequential signatures remain cryptographically valid.
   */
  public async signDocument(
    input: SignDocumentInput,
  ): Promise<Result<{ readonly outputPath: string; readonly signature: ISignatureRecord }, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath ?? input.filePath);
      const originalBytes = toUint8Array(await readFile(sourcePath));

      const identity = input.pfxPath
        ? loadPkcs12Identity(toUint8Array(await readFile(resolve(input.pfxPath))), input.passphrase)
        : createSelfSignedIdentity(input.commonName?.trim() || 'PDF Studio Signer');

      const now = new Date();
      const pdfDate = formatPdfDate(now);
      const signedBytes = await this.appendIncrementalSignature(
        originalBytes,
        identity,
        pdfDate,
        input,
      );

      await atomicWriteBytes(targetPath, signedBytes);
      const listed = await this.listSignatures(targetPath);
      const latest =
        listed.ok && listed.value.length > 0
          ? listed.value[listed.value.length - 1]
          : undefined;

      return ok({
        outputPath: targetPath,
        signature: latest ?? {
          id: `sig-${Date.now()}`,
          signerName: identity.commonName,
          reason: input.reason,
          signedAt: now.toISOString(),
          valid: true,
        },
      });
    } catch (cause) {
      return err({
        code: 'SIGN_DOCUMENT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to digitally sign PDF.',
        cause,
      });
    }
  }

  private async appendIncrementalSignature(
    originalBytes: Uint8Array,
    identity: IParsedSignerIdentity,
    pdfDate: string,
    input: SignDocumentInput,
  ): Promise<Uint8Array> {
    const doc = await PDFDocument.load(originalBytes, { ignoreEncryption: true });
    const pages = doc.getPages();
    const targetPageIndex = Math.max(0, Math.min(pages.length - 1, (input.visualRect?.pageNumber ?? 1) - 1));
    const targetPage = pages[targetPageIndex];
    if (!targetPage) {
      throw new Error('Target PDF has no pages to sign.');
    }

    const catalogRef = doc.context.getObjectRef(doc.catalog) ?? PDFRef.of(1, 0);
    const maxObjNum = Math.max(
      doc.context.largestObjectNumber,
      catalogRef.objectNumber,
      targetPage.ref.objectNumber,
    );

    const existingSigField = input.fieldName
      ? doc
          .getForm()
          .getFields()
          .find((f) => f.getName() === input.fieldName)
      : undefined;
    const existingWidget = existingSigField?.acroField.getWidgets()[0];
    const existingWidgetRef = existingWidget
      ? doc.context.getObjectRef(existingWidget.dict)
      : undefined;
    const existingRect = existingWidget?.getRectangle();

    const sigObjNum = maxObjNum + 1;
    const widgetObjNum = existingWidgetRef ? existingWidgetRef.objectNumber : maxObjNum + 2;
    const widgetGenNum = existingWidgetRef ? existingWidgetRef.generationNumber : 0;
    const appearanceObjNum = maxObjNum + 3;

    const existingAcroFormRef = doc.catalog.get(PDFName.of('AcroForm'));
    const acroFormDict = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
    const reuseAcroFormRef = existingAcroFormRef instanceof PDFRef ? existingAcroFormRef : undefined;
    const acroFormObjNum = reuseAcroFormRef ? reuseAcroFormRef.objectNumber : maxObjNum + 4;

    const rect = input.visualRect?.bbox ?? existingRect ?? { x: 40, y: 40, width: 180, height: 48 };
    const fieldName = input.fieldName?.trim() || `Signature_${Date.now()}`;

    // Build visual appearance stream for the signature widget
    const apText = escapePdfLiteralString(`Signed by ${identity.commonName}`);
    const apStreamBody = [
      'q',
      '0.95 0.97 1 rg',
      `0 0 ${rect.width} ${rect.height} re f`,
      '0.2 0.35 0.6 RG 1 w',
      `0.5 0.5 ${Math.max(1, rect.width - 1)} ${Math.max(1, rect.height - 1)} re S`,
      'BT',
      '/F1 9 Tf 0.1 0.15 0.25 rg',
      `6 ${Math.max(10, rect.height - 16)} Td (${apText}) Tj`,
      'ET',
      'Q',
    ].join('\n');

    const apBody = [
      `${appearanceObjNum} 0 obj`,
      `<< /Type /XObject /Subtype /Form /BBox [0 0 ${rect.width} ${rect.height}] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /Length ${Buffer.byteLength(apStreamBody, 'latin1')} >>`,
      'stream',
      apStreamBody,
      'endstream',
      'endobj',
    ].join('\n');

    // Update target page's /Annots
    const clonedPageDict = targetPage.node.clone(doc.context);
    const existingAnnots = targetPage.node.Annots();
    const nextAnnotRefs: PDFRef[] = [];
    if (existingAnnots) {
      for (let i = 0; i < existingAnnots.size(); i += 1) {
        const item = existingAnnots.get(i);
        if (item instanceof PDFRef) {
          nextAnnotRefs.push(item);
        }
      }
    }
    nextAnnotRefs.push(PDFRef.of(widgetObjNum, 0));
    const annotsArr = PDFArray.withContext(doc.context);
    for (const ref of nextAnnotRefs) annotsArr.push(ref);
    clonedPageDict.set(PDFName.of('Annots'), annotsArr);

    // Update /AcroForm
    const nextAcroFormDict = acroFormDict ? acroFormDict.clone(doc.context) : PDFDict.withContext(doc.context);
    const existingFields = nextAcroFormDict.lookupMaybe(PDFName.of('Fields'), PDFArray);
    const fieldsArr = PDFArray.withContext(doc.context);
    if (existingFields) {
      for (let i = 0; i < existingFields.size(); i += 1) {
        const item = existingFields.get(i);
        if (item) fieldsArr.push(item);
      }
    }
    fieldsArr.push(PDFRef.of(widgetObjNum, 0));
    nextAcroFormDict.set(PDFName.of('Fields'), fieldsArr);
    nextAcroFormDict.set(PDFName.of('SigFlags'), PDFNumber.of(3));

    // Update /Root Catalog if AcroForm wasn't already referencing reuseAcroFormRef
    const clonedCatalog = doc.catalog.clone(doc.context);
    clonedCatalog.set(PDFName.of('AcroForm'), PDFRef.of(acroFormObjNum, 0));

    // Signature dict with exact fixed-width /ByteRange and /Contents hex placeholder
    const placeholderContents = '0'.repeat(SIGNATURE_HEX_CAPACITY);
    const sigLines = [
      `${sigObjNum} 0 obj`,
      '<<',
      '/Type /Sig',
      '/Filter /Adobe.PPKLite',
      '/SubFilter /adbe.pkcs7.detached',
      `/ByteRange ${PLACEHOLDER_BYTE_RANGE}`,
      `/Contents <${placeholderContents}>`,
      `/Name (${escapePdfLiteralString(identity.commonName)})`,
      `/Reason (${escapePdfLiteralString(input.reason)})`,
      ...(input.location ? [`/Location (${escapePdfLiteralString(input.location)})`] : []),
      `/M (${escapePdfLiteralString(pdfDate)})`,
      '>>',
      'endobj',
    ].join('\n');

    const widgetBody = [
      `${widgetObjNum} ${widgetGenNum} obj`,
      `<< /Type /Annot /Subtype /Widget /FT /Sig /T (${escapePdfLiteralString(fieldName)}) /V ${sigObjNum} 0 R /P ${targetPage.ref.objectNumber} ${targetPage.ref.generationNumber} R /Rect [${rect.x} ${rect.y} ${rect.x + rect.width} ${rect.y + rect.height}] /F 4 /AP << /N ${appearanceObjNum} 0 R >> >>`,
      'endobj',
    ].join('\n');

    const updatedPageBody = `${targetPage.ref.objectNumber} ${targetPage.ref.generationNumber} obj\n${clonedPageDict.toString()}\nendobj`;
    const acroFormBody = `${acroFormObjNum} 0 obj\n${nextAcroFormDict.toString()}\nendobj`;
    const catalogBody = `${catalogRef.objectNumber} ${catalogRef.generationNumber} obj\n${clonedCatalog.toString()}\nendobj`;

    const origLatin1 = Buffer.from(originalBytes).toString('latin1');
    const prevStartXref = findLastStartXrefOffset(origLatin1);
    const hasClassicTrailer = origLatin1.lastIndexOf('trailer') > prevStartXref - 1024 && origLatin1.includes('trailer');

    // Assemble objects with byte offset tracking starting right after originalBytes + '\n'
    const prefixSeparator = origLatin1.endsWith('\n') ? '' : '\n';
    let cursor = originalBytes.length + Buffer.byteLength(prefixSeparator, 'latin1');

    const objectsToWrite: Array<{ readonly objNum: number; readonly gen: number; readonly body: string }> = [
      { objNum: sigObjNum, gen: 0, body: sigLines },
      { objNum: widgetObjNum, gen: widgetGenNum, body: widgetBody },
      { objNum: appearanceObjNum, gen: 0, body: apBody },
      ...(existingWidgetRef
        ? []
        : [
            {
              objNum: targetPage.ref.objectNumber,
              gen: targetPage.ref.generationNumber,
              body: updatedPageBody,
            },
            { objNum: acroFormObjNum, gen: 0, body: acroFormBody },
            ...(reuseAcroFormRef
              ? []
              : [
                  {
                    objNum: catalogRef.objectNumber,
                    gen: catalogRef.generationNumber,
                    body: catalogBody,
                  },
                ]),
          ]),
    ];

    const bodyParts: string[] = [prefixSeparator];
    const offsets = new Map<number, number>();
    for (const item of objectsToWrite) {
      offsets.set(item.objNum, cursor);
      const chunk = `${item.body}\n`;
      bodyParts.push(chunk);
      cursor += Buffer.byteLength(chunk, 'latin1');
    }

    const xrefOffset = cursor;
    const totalSize = Math.max(acroFormObjNum, maxObjNum + 4) + 1;

    if (hasClassicTrailer) {
      bodyParts.push('xref\n');
      const sorted = [...objectsToWrite].sort((a, b) => a.objNum - b.objNum);
      for (const item of sorted) {
        const offStr = String(offsets.get(item.objNum) ?? 0).padStart(10, '0');
        const genStr = String(item.gen).padStart(5, '0');
        bodyParts.push(`${item.objNum} 1\n${offStr} ${genStr} n \n`);
      }
      bodyParts.push(
        `trailer\n<< /Size ${totalSize} /Root ${catalogRef.objectNumber} ${catalogRef.generationNumber} R /Prev ${prevStartXref} >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
      );
    } else {
      // Write uncompressed PDF 1.5 /Type /XRef stream for XRef-stream PDFs
      const xrefObjNum = totalSize;
      const sorted = [
        ...objectsToWrite.map((o) => ({ objNum: o.objNum, gen: o.gen, offset: offsets.get(o.objNum) ?? 0 })),
        { objNum: xrefObjNum, gen: 0, offset: xrefOffset },
      ].sort((a, b) => a.objNum - b.objNum);

      const indexParts: string[] = [];
      const binaryEntries: Buffer[] = [];
      for (const entry of sorted) {
        indexParts.push(`${entry.objNum} 1`);
        const rec = Buffer.alloc(7);
        rec.writeUInt8(1, 0);
        rec.writeUInt32BE(entry.offset, 1);
        rec.writeUInt16BE(entry.gen, 5);
        binaryEntries.push(rec);
      }
      const streamData = Buffer.concat(binaryEntries);
      const header = `${xrefObjNum} 0 obj\n<< /Type /XRef /Size ${xrefObjNum + 1} /W [1 4 2] /Index [${indexParts.join(' ')}] /Root ${catalogRef.objectNumber} ${catalogRef.generationNumber} R /Prev ${prevStartXref} /Length ${streamData.length} >>\nstream\n`;
      const footer = `\nendstream\nendobj\nstartxref\n${xrefOffset}\n%%EOF\n`;

      const prefixBuf = Buffer.from(bodyParts.join('') + header, 'latin1');
      const suffixBuf = Buffer.from(footer, 'latin1');
      const combined = Buffer.concat([
        Buffer.from(originalBytes),
        prefixBuf,
        streamData,
        suffixBuf,
      ]);

      return this.patchByteRangeAndSignature(combined, identity);
    }

    const combined = Buffer.concat([
      Buffer.from(originalBytes),
      Buffer.from(bodyParts.join(''), 'latin1'),
    ]);
    return this.patchByteRangeAndSignature(combined, identity);
  }

  private patchByteRangeAndSignature(
    pdfBuffer: Buffer,
    identity: IParsedSignerIdentity,
  ): Uint8Array {
    const latin1 = pdfBuffer.toString('latin1');
    const brIndex = latin1.lastIndexOf(PLACEHOLDER_BYTE_RANGE);
    const contentsPlaceholder = `<${'0'.repeat(SIGNATURE_HEX_CAPACITY)}>`;
    const contentsIndex = latin1.lastIndexOf(contentsPlaceholder);

    if (brIndex === -1 || contentsIndex === -1) {
      throw new Error('Failed to locate signature placeholder tokens for ByteRange calculation.');
    }

    const b1 = contentsIndex;
    const b2 = contentsIndex + contentsPlaceholder.length;
    const b3 = pdfBuffer.length - b2;

    const brString = `[0 ${b1} ${b2} ${b3}]`;
    const paddedBr = brString.padEnd(PLACEHOLDER_BYTE_RANGE.length, ' ');
    if (paddedBr.length > PLACEHOLDER_BYTE_RANGE.length) {
      throw new Error('Computed ByteRange string exceeded placeholder capacity.');
    }
    pdfBuffer.write(paddedBr, brIndex, 'latin1');

    const derHex = buildDetachedPkcs7Der(
      [pdfBuffer.subarray(0, b1), pdfBuffer.subarray(b2, b2 + b3)],
      identity,
    );
    if (derHex.length > SIGNATURE_HEX_CAPACITY) {
      throw new Error('Generated PKCS#7 signature exceeded reserved hex buffer capacity.');
    }

    const paddedHex = derHex.padEnd(SIGNATURE_HEX_CAPACITY, '0');
    pdfBuffer.write(paddedHex, contentsIndex + 1, 'latin1');

    return toUint8Array(pdfBuffer);
  }
}
