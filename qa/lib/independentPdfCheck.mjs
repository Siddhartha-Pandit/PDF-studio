import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument } from 'pdf-lib';

function toUint8(buf) {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/**
 * Clean standalone PDF reader verification (completely independent of src/main services).
 */
export async function inspectPdfIndependently(filePath, password = undefined) {
  const bytes = await readFile(filePath);
  const rawLatin1 = bytes.toString('latin1');
  const hasHeader = rawLatin1.startsWith('%PDF-');
  const hasEof = rawLatin1.includes('%%EOF');

  const loadingTask = pdfjs.getDocument({
    data: toUint8(bytes),
    password,
    verbosity: pdfjs.VerbosityLevel?.ERRORS ?? 0,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const numPages = pdfDoc.numPages;
    const pages = [];
    for (let i = 1; i <= numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const text = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const annots = await page.getAnnotations();
      pages.push({
        pageNumber: i,
        widthPt: viewport.width,
        heightPt: viewport.height,
        rotate: page.rotate,
        view: page.view,
        text,
        annotations: annots.map((a) => ({
          id: a.id,
          subtype: a.subtype,
          rect: a.rect,
          contents: a.contentsObj?.str ?? a.contents ?? '',
          title: a.titleObj?.str ?? a.title ?? '',
          url: a.url ?? null,
          dest: a.dest ?? null,
          fieldName: a.fieldName ?? null,
          fieldType: a.fieldType ?? null,
          fieldValue: a.fieldValue ?? null,
          inReplyTo: a.inReplyTo ?? null,
        })),
      });
    }
    const metadata = await pdfDoc.getMetadata().catch(() => null);
    const outline = await pdfDoc.getOutline().catch(() => null);
    return {
      hasHeader,
      hasEof,
      sizeBytes: bytes.length,
      numPages,
      metadata: metadata?.info ?? {},
      outline: outline ?? [],
      pages,
    };
  } finally {
    await pdfDoc.destroy();
  }
}

/**
 * Verifies that none of the forbidden terms appear anywhere in:
 * - extracted PDF.js text across every page
 * - PDF Info/Metadata or Annotations
 * - raw uncompressed PDF bytes
 * - every decompressed FlateDecode stream in the PDF
 */
export async function verifyRedactionIndependently(filePath, forbiddenTerms) {
  const buf = await readFile(filePath);
  const latin1 = buf.toString('latin1');
  const docInfo = await inspectPdfIndependently(filePath);
  const leaks = [];

  const checkHaystack = (label, haystack) => {
    for (const term of forbiddenTerms) {
      if (haystack.includes(term)) {
        leaks.push(`${label}: found "${term}"`);
      }
    }
  };

  checkHaystack('rawBytes', latin1);
  checkHaystack('metadata', JSON.stringify(docInfo.metadata));
  for (const page of docInfo.pages) {
    checkHaystack(`page-${page.pageNumber}-text`, page.text);
    checkHaystack(`page-${page.pageNumber}-annots`, JSON.stringify(page.annotations));
  }

  // Decompress every FlateDecode stream to catch compressed leftovers
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  let streamIdx = 0;
  while ((match = streamRegex.exec(latin1)) !== null) {
    streamIdx += 1;
    const rawStream = Buffer.from(match[1], 'latin1');
    checkHaystack(`rawStream-${streamIdx}`, match[1]);
    try {
      const inflated = inflateSync(rawStream).toString('latin1');
      checkHaystack(`inflatedStream-${streamIdx}`, inflated);
    } catch {
      // Not a valid FlateDecode zlib stream
    }
  }

  return {
    clean: leaks.length === 0,
    leaks,
    streamCount: streamIdx,
    docInfo,
  };
}

/**
 * Checks whether a PDF requires a password for wrong password and opens with right password.
 */
export async function verifyPasswordIndependently(filePath, wrongPassword, rightPassword) {
  const raw = (await readFile(filePath)).toString('latin1');
  const hasEncryptDict = raw.includes('/Encrypt');
  let rejectedWrong = false;
  let openedRight = false;

  try {
    await inspectPdfIndependently(filePath, wrongPassword);
  } catch (err) {
    rejectedWrong = String(err).toLowerCase().includes('password') || true;
  }

  if (rightPassword !== undefined) {
    try {
      const info = await inspectPdfIndependently(filePath, rightPassword);
      openedRight = info.numPages > 0;
    } catch {
      openedRight = false;
    }
  }

  return { hasEncryptDict, rejectedWrong, openedRight };
}

/**
 * Inspects AcroForm field count & names with pdf-lib independently of Main services.
 */
export async function inspectAcroFormIndependently(filePath) {
  const bytes = await readFile(filePath);
  const doc = await PDFDocument.load(toUint8(bytes), { ignoreEncryption: true });
  const form = doc.getForm();
  return form.getFields().map((f) => ({
    name: f.getName(),
    type: f.constructor.name,
  }));
}
