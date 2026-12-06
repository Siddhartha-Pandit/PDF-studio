import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFString,
  rgb,
} from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  AccessibilityAuditInput,
  AccessibilityFixInput,
  PrintExportPressInput,
  PrintInspectInput,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import { atomicWriteBytes, decodePdfString, toUint8Array } from '../utils/pdfFileHelpers';

export interface IAccessibilityAuditReport {
  readonly tagged: boolean;
  readonly language: string | null;
  readonly hasTitle: boolean;
  readonly imageCount: number;
  readonly missingAltCount: number;
  readonly readingOrder: readonly string[];
  readonly issues: readonly {
    readonly id: string;
    readonly label: string;
    readonly description: string;
    readonly status: 'done' | 'error';
  }[];
}

export interface IPrintInspectionReport {
  readonly pageCount: number;
  readonly trimWidthIn: number;
  readonly trimHeightIn: number;
  readonly bleedIn: number;
  readonly hasTrimBox: boolean;
  readonly hasBleedBox: boolean;
  readonly colorSpaces: readonly string[];
  readonly hasOverprint: boolean;
}

/**
 * Accessibility (PDF/UA tagging, language, reading order, alt text) & Print Production service.
 */
export class PdfProToolsService {
  public async auditAccessibility(
    input: AccessibilityAuditInput,
  ): Promise<Result<IAccessibilityAuditReport, IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

      const markInfo = doc.catalog.lookupMaybe(PDFName.of('MarkInfo'), PDFDict);
      const hasStructRoot = doc.catalog.has(PDFName.of('StructTreeRoot'));
      const tagged = Boolean(markInfo || hasStructRoot);
      const lang = decodePdfString(doc.catalog.lookup(PDFName.of('Lang'))) || null;
      const hasTitle = Boolean(doc.getTitle()?.trim());

      let imageCount = 0;
      let altCount = 0;
      for (const [, obj] of doc.context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFDict)) continue;
        const subtype = obj.get(PDFName.of('Subtype'));
        if (subtype instanceof PDFName && subtype.decodeText() === 'Image') {
          imageCount += 1;
        }
        if (obj.has(PDFName.of('Alt'))) {
          altCount += 1;
        }
      }
      const missingAltCount = Math.max(0, imageCount - altCount);

      const readingOrder = await this.extractReadingOrder(bytes);

      const issues: IAccessibilityAuditReport['issues'][number][] = [
        {
          id: 'acc-tagged',
          label: 'Tagged PDF Structure',
          description: tagged
            ? 'Document has /MarkInfo or /StructTreeRoot tags'
            : 'Missing /MarkInfo / /StructTreeRoot structure tags',
          status: tagged ? 'done' : 'error',
        },
        {
          id: 'acc-lang',
          label: `Primary Document Language (${lang ?? 'Unset'})`,
          description: lang ? `Language set to ${lang}` : 'Missing catalog /Lang specification',
          status: lang ? 'done' : 'error',
        },
        {
          id: 'acc-title',
          label: 'Document Title Metadata',
          description: hasTitle ? `Title: ${doc.getTitle()}` : 'Missing PDF document title',
          status: hasTitle ? 'done' : 'error',
        },
        {
          id: 'acc-alt',
          label: 'Figure Alternate Text',
          description:
            missingAltCount > 0
              ? `${missingAltCount} embedded image(s) missing /Alt description`
              : imageCount > 0
                ? 'All figures have alternate descriptions'
                : 'No figures without alt text',
          status: missingAltCount > 0 ? 'error' : 'done',
        },
        {
          id: 'acc-order',
          label: 'Logical Reading Order',
          description: `${readingOrder.length} text block(s) ordered top-to-bottom`,
          status: readingOrder.length > 0 ? 'done' : 'error',
        },
      ];

      return ok({
        tagged,
        language: lang,
        hasTitle,
        imageCount,
        missingAltCount,
        readingOrder,
        issues,
      });
    } catch (cause) {
      return err({
        code: 'ACCESSIBILITY_AUDIT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to audit PDF accessibility.',
        cause,
      });
    }
  }

  public async fixAccessibility(input: AccessibilityFixInput): Promise<Result<string, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath ?? input.filePath);
      const bytes = toUint8Array(await readFile(sourcePath));
      const doc = await PDFDocument.load(bytes);

      doc.catalog.set(PDFName.of('Lang'), PDFString.of(input.language));
      doc.catalog.set(PDFName.of('MarkInfo'), doc.context.obj({ Marked: true }));
      doc.catalog.set(
        PDFName.of('ViewerPreferences'),
        doc.context.obj({ DisplayDocTitle: true }),
      );

      if (input.title?.trim()) {
        doc.setTitle(input.title.trim());
      } else if (!doc.getTitle()) {
        doc.setTitle('Accessible PDF Document');
      }

      // Build /StructTreeRoot with ordered /P elements and optional /Figure /Alt element
      const rootKids: ReturnType<PDFDocument['context']['register']>[] = [];
      const structRootDict = doc.context.obj({
        Type: 'StructTreeRoot',
      });
      const structRootRef = doc.context.register(structRootDict);

      const blocks = input.readingOrder ?? [];
      for (const block of blocks) {
        const elem = doc.context.obj({
          Type: 'StructElem',
          S: 'P',
          P: structRootRef,
          ActualText: PDFString.of(block.slice(0, 200)),
        });
        rootKids.push(doc.context.register(elem));
      }

      if (input.figureAltText?.trim()) {
        const figElem = doc.context.obj({
          Type: 'StructElem',
          S: 'Figure',
          P: structRootRef,
          Alt: PDFString.of(input.figureAltText.trim()),
        });
        rootKids.push(doc.context.register(figElem));
      }

      if (rootKids.length === 0) {
        const docElem = doc.context.obj({
          Type: 'StructElem',
          S: 'Document',
          P: structRootRef,
        });
        rootKids.push(doc.context.register(docElem));
      }

      structRootDict.set(PDFName.of('K'), doc.context.obj(rootKids));
      doc.catalog.set(PDFName.of('StructTreeRoot'), structRootRef);

      for (const page of doc.getPages()) {
        page.node.set(PDFName.of('Tabs'), PDFName.of('S'));
      }

      await atomicWriteBytes(targetPath, await doc.save());
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'ACCESSIBILITY_FIX_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to apply accessibility tags.',
        cause,
      });
    }
  }

  public async inspectPrint(
    input: PrintInspectInput,
  ): Promise<Result<IPrintInspectionReport, IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const first = pages[0];
      const media = first ? first.getMediaBox() : { x: 0, y: 0, width: 612, height: 792 };
      const trim = first?.getTrimBox() ?? media;
      const bleed = first?.getBleedBox() ?? media;

      const hasTrimBox = Boolean(first?.node.has(PDFName.of('TrimBox')));
      const hasBleedBox = Boolean(first?.node.has(PDFName.of('BleedBox')));
      const bleedPt = Math.max(0, (bleed.width - trim.width) / 2);

      const spaces = new Set<string>();
      let hasOverprint = false;
      for (const [, obj] of doc.context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFDict)) continue;
        const cs = obj.get(PDFName.of('ColorSpace'));
        if (cs instanceof PDFName) spaces.add(cs.decodeText());
        if (cs instanceof PDFArray && cs.size() > 0) {
          const head = cs.get(0);
          if (head instanceof PDFName) spaces.add(head.decodeText());
        }
        if (obj.has(PDFName.of('OP')) || obj.has(PDFName.of('op'))) {
          hasOverprint = true;
        }
      }
      if (spaces.size === 0) spaces.add('DeviceRGB');

      return ok({
        pageCount: pages.length,
        trimWidthIn: Number((trim.width / 72).toFixed(2)),
        trimHeightIn: Number((trim.height / 72).toFixed(2)),
        bleedIn: Number((bleedPt / 72).toFixed(3)),
        hasTrimBox,
        hasBleedBox,
        colorSpaces: Array.from(spaces),
        hasOverprint,
      });
    } catch (cause) {
      return err({
        code: 'PRINT_INSPECT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to inspect print production boxes.',
        cause,
      });
    }
  }

  public async exportPressPdf(
    input: PrintExportPressInput,
  ): Promise<Result<string, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath);
      const bytes = toUint8Array(await readFile(sourcePath));
      const doc = await PDFDocument.load(bytes);
      const bleed = input.bleedPt;

      for (const page of doc.getPages()) {
        const media = page.getMediaBox();
        const trimW = Math.max(72, media.width - bleed * 2);
        const trimH = Math.max(72, media.height - bleed * 2);
        const trimX = media.x + bleed;
        const trimY = media.y + bleed;

        page.setTrimBox(trimX, trimY, trimW, trimH);
        page.setBleedBox(media.x, media.y, media.width, media.height);

        if (input.addCropMarks && bleed >= 4) {
          const markLen = Math.min(18, bleed + 6);
          const corners = [
            { x1: trimX - markLen, y1: trimY, x2: trimX - 2, y2: trimY },
            { x1: trimX, y1: trimY - markLen, x2: trimX, y2: trimY - 2 },
            { x1: trimX + trimW + 2, y1: trimY, x2: trimX + trimW + markLen, y2: trimY },
            { x1: trimX + trimW, y1: trimY - markLen, x2: trimX + trimW, y2: trimY - 2 },
            { x1: trimX - markLen, y1: trimY + trimH, x2: trimX - 2, y2: trimY + trimH },
            { x1: trimX, y1: trimY + trimH + 2, x2: trimX, y2: trimY + trimH + markLen },
            { x1: trimX + trimW + 2, y1: trimY + trimH, x2: trimX + trimW + markLen, y2: trimY + trimH },
            { x1: trimX + trimW, y1: trimY + trimH + 2, x2: trimX + trimW, y2: trimY + trimH + markLen },
          ];
          for (const seg of corners) {
            page.drawLine({
              start: { x: seg.x1, y: seg.y1 },
              end: { x: seg.x2, y: seg.y2 },
              thickness: 0.5,
              color: rgb(0, 0, 0),
            });
          }
        }

        if (input.enableOverprint) {
          const gsDict = doc.context.obj({ Type: 'ExtGState', OP: true, op: true, OPM: 1 });
          const resources = page.node.Resources();
          if (resources) {
            const extGState =
              resources.lookupMaybe(PDFName.of('ExtGState'), PDFDict) ?? doc.context.obj({});
            extGState.set(PDFName.of('GS_PressOP'), doc.context.register(gsDict));
            resources.set(PDFName.of('ExtGState'), extGState);
          }
        }
      }

      await atomicWriteBytes(targetPath, await doc.save());
      return ok(targetPath);
    } catch (cause) {
      return err({
        code: 'PRINT_EXPORT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to export press-ready PDF.',
        cause,
      });
    }
  }

  private async extractReadingOrder(bytes: Uint8Array): Promise<string[]> {
    const loadingTask = getDocument({
      data: new Uint8Array(bytes),
      verbosity: 0,
      useSystemFonts: true,
    });
    try {
      const proxy = await loadingTask.promise;
      const items: Array<{ page: number; y: number; x: number; text: string }> = [];
      const limit = Math.min(proxy.numPages, 5);

      for (let p = 1; p <= limit; p += 1) {
        const page = await proxy.getPage(p);
        const content = await page.getTextContent();
        for (const item of content.items) {
          if (!('str' in item) || item.str.trim().length < 2) continue;
          const [, , , , x = 0, y = 0] = item.transform;
          items.push({ page: p, y, x, text: item.str.trim() });
        }
      }

      items.sort((a, b) => (a.page !== b.page ? a.page - b.page : b.y - a.y || a.x - b.x));
      const lines: string[] = [];
      for (const item of items.slice(0, 18)) {
        lines.push(`p.${item.page}: ${item.text}`);
      }
      return lines;
    } finally {
      await loadingTask.destroy();
    }
  }
}
