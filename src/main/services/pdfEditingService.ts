import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import type {
  AddLinkInput,
  ApplyBackgroundInput,
  ApplyHeaderFooterInput,
  ApplyWatermarkInput,
  EditTextInput,
  ExtractPagesInput,
  InsertImageInput,
  OrganizePagesInput,
  SetCropBoxInput,
  SplitDocumentInput,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';

function toUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

function matchStandardFont(fontName?: string): StandardFonts {
  const lower = (fontName ?? '').toLowerCase();
  const isBold = lower.includes('bold') || lower.includes('700') || lower.includes('heavy');
  const isItalic = lower.includes('italic') || lower.includes('oblique');

  if (lower.includes('courier') || lower.includes('mono')) {
    if (isBold && isItalic) return StandardFonts.CourierBoldOblique;
    if (isBold) return StandardFonts.CourierBold;
    if (isItalic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }

  if (lower.includes('times') || lower.includes('serif') || lower.includes('georgia')) {
    if (isBold && isItalic) return StandardFonts.TimesRomanBoldItalic;
    if (isBold) return StandardFonts.TimesRomanBold;
    if (isItalic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }

  if (isBold && isItalic) return StandardFonts.HelveticaBoldOblique;
  if (isBold) return StandardFonts.HelveticaBold;
  if (isItalic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

function wrapTextToWidth(
  text: string,
  font: PDFFont,
  fontSizePt: number,
  maxWidthPt: number,
): string[] {
  const safeMaxWidth = Math.max(40, maxWidthPt);
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let currentLine = words[0] ?? '';
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${currentLine} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSizePt) <= safeMaxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i] ?? '';
      }
    }
    lines.push(currentLine);
  }
  return lines;
}

function parsePageRange(rangeText: string | undefined, pageCount: number): number[] {
  if (!rangeText || !rangeText.trim()) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const indices = new Set<number>();
  for (const part of rangeText.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const dashParts = trimmed.split('-').map((n) => Number.parseInt(n.trim(), 10));
    if (dashParts.length === 2 && !Number.isNaN(dashParts[0]) && !Number.isNaN(dashParts[1])) {
      const start = Math.max(1, Math.min(dashParts[0] ?? 1, dashParts[1] ?? 1));
      const end = Math.min(pageCount, Math.max(dashParts[0] ?? 1, dashParts[1] ?? 1));
      for (let p = start; p <= end; p += 1) indices.add(p);
    } else {
      const single = Number.parseInt(trimmed, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= pageCount) {
        indices.add(single);
      }
    }
  }
  return indices.size > 0
    ? Array.from(indices).sort((a, b) => a - b)
    : Array.from({ length: pageCount }, (_, i) => i + 1);
}

function parseHexRgb(hex: string): { readonly r: number; readonly g: number; readonly b: number } {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return {
    r: Number.isNaN(r) ? 1 : r,
    g: Number.isNaN(g) ? 1 : g,
    b: Number.isNaN(b) ? 1 : b,
  };
}

/**
 * Real PDF content editor & page organizer backed by pdf-lib (MIT) with atomic saves.
 */
export class PdfEditingService {
  public async editText(input: EditTextInput): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const page = this.getPage(doc, input.pageNumber);
      if (!page) {
        return err({ code: 'INVALID_PAGE', message: `Page ${input.pageNumber} does not exist.` });
      }

      const font = await doc.embedFont(matchStandardFont(input.fontFamily));
      const fontSize = input.fontSizePt ?? Math.max(9, Math.min(24, input.bbox.height * 0.8));
      const lines = wrapTextToWidth(input.nextText, font, fontSize, input.bbox.width);
      const lineHeight = fontSize * 1.25;
      const neededHeight = Math.max(input.bbox.height, lines.length * lineHeight + 4);

      if (input.coverOriginal) {
        page.drawRectangle({
          x: Math.max(0, input.bbox.x - 2),
          y: Math.max(0, input.bbox.y + input.bbox.height - neededHeight - 2),
          width: input.bbox.width + 6,
          height: neededHeight + 4,
          color: rgb(1, 1, 1),
        });
      }

      let cursorY = input.bbox.y + input.bbox.height - fontSize;
      for (const line of lines) {
        if (line.length > 0) {
          page.drawText(line, {
            x: input.bbox.x,
            y: cursorY,
            size: fontSize,
            font,
            color: rgb(0.1, 0.1, 0.1),
          });
        }
        cursorY -= lineHeight;
      }

      return ok(undefined);
    });
  }

  public async insertImage(input: InsertImageInput): Promise<Result<string, IAppError>> {
    try {
      const imageBytes = toUint8Array(await readFile(resolve(input.imagePath)));
      const ext = extname(input.imagePath).toLowerCase();

      return await this.mutatePdf(input.filePath, async (doc) => {
        const page = this.getPage(doc, input.pageNumber);
        if (!page) {
          return err({ code: 'INVALID_PAGE', message: `Page ${input.pageNumber} does not exist.` });
        }

        const embedded =
          ext === '.jpg' || ext === '.jpeg'
            ? await doc.embedJpg(imageBytes)
            : await doc.embedPng(imageBytes);

        page.drawImage(embedded, {
          x: input.bbox.x,
          y: input.bbox.y,
          width: input.bbox.width,
          height: input.bbox.height,
          opacity: input.opacity,
        });

        return ok(undefined);
      });
    } catch (cause) {
      return err({
        code: 'IMAGE_LOAD_FAILED',
        message: 'Failed to read or embed image file.',
        cause,
      });
    }
  }

  public async addLink(input: AddLinkInput): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const page = this.getPage(doc, input.pageNumber);
      if (!page) {
        return err({ code: 'INVALID_PAGE', message: `Page ${input.pageNumber} does not exist.` });
      }

      const rect = [
        input.bbox.x,
        input.bbox.y,
        input.bbox.x + input.bbox.width,
        input.bbox.y + input.bbox.height,
      ];

      const linkDict = doc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: rect,
        Border: [0, 0, 1],
        C: [0.86, 0.36, 0.01],
      });

      if (input.targetUrl) {
        linkDict.set(
          PDFName.of('A'),
          doc.context.obj({
            Type: 'Action',
            S: 'URI',
            URI: PDFString.of(input.targetUrl),
          }),
        );
      } else if (input.targetPage) {
        const target = this.getPage(doc, input.targetPage);
        if (target) {
          linkDict.set(
            PDFName.of('Dest'),
            doc.context.obj([target.ref, PDFName.of('Fit')]),
          );
        }
      }

      const existing = page.node.Annots();
      const annotsArray = existing ?? (doc.context.obj([]) as PDFArray);
      annotsArray.push(doc.context.register(linkDict));
      page.node.set(PDFName.of('Annots'), annotsArray);

      return ok(undefined);
    });
  }

  public async setCropBox(input: SetCropBoxInput): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const pages = doc.getPages();
      const targets = input.applyToAllPages
        ? pages
        : [this.getPage(doc, input.pageNumber)].filter((p): p is PDFPage => Boolean(p));

      if (targets.length === 0) {
        return err({ code: 'INVALID_PAGE', message: `Page ${input.pageNumber} does not exist.` });
      }

      for (const page of targets) {
        page.setCropBox(
          input.cropBox.x,
          input.cropBox.y,
          input.cropBox.width,
          input.cropBox.height,
        );
      }
      return ok(undefined);
    });
  }

  public async applyWatermark(input: ApplyWatermarkInput): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const pages = doc.getPages();
      const pageNumbers = parsePageRange(input.pageRange, pages.length);

      for (const pageNum of pageNumbers) {
        const page = pages[pageNum - 1];
        if (!page) continue;
        const { width, height } = page.getSize();
        const fontSize = Math.max(24, Math.min(54, width / 11));
        const textWidth = font.widthOfTextAtSize(input.text, fontSize);
        page.drawText(input.text, {
          x: Math.max(24, (width - textWidth * Math.cos((input.rotationDeg * Math.PI) / 180)) / 2),
          y: height / 2,
          size: fontSize,
          font,
          color: rgb(0.45, 0.45, 0.45),
          opacity: input.opacity,
          rotate: degrees(input.rotationDeg),
        });
      }
      return ok(undefined);
    });
  }

  public async applyHeaderFooter(
    input: ApplyHeaderFooterInput,
  ): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;
      const isoDate = new Date().toISOString().slice(0, 10);

      const expand = (tpl: string | undefined, pageNum: number): string =>
        (tpl ?? '')
          .replace(/\{page\}/g, String(pageNum))
          .replace(/\{total\}/g, String(total))
          .replace(/\{date\}/g, isoDate)
          .trim();

      const fontSize = 10;
      const marginX = 36;

      for (let i = 0; i < total; i += 1) {
        const page = pages[i];
        if (!page) continue;
        const pageNum = i + 1;
        const { width, height } = page.getSize();
        const headerY = height - 28;
        const footerY = 20;

        const drawAligned = (text: string, align: 'left' | 'center' | 'right', y: number): void => {
          if (!text) return;
          const tw = font.widthOfTextAtSize(text, fontSize);
          const x =
            align === 'left'
              ? marginX
              : align === 'center'
                ? (width - tw) / 2
                : Math.max(marginX, width - marginX - tw);
          page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.25, 0.25, 0.25) });
        };

        drawAligned(expand(input.headerLeft, pageNum), 'left', headerY);
        drawAligned(expand(input.headerCenter, pageNum), 'center', headerY);
        drawAligned(expand(input.headerRight, pageNum), 'right', headerY);
        drawAligned(expand(input.footerLeft, pageNum), 'left', footerY);
        drawAligned(expand(input.footerCenter, pageNum), 'center', footerY);
        drawAligned(expand(input.footerRight, pageNum), 'right', footerY);
      }

      return ok(undefined);
    });
  }

  public async applyBackground(input: ApplyBackgroundInput): Promise<Result<string, IAppError>> {
    return await this.mutatePdf(input.filePath, async (doc) => {
      const { r, g, b } = parseHexRgb(input.colorHex);
      const pages = doc.getPages();
      const pageNumbers = parsePageRange(input.pageRange, pages.length);

      for (const pageNum of pageNumbers) {
        const page = pages[pageNum - 1];
        if (!page) continue;
        const { width, height } = page.getSize();

        // Blend color toward white by opacity so prepended background works reliably without ExtGState dependencies.
        const blendedR = 1 - (1 - r) * input.opacity;
        const blendedG = 1 - (1 - g) * input.opacity;
        const blendedB = 1 - (1 - b) * input.opacity;

        const bgOperator = `q ${blendedR.toFixed(3)} ${blendedG.toFixed(3)} ${blendedB.toFixed(3)} rg 0 0 ${width.toFixed(2)} ${height.toFixed(2)} re f Q\n`;
        const bgStream = doc.context.flateStream(bgOperator);
        const bgRef = doc.context.register(bgStream);

        const existingContents = page.node.get(PDFName.of('Contents'));
        if (existingContents instanceof PDFArray) {
          existingContents.insert(0, bgRef);
        } else if (existingContents) {
          page.node.set(PDFName.of('Contents'), doc.context.obj([bgRef, existingContents]));
        } else {
          page.node.set(PDFName.of('Contents'), bgRef);
        }
      }

      return ok(undefined);
    });
  }

  public async organizePages(input: OrganizePagesInput): Promise<Result<string, IAppError>> {
    if (input.operation === 'extract') {
      if (!input.outputPath) {
        return err({ code: 'MISSING_OUTPUT_PATH', message: 'Output path is required to extract pages.' });
      }
      return await this.extractPages({
        documentId: input.documentId,
        filePath: input.filePath,
        pageNumbers: input.pageNumbers,
        outputPath: input.outputPath,
      });
    }

    return await this.mutatePdf(input.filePath, async (doc) => {
      const total = doc.getPageCount();

      if (input.operation === 'rotate') {
        const delta = input.rotationDegrees ?? 90;
        for (const pageNum of input.pageNumbers) {
          const page = this.getPage(doc, pageNum);
          if (!page) continue;
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + delta) % 360));
        }
        return ok(undefined);
      }

      if (input.operation === 'delete') {
        if (input.pageNumbers.length >= total) {
          return err({ code: 'CANNOT_DELETE_ALL', message: 'Cannot delete every page in the document.' });
        }
        const sortedDesc = [...new Set(input.pageNumbers)]
          .filter((n) => n >= 1 && n <= total)
          .sort((a, b) => b - a);
        for (const pageNum of sortedDesc) {
          doc.removePage(pageNum - 1);
        }
        return ok(undefined);
      }

      // reorder: pageNumbers contains the desired 1-based page order
      const validIndices = input.pageNumbers
        .map((n) => n - 1)
        .filter((idx) => idx >= 0 && idx < total);
      if (validIndices.length === 0) {
        return err({ code: 'INVALID_PAGE_ORDER', message: 'No valid pages in reorder list.' });
      }

      const rebuilt = await PDFDocument.create();
      const copied = await rebuilt.copyPages(doc, validIndices);
      for (const page of copied) {
        rebuilt.addPage(page);
      }

      const bytes = await rebuilt.save();
      await this.atomicWrite(resolve(input.filePath), bytes);
      return err({ code: '__ALREADY_SAVED__', message: '' });
    });
  }

  public async mergeDocuments(
    sourcePaths: readonly string[],
    outputPath: string,
  ): Promise<Result<string, IAppError>> {
    try {
      const merged = await PDFDocument.create();
      for (const path of sourcePaths) {
        const bytes = toUint8Array(await readFile(resolve(path)));
        const src = await PDFDocument.load(bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        for (const page of copied) {
          merged.addPage(page);
        }
      }
      const target = resolve(outputPath);
      await this.atomicWrite(target, await merged.save());
      return ok(target);
    } catch (cause) {
      return err({
        code: 'MERGE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to merge PDFs.',
        cause,
      });
    }
  }

  public async splitDocument(
    input: SplitDocumentInput,
  ): Promise<Result<readonly string[], IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const outputDir = resolve(input.outputDir);
      await mkdir(outputDir, { recursive: true });

      const src = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));
      const total = src.getPageCount();
      const stem = basename(sourcePath, extname(sourcePath));
      const chunk = Math.max(1, input.pagesPerChunk);
      const written: string[] = [];

      let partIndex = 1;
      for (let start = 0; start < total; start += chunk) {
        const end = Math.min(total, start + chunk);
        const indices = Array.from({ length: end - start }, (_, i) => start + i);
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, indices);
        for (const page of copied) outDoc.addPage(page);

        const outPath = join(outputDir, `${stem}_part_${partIndex}.pdf`);
        await this.atomicWrite(outPath, await outDoc.save());
        written.push(outPath);
        partIndex += 1;
      }

      return ok(written);
    } catch (cause) {
      return err({
        code: 'SPLIT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to split PDF.',
        cause,
      });
    }
  }

  public async extractPages(input: ExtractPagesInput): Promise<Result<string, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const src = await PDFDocument.load(toUint8Array(await readFile(sourcePath)));
      const total = src.getPageCount();
      const indices = input.pageNumbers
        .map((n) => n - 1)
        .filter((idx) => idx >= 0 && idx < total);

      if (indices.length === 0) {
        return err({ code: 'INVALID_PAGES', message: 'No valid page numbers selected.' });
      }

      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, indices);
      for (const page of copied) outDoc.addPage(page);

      await this.atomicWrite(targetPath, await outDoc.save());
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'EXTRACT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to extract pages.',
        cause,
      });
    }
  }

  private getPage(doc: PDFDocument, pageNumber: number): PDFPage | undefined {
    const pages = doc.getPages();
    return pages[pageNumber - 1];
  }

  private async mutatePdf(
    filePath: string,
    mutator: (doc: PDFDocument) => Promise<Result<void, IAppError>>,
  ): Promise<Result<string, IAppError>> {
    try {
      const resolved = resolve(filePath);
      const doc = await PDFDocument.load(toUint8Array(await readFile(resolved)));
      const result = await mutator(doc);
      if (!result.ok) {
        if (result.error.code === '__ALREADY_SAVED__') {
          return ok(resolved);
        }
        return result;
      }
      await this.atomicWrite(resolved, await doc.save());
      return ok(resolved);
    } catch (cause) {
      return err({
        code: 'PDF_EDIT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to edit PDF.',
        cause,
      });
    }
  }

  private async atomicWrite(targetPath: string, bytes: Uint8Array): Promise<void> {
    await mkdir(dirname(targetPath), { recursive: true });
    const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, bytes);
    await rename(tempPath, targetPath);
  }
}
