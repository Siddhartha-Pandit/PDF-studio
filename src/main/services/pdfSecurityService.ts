import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decryptPDF, isEncrypted } from '@pdfsmaller/pdf-decrypt';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFStream,
  StandardFonts,
  rgb,
  type PDFPage,
} from 'pdf-lib';
import type {
  BatesNumberingInput,
  DecryptDocumentInput,
  EncryptDocumentInput,
  RedactDocumentInput,
  SanitizeDocumentInput,
} from '@shared/contracts';
import { err, ok, type IAppError, type IBoundingBox, type Result } from '@shared/domain';
import {
  atomicWriteBytes,
  decodePdfString,
  parsePageRange,
  readNumberArray,
  toUint8Array,
} from '../utils/pdfFileHelpers';

function boxesOverlap(a: IBoundingBox, b: IBoundingBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function pointInsideRegion(px: number, py: number, region: IBoundingBox): boolean {
  const pad = 12;
  return (
    px >= region.x - pad &&
    px <= region.x + region.width + pad &&
    py >= region.y - pad &&
    py <= region.y + region.height + pad
  );
}

function decodeContentStreamBytes(stream: PDFStream): string {
  if (stream instanceof PDFRawStream) {
    const filterObj = stream.dict.lookup(PDFName.of('Filter'));
    const isFlate =
      (filterObj instanceof PDFName && filterObj.decodeText() === 'FlateDecode') ||
      (filterObj instanceof PDFArray &&
        filterObj.size() > 0 &&
        filterObj.get(0) instanceof PDFName &&
        (filterObj.get(0) as PDFName).decodeText() === 'FlateDecode');

    const raw = stream.getContents();
    if (isFlate) {
      try {
        return inflateSync(raw).toString('latin1');
      } catch {
        return Buffer.from(raw).toString('latin1');
      }
    }
    return Buffer.from(raw).toString('latin1');
  }
  return '';
}

function unescapePdfLiteral(literal: string): string {
  return literal
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\b/g, '\b')
    .replace(/\\f/g, '\f')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractTextFromTjArray(arrayBody: string): string {
  const parts: string[] = [];
  const tokenRegex = /\(((?:\\.|[^\\()])*)\)|<([0-9a-fA-F\s]*)>/g;
  for (const match of arrayBody.matchAll(tokenRegex)) {
    if (match[1] !== undefined) {
      parts.push(unescapePdfLiteral(match[1]));
    } else if (match[2] !== undefined) {
      parts.push(Buffer.from(match[2].replace(/\s+/g, ''), 'hex').toString('latin1'));
    }
  }
  return parts.join('');
}

function containsSensitiveTerm(text: string, terms: readonly string[]): boolean {
  if (terms.length === 0) return false;
  const lower = text.toLowerCase();
  return terms.some((term) => term.length > 0 && lower.includes(term.toLowerCase()));
}

/**
 * Scrubs matched terms or coordinate-covered text operations inside a decoded PDF content stream.
 */
function stripSensitiveOpsFromStream(
  content: string,
  terms: readonly string[],
  pageRegions: readonly IBoundingBox[],
): { readonly updated: string; readonly modified: boolean } {
  let modified = false;
  let currentX = 0;
  let currentY = 0;
  const lineOutput: string[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine;

    // Approximate current text cursor from Tm / Td / TD operators
    const tmMatch = line.match(
      /[-+]?\d*\.?\d+\s+[-+]?\d*\.?\d+\s+[-+]?\d*\.?\d+\s+[-+]?\d*\.?\d+\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+Tm/,
    );
    if (tmMatch?.[1] && tmMatch[2]) {
      currentX = Number.parseFloat(tmMatch[1]);
      currentY = Number.parseFloat(tmMatch[2]);
    } else {
      const tdMatch = line.match(/([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+T[dD]/);
      if (tdMatch?.[1] && tdMatch[2]) {
        currentX += Number.parseFloat(tdMatch[1]);
        currentY += Number.parseFloat(tdMatch[2]);
      }
    }

    const cursorInsideRedaction = pageRegions.some((r) => pointInsideRegion(currentX, currentY, r));

    // Handle "(...) Tj" and "<...> Tj"
    line = line.replace(
      /(\((?:\\.|[^\\()])*\)|<[0-9a-fA-F\s]*>)\s*Tj/g,
      (full, token: string) => {
        const decoded = token.startsWith('(')
          ? unescapePdfLiteral(token.slice(1, -1))
          : Buffer.from(token.slice(1, -1).replace(/\s+/g, ''), 'hex').toString('latin1');
        if (cursorInsideRedaction || containsSensitiveTerm(decoded, terms)) {
          modified = true;
          return '() Tj';
        }
        return full;
      },
    );

    // Handle "[...] TJ"
    line = line.replace(/\[((?:\\.|[^\]])*)\]\s*TJ/g, (full, body: string) => {
      const decoded = extractTextFromTjArray(body);
      if (cursorInsideRedaction || containsSensitiveTerm(decoded, terms)) {
        modified = true;
        return '[()] TJ';
      }
      return full;
    });

    lineOutput.push(line);
  }

  let joined = lineOutput.join('\n');

  // Final pass to wipe any remaining multi-op literal string occurrence for exact termsToStrip
  for (const term of terms) {
    if (!term) continue;
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const literalPattern = new RegExp(escapedTerm, 'gi');
    if (literalPattern.test(joined)) {
      joined = joined.replace(literalPattern, '');
      modified = true;
    }
  }

  return { updated: joined, modified };
}

/**
 * Real PDF security service: AES/RC4 encryption/decryption, true content-stream redaction,
 * metadata/JS/embedded/layer sanitization, and Bates numbering.
 */
export class PdfSecurityService {
  /**
   * Encrypts a PDF file with user/owner passwords and permission flags.
   */
  public async encryptDocument(input: EncryptDocumentInput): Promise<Result<string, IAppError>> {
    try {
      if (!input.filePath) {
        return err({ code: 'MISSING_FILE_PATH', message: 'A source PDF file path is required.' });
      }
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const rawBytes = toUint8Array(await readFile(sourcePath));

      const status = await isEncrypted(rawBytes);
      if (status.encrypted) {
        return err({
          code: 'ALREADY_ENCRYPTED',
          message: 'This PDF is already encrypted. Decrypt it first before re-encrypting.',
        });
      }

      const encryptedBytes = await encryptPDF(rawBytes, input.userPassword ?? '', {
        ownerPassword: input.ownerPassword,
        algorithm: input.algorithm === 'aes-256' ? 'AES-256' : 'RC4',
        allowPrinting: input.allowPrinting,
        allowCopying: input.allowCopying,
        allowModifying: input.allowModifying,
        allowAnnotating: input.allowModifying,
        allowFillingForms: input.allowModifying,
        allowExtraction: input.allowCopying,
        allowAssembly: input.allowModifying,
        allowHighQualityPrint: input.allowPrinting,
      });

      await atomicWriteBytes(targetPath, encryptedBytes);
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'ENCRYPT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to encrypt PDF.',
        cause,
      });
    }
  }

  /**
   * Decrypts an encrypted PDF with the supplied password and saves the unlocked output.
   */
  public async decryptDocument(
    input: DecryptDocumentInput,
  ): Promise<Result<{ readonly outputPath: string; readonly decrypted: boolean }, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath ?? input.filePath);
      const rawBytes = toUint8Array(await readFile(sourcePath));

      const status = await isEncrypted(rawBytes);
      if (!status.encrypted) {
        await atomicWriteBytes(targetPath, rawBytes);
        return ok({ outputPath: targetPath, decrypted: true });
      }

      const decryptedBytes = await decryptPDF(rawBytes, input.password);
      // Verify the unlocked bytes parse cleanly without encryption
      await PDFDocument.load(decryptedBytes);
      await atomicWriteBytes(targetPath, decryptedBytes);

      return ok({ outputPath: targetPath, decrypted: true });
    } catch (cause) {
      return err({
        code: 'DECRYPT_FAILED',
        message:
          cause instanceof Error
            ? `Unable to decrypt PDF (check password): ${cause.message}`
            : 'Unable to decrypt PDF.',
        cause,
      });
    }
  }

  /**
   * Performs true PDF redaction: strips underlying matching text/operators from page content
   * streams, removes matching annotations & metadata, and paints permanent black redaction boxes.
   */
  public async redactDocument(input: RedactDocumentInput): Promise<Result<string, IAppError>> {
    try {
      if (!input.filePath) {
        return err({ code: 'MISSING_FILE_PATH', message: 'A source PDF file path is required.' });
      }
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const doc = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));
      const terms = (input.termsToStrip ?? []).map((t) => t.trim()).filter(Boolean);
      const pages = doc.getPages();

      for (let idx = 0; idx < pages.length; idx += 1) {
        const page = pages[idx];
        if (!page) continue;
        const pageNum = idx + 1;
        const pageRegions = input.regions
          .filter((r) => r.pageNumber === pageNum)
          .map((r) => r.bbox);

        // 1. Strip text operators from page content streams
        if (terms.length > 0 || pageRegions.length > 0) {
          this.scrubPageContentStreams(doc, page, terms, pageRegions);
          this.scrubPageAnnotations(page, terms, pageRegions);
        }

        // 2. Burn opaque black redaction rectangles onto the page
        for (const region of pageRegions) {
          page.drawRectangle({
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
            color: rgb(0, 0, 0),
          });
        }
      }

      // 3. Scrub matched sensitive terms from Info metadata if any terms were stripped
      if (terms.length > 0) {
        this.scrubMetadataTerms(doc, terms);
      }

      await atomicWriteBytes(targetPath, await doc.save({ useObjectStreams: false }));
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'REDACT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to redact PDF.',
        cause,
      });
    }
  }

  /**
   * Sanitizes a PDF by stripping metadata, JavaScript actions, embedded files, and hidden layers.
   */
  public async sanitizeDocument(input: SanitizeDocumentInput): Promise<Result<string, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const doc = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));

      if (input.removeMetadata) {
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('');
        doc.catalog.delete(PDFName.of('Metadata'));
        doc.context.trailerInfo.Info = undefined;
      }

      const namesDict = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);

      if (input.removeJavaScript) {
        namesDict?.delete(PDFName.of('JavaScript'));
        this.stripJavaScriptActions(doc.catalog);
        for (const page of doc.getPages()) {
          page.node.delete(PDFName.of('AA'));
          this.stripPageAnnotationScripts(page);
        }
      }

      if (input.removeEmbeddedFiles) {
        namesDict?.delete(PDFName.of('EmbeddedFiles'));
        this.stripFileAttachments(doc);
      }

      if (input.removeHiddenLayers) {
        doc.catalog.delete(PDFName.of('OCProperties'));
        this.stripHiddenAnnotations(doc);
      }

      await atomicWriteBytes(targetPath, await doc.save({ useObjectStreams: false }));
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'SANITIZE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to sanitize PDF.',
        cause,
      });
    }
  }

  /**
   * Applies sequential Bates numbering stamps across the selected PDF page range.
   */
  public async applyBatesNumbering(input: BatesNumberingInput): Promise<Result<string, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const doc = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));
      const font = await doc.embedFont(StandardFonts.CourierBold);
      const pages = doc.getPages();
      const targetPages = parsePageRange(input.pageRange, pages.length);

      targetPages.forEach((pageNum, seqIndex) => {
        const page = pages[pageNum - 1];
        if (!page) return;
        const label = `${input.prefix}${String(input.startNumber + seqIndex).padStart(input.digits, '0')}`;
        const fontSize = 10;
        const textWidth = font.widthOfTextAtSize(label, fontSize);
        const { width, height } = page.getSize();
        const margin = 24;

        const x = input.position.endsWith('right') ? Math.max(margin, width - textWidth - margin) : margin;
        const y = input.position.startsWith('top') ? Math.max(margin, height - margin - 8) : margin;

        page.drawRectangle({
          x: x - 4,
          y: y - 3,
          width: textWidth + 8,
          height: fontSize + 6,
          color: rgb(1, 1, 1),
          opacity: 0.85,
        });
        page.drawText(label, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(0.1, 0.1, 0.1),
        });
      });

      await atomicWriteBytes(targetPath, await doc.save());
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'BATES_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to apply Bates numbering.',
        cause,
      });
    }
  }

  private scrubPageContentStreams(
    doc: PDFDocument,
    page: PDFPage,
    terms: readonly string[],
    pageRegions: readonly IBoundingBox[],
  ): void {
    const rawContentsRef = page.node.get(PDFName.of('Contents'));
    const contents = page.node.lookup(PDFName.of('Contents'));
    if (!contents) return;

    if (contents instanceof PDFArray) {
      const nextRefs: PDFRef[] = [];
      for (let i = 0; i < contents.size(); i += 1) {
        const item = contents.get(i);
        if (!(item instanceof PDFRef)) continue;
        const stream = doc.context.lookup(item);
        if (stream instanceof PDFStream) {
          const text = decodeContentStreamBytes(stream);
          const { updated, modified } = stripSensitiveOpsFromStream(text, terms, pageRegions);
          if (modified) {
            const replacement = doc.context.flateStream(
              toUint8Array(Buffer.from(updated, 'latin1')),
            );
            nextRefs.push(doc.context.register(replacement));
            doc.context.delete(item);
            continue;
          }
        }
        nextRefs.push(item);
      }
      const arr = PDFArray.withContext(doc.context);
      for (const r of nextRefs) arr.push(r);
      page.node.set(PDFName.of('Contents'), arr);
      return;
    }

    if (contents instanceof PDFStream) {
      const text = decodeContentStreamBytes(contents);
      const { updated, modified } = stripSensitiveOpsFromStream(text, terms, pageRegions);
      if (modified) {
        const replacement = doc.context.flateStream(toUint8Array(Buffer.from(updated, 'latin1')));
        page.node.set(PDFName.of('Contents'), doc.context.register(replacement));
        if (rawContentsRef instanceof PDFRef) {
          doc.context.delete(rawContentsRef);
        }
      }
    }
  }

  private scrubPageAnnotations(
    page: PDFPage,
    terms: readonly string[],
    pageRegions: readonly IBoundingBox[],
  ): void {
    const annots = page.node.Annots();
    if (!annots) return;

    for (let i = annots.size() - 1; i >= 0; i -= 1) {
      const dict = annots.lookupMaybe(i, PDFDict);
      if (!dict) continue;
      const rectNums = readNumberArray(dict.lookup(PDFName.of('Rect')));
      const box: IBoundingBox | null =
        rectNums.length >= 4
          ? {
              x: Math.min(rectNums[0] ?? 0, rectNums[2] ?? 0),
              y: Math.min(rectNums[1] ?? 0, rectNums[3] ?? 0),
              width: Math.abs((rectNums[2] ?? 0) - (rectNums[0] ?? 0)),
              height: Math.abs((rectNums[3] ?? 0) - (rectNums[1] ?? 0)),
            }
          : null;

      const body = [
        decodePdfString(dict.lookup(PDFName.of('Contents'))),
        decodePdfString(dict.lookup(PDFName.of('T'))),
        decodePdfString(dict.lookup(PDFName.of('PDFStudioQuote'))),
      ].join(' ');

      const hitRegion = box ? pageRegions.some((r) => boxesOverlap(box, r)) : false;
      const hitTerm = containsSensitiveTerm(body, terms);
      if (hitRegion || hitTerm) {
        annots.remove(i);
      }
    }
  }

  private scrubMetadataTerms(doc: PDFDocument, terms: readonly string[]): void {
    const fields: Array<[string | undefined, (next: string) => void]> = [
      [doc.getTitle(), (v) => doc.setTitle(v)],
      [doc.getAuthor(), (v) => doc.setAuthor(v)],
      [doc.getSubject(), (v) => doc.setSubject(v)],
      [doc.getCreator(), (v) => doc.setCreator(v)],
    ];
    for (const [val, setter] of fields) {
      if (val && containsSensitiveTerm(val, terms)) {
        setter('');
      }
    }
    doc.catalog.delete(PDFName.of('Metadata'));
  }

  private stripJavaScriptActions(catalog: PDFDict): void {
    const openAction = catalog.lookupMaybe(PDFName.of('OpenAction'), PDFDict);
    if (openAction) {
      const actionType = openAction.lookup(PDFName.of('S'));
      if (actionType instanceof PDFName && actionType.decodeText() === 'JavaScript') {
        catalog.delete(PDFName.of('OpenAction'));
      }
    }
    catalog.delete(PDFName.of('AA'));
  }

  private stripPageAnnotationScripts(page: PDFPage): void {
    const annots = page.node.Annots();
    if (!annots) return;
    for (let i = 0; i < annots.size(); i += 1) {
      const dict = annots.lookupMaybe(i, PDFDict);
      if (!dict) continue;
      dict.delete(PDFName.of('AA'));
      const action = dict.lookupMaybe(PDFName.of('A'), PDFDict);
      const s = action?.lookup(PDFName.of('S'));
      if (s instanceof PDFName && s.decodeText() === 'JavaScript') {
        dict.delete(PDFName.of('A'));
      }
    }
  }

  private stripFileAttachments(doc: PDFDocument): void {
    for (const page of doc.getPages()) {
      const annots = page.node.Annots();
      if (!annots) continue;
      for (let i = annots.size() - 1; i >= 0; i -= 1) {
        const dict = annots.lookupMaybe(i, PDFDict);
        const subtype = dict?.lookup(PDFName.of('Subtype'));
        if (subtype instanceof PDFName && subtype.decodeText() === 'FileAttachment') {
          annots.remove(i);
        }
      }
    }
  }

  private stripHiddenAnnotations(doc: PDFDocument): void {
    for (const page of doc.getPages()) {
      const annots = page.node.Annots();
      if (!annots) continue;
      for (let i = annots.size() - 1; i >= 0; i -= 1) {
        const dict = annots.lookupMaybe(i, PDFDict);
        if (!dict) continue;
        dict.delete(PDFName.of('OC'));
        const flagsObj = dict.lookup(PDFName.of('F'));
        const flags =
          flagsObj && 'asNumber' in flagsObj && typeof flagsObj.asNumber === 'function'
            ? (flagsObj.asNumber() as number)
            : 0;
        if ((flags & 2) !== 0 || (flags & 32) !== 0) {
          annots.remove(i);
        }
      }
    }
  }
}
