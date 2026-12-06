import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFString,
} from 'pdf-lib';
import type { PreflightInput } from '@shared/contracts';
import {
  err,
  ok,
  type IAppError,
  type IPreflightIssue,
  type IPreflightReport,
  type IPreflightValidator,
  type PreflightStandard,
  type Result,
} from '@shared/domain';
import { atomicWriteBytes, decodePdfString, toUint8Array } from '../utils/pdfFileHelpers';

function buildMinimalXmpPacket(title: string, standard: PreflightStandard): string {
  const part = standard === 'pdfa-2b' ? '2' : standard === 'pdfx-4' ? '4' : '1';
  return [
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><dc:title>${title}</dc:title><pdfaid:part>${part}</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>`,
    '</rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
  ].join('');
}

/**
 * Validates and auto-fixes PDF/A-2b, PDF/X-4, PDF/E-1, and PDF/UA-1 compliance using pdf-lib.
 */
export class PdfPreflightService implements IPreflightValidator {
  public async validate(
    filePath: string,
    standard: PreflightStandard,
  ): Promise<Result<IPreflightReport, IAppError>> {
    try {
      const resolved = resolve(filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const issues = this.collectIssues(doc, standard);

      return ok({
        standard,
        compliant: issues.every((issue) => issue.severity !== 'error'),
        issues,
      });
    } catch (cause) {
      return err({
        code: 'PREFLIGHT_VALIDATE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to validate PDF compliance.',
        cause,
      });
    }
  }

  public async autoFix(
    filePath: string,
    standard: PreflightStandard,
  ): Promise<Result<IPreflightReport, IAppError>> {
    const fixed = await this.autoFixFile({
      documentId: 'preflight',
      filePath,
      standard,
    });
    if (!fixed.ok) return fixed;
    return ok(fixed.value.report);
  }

  public async autoFixFile(
    input: PreflightInput,
  ): Promise<Result<{ readonly report: IPreflightReport; readonly outputPath: string }, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath ?? input.filePath);
      const bytes = toUint8Array(await readFile(sourcePath));
      const doc = await PDFDocument.load(bytes);

      if (!doc.getTitle()) {
        doc.setTitle('PDF Studio Compliant Document');
      }

      // Remove disallowed JavaScript actions
      doc.catalog.delete(PDFName.of('AA'));
      const openAction = doc.catalog.lookupMaybe(PDFName.of('OpenAction'), PDFDict);
      const actionType = openAction?.lookup(PDFName.of('S'));
      if (actionType instanceof PDFName && actionType.decodeText() === 'JavaScript') {
        doc.catalog.delete(PDFName.of('OpenAction'));
      }
      const names = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
      names?.delete(PDFName.of('JavaScript'));

      // Add XMP Metadata packet if missing
      if (!doc.catalog.has(PDFName.of('Metadata'))) {
        const xmp = buildMinimalXmpPacket(doc.getTitle() || 'Document', input.standard);
        const xmpBytes = toUint8Array(Buffer.from(xmp, 'utf-8'));
        const metaStream = doc.context.stream(xmpBytes, {
          Type: 'Metadata',
          Subtype: 'XML',
          Length: xmpBytes.length,
        });
        doc.catalog.set(PDFName.of('Metadata'), doc.context.register(metaStream));
      }

      // Add OutputIntents if missing for PDF/A or PDF/X
      if (
        (input.standard === 'pdfa-2b' || input.standard === 'pdfx-4') &&
        !doc.catalog.has(PDFName.of('OutputIntents'))
      ) {
        const subType = input.standard === 'pdfx-4' ? 'GTS_PDFX' : 'GTS_PDFA1';
        const intent = doc.context.obj({
          Type: 'OutputIntent',
          S: subType,
          OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'),
          Info: PDFString.of('sRGB IEC61966-2.1'),
        });
        doc.catalog.set(PDFName.of('OutputIntents'), doc.context.obj([intent]));
      }

      // Ensure TrimBox and BleedBox on all pages for PDF/X-4
      if (input.standard === 'pdfx-4') {
        for (const page of doc.getPages()) {
          const media = page.getMediaBox();
          page.setTrimBox(media.x, media.y, media.width, media.height);
          page.setBleedBox(media.x, media.y, media.width, media.height);
        }
      }

      // Ensure MarkInfo + Lang for PDF/UA or PDF/A
      if (input.standard === 'pdfua-1' || input.standard === 'pdfa-2b') {
        if (!doc.catalog.has(PDFName.of('MarkInfo'))) {
          doc.catalog.set(PDFName.of('MarkInfo'), doc.context.obj({ Marked: true }));
        }
        if (!doc.catalog.has(PDFName.of('Lang'))) {
          doc.catalog.set(PDFName.of('Lang'), PDFString.of('en-US'));
        }
      }

      await atomicWriteBytes(targetPath, await doc.save());
      const issues = this.collectIssues(doc, input.standard);
      const report: IPreflightReport = {
        standard: input.standard,
        compliant: issues.every((issue) => issue.severity !== 'error'),
        issues,
      };

      return ok({ report, outputPath: targetPath });
    } catch (cause) {
      return err({
        code: 'PREFLIGHT_AUTOFIX_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to auto-fix PDF compliance.',
        cause,
      });
    }
  }

  private collectIssues(doc: PDFDocument, standard: PreflightStandard): IPreflightIssue[] {
    const issues: IPreflightIssue[] = [];

    if (!doc.getTitle()) {
      issues.push({
        code: 'MISSING_TITLE',
        severity: 'warning',
        message: 'Document title metadata is empty.',
        autoFixable: true,
      });
    }

    if (!doc.catalog.has(PDFName.of('Metadata'))) {
      issues.push({
        code: 'MISSING_XMP_METADATA',
        severity: standard === 'pdfa-2b' || standard === 'pdfx-4' ? 'error' : 'warning',
        message: 'XMP /Metadata stream is missing from the PDF catalog.',
        autoFixable: true,
      });
    }

    if (
      (standard === 'pdfa-2b' || standard === 'pdfx-4') &&
      !doc.catalog.has(PDFName.of('OutputIntents'))
    ) {
      issues.push({
        code: 'MISSING_OUTPUT_INTENT',
        severity: 'error',
        message: `${standard.toUpperCase()} requires an /OutputIntents ICC profile dictionary.`,
        autoFixable: true,
      });
    }

    const names = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    const openAction = doc.catalog.lookupMaybe(PDFName.of('OpenAction'), PDFDict);
    const openIsJs =
      openAction?.lookup(PDFName.of('S')) instanceof PDFName &&
      (openAction.lookup(PDFName.of('S')) as PDFName).decodeText() === 'JavaScript';
    if (names?.has(PDFName.of('JavaScript')) || openIsJs) {
      issues.push({
        code: 'DISALLOWED_JAVASCRIPT',
        severity: 'error',
        message: 'Active JavaScript actions are prohibited in archival/print standards.',
        autoFixable: true,
      });
    }

    if (standard === 'pdfx-4') {
      const pages = doc.getPages();
      pages.forEach((page, idx) => {
        if (!page.node.has(PDFName.of('TrimBox')) && !page.node.has(PDFName.of('ArtBox'))) {
          issues.push({
            code: 'MISSING_TRIM_BOX',
            severity: 'error',
            pageNumber: idx + 1,
            message: `Page ${idx + 1} is missing a TrimBox required for PDF/X-4.`,
            autoFixable: true,
          });
        }
      });
    }

    if (standard === 'pdfua-1') {
      const markInfo = doc.catalog.lookupMaybe(PDFName.of('MarkInfo'), PDFDict);
      const marked = markInfo?.lookup(PDFName.of('Marked'));
      if (!marked) {
        issues.push({
          code: 'NOT_MARKED_TAGGED',
          severity: 'error',
          message: 'PDF/UA-1 requires /MarkInfo << /Marked true >>.',
          autoFixable: true,
        });
      }
      if (!decodePdfString(doc.catalog.lookup(PDFName.of('Lang')))) {
        issues.push({
          code: 'MISSING_LANGUAGE',
          severity: 'error',
          message: 'PDF/UA-1 requires primary /Lang tag in the catalog.',
          autoFixable: true,
        });
      }
    }

    // Font embedding check
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFDict)) continue;
      const type = obj.get(PDFName.of('Type'));
      if (type instanceof PDFName && type.decodeText() === 'Font') {
        const subtype = obj.get(PDFName.of('Subtype'));
        const subtypeName = subtype instanceof PDFName ? subtype.decodeText() : '';
        if (subtypeName === 'Type1' && !obj.has(PDFName.of('FontDescriptor'))) {
          issues.push({
            code: 'UNEMBEDDED_STANDARD_FONT',
            severity: standard === 'pdfa-2b' || standard === 'pdfx-4' ? 'warning' : 'info',
            message: `Standard Type1 font (${String(obj.get(PDFName.of('BaseFont')) ?? 'Unknown')}) is not embedded.`,
            autoFixable: false,
          });
          break;
        }
      }
    }

    // Keep unused PDFArray referenced for future page-level intent checks
    void PDFArray;
    return issues;
  }
}
