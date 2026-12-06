import { readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
} from 'pdf-lib';
import {
  err,
  ok,
  type AnnotationColorKey,
  type AnnotationReviewStatus,
  type AnnotationType,
  type IAnnotationGeometry,
  type IAnnotationReader,
  type IAnnotationWriter,
  type IAppError,
  type IBoundingBox,
  type ICommentReply,
  type Result,
} from '@shared/domain';

const COLOR_RGB_MAP: Record<AnnotationColorKey, readonly [number, number, number]> = {
  yellow: [0.99, 0.88, 0.28],
  green: [0.53, 0.94, 0.67],
  blue: [0.58, 0.77, 0.99],
  pink: [0.98, 0.66, 0.83],
  orange: [0.99, 0.73, 0.45],
};

function nearestColorKey(rgb: readonly [number, number, number] | null): AnnotationColorKey {
  if (!rgb) return 'yellow';
  let best: AnnotationColorKey = 'yellow';
  let bestDist = Number.POSITIVE_INFINITY;

  for (const [key, candidate] of Object.entries(COLOR_RGB_MAP) as Array<
    [AnnotationColorKey, readonly [number, number, number]]
  >) {
    const dist =
      (rgb[0] - candidate[0]) ** 2 +
      (rgb[1] - candidate[1]) ** 2 +
      (rgb[2] - candidate[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = key;
    }
  }
  return best;
}

function subtypeToAnnotationType(subtypeName: string, subj?: string): AnnotationType {
  switch (subtypeName) {
    case 'Highlight':
      return 'highlight';
    case 'Underline':
      return 'underline';
    case 'StrikeOut':
      return 'strikethrough';
    case 'Ink':
      return 'ink';
    case 'Square':
    case 'Circle':
      return 'shape';
    case 'Stamp':
      return 'stamp';
    case 'FreeText':
      return 'callout';
    case 'Text':
      if (subj === 'VoiceNote') return 'voice';
      if (subj === 'Bookmark') return 'bookmark';
      return 'note';
    default:
      return 'note';
  }
}

function decodePdfString(val: unknown): string {
  if (val instanceof PDFString || val instanceof PDFHexString) {
    return val.decodeText();
  }
  return '';
}

function readNumberArray(arr: unknown): number[] {
  if (!(arr instanceof PDFArray)) return [];
  const out: number[] = [];
  for (let i = 0; i < arr.size(); i += 1) {
    const item = arr.get(i);
    if (item instanceof PDFNumber) {
      out.push(item.asNumber());
    }
  }
  return out;
}

/**
 * Real PDF annotation reader/writer backed by pdf-lib with atomic temp->rename saves.
 */
export class PdfAnnotationService implements IAnnotationReader, IAnnotationWriter {
  private readonly store = new Map<string, IAnnotationGeometry[]>();

  public async loadFromPdfFile(
    documentId: string,
    filePath: string,
  ): Promise<Result<readonly IAnnotationGeometry[], IAppError>> {
    try {
      const normalized = resolve(filePath);
      const raw = await readFile(normalized);
      const bytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const loaded: IAnnotationGeometry[] = [];

      const pages = doc.getPages();
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
        const page = pages[pageIndex];
        if (!page) continue;
        const annots = page.node.Annots();
        if (!annots) continue;

        for (let i = 0; i < annots.size(); i += 1) {
          const dict = annots.lookupMaybe(i, PDFDict);
          if (!dict) continue;
          const subtypeObj = dict.get(PDFName.of('Subtype'));
          if (!(subtypeObj instanceof PDFName)) continue;

          const subtypeName = subtypeObj.decodeText();
          if (subtypeName === 'Link' || subtypeName === 'Widget') {
            continue;
          }

          const rectNums = readNumberArray(dict.lookup(PDFName.of('Rect')));
          const rect: IBoundingBox =
            rectNums.length >= 4
              ? {
                  x: Math.min(rectNums[0] ?? 0, rectNums[2] ?? 0),
                  y: Math.min(rectNums[1] ?? 0, rectNums[3] ?? 0),
                  width: Math.abs((rectNums[2] ?? 0) - (rectNums[0] ?? 0)),
                  height: Math.abs((rectNums[3] ?? 0) - (rectNums[1] ?? 0)),
                }
              : { x: 72, y: 700, width: 120, height: 18 };

          const colorNums = readNumberArray(dict.lookup(PDFName.of('C')));
          const color: AnnotationColorKey =
            colorNums.length >= 3
              ? nearestColorKey([colorNums[0] ?? 1, colorNums[1] ?? 1, colorNums[2] ?? 0])
              : 'yellow';

          const subj = decodePdfString(dict.lookup(PDFName.of('Subj')));
          const contents = decodePdfString(dict.lookup(PDFName.of('Contents')));
          const author = decodePdfString(dict.lookup(PDFName.of('T'))) || 'Reader';
          const quote =
            decodePdfString(dict.lookup(PDFName.of('PDFStudioQuote'))) || contents || subtypeName;
          const tag = decodePdfString(dict.lookup(PDFName.of('PDFStudioTag'))) || undefined;
          const rawStatus = decodePdfString(dict.lookup(PDFName.of('PDFStudioStatus')));
          const status: AnnotationReviewStatus | undefined =
            rawStatus === 'open' || rawStatus === 'resolved' ? rawStatus : undefined;
          const rawReplies = decodePdfString(dict.lookup(PDFName.of('PDFStudioReplies')));
          let replies: readonly ICommentReply[] | undefined;
          if (rawReplies) {
            try {
              const parsed: unknown = JSON.parse(rawReplies);
              if (Array.isArray(parsed)) {
                replies = parsed.filter(
                  (r): r is ICommentReply =>
                    typeof r === 'object' &&
                    r !== null &&
                    typeof (r as { id?: unknown }).id === 'string' &&
                    typeof (r as { author?: unknown }).author === 'string' &&
                    typeof (r as { text?: unknown }).text === 'string' &&
                    typeof (r as { createdAt?: unknown }).createdAt === 'string',
                );
              }
            } catch {
              // Ignore malformed custom reply JSON
            }
          }
          const id =
            decodePdfString(dict.lookup(PDFName.of('NM'))) ||
            `pdf-ann-${pageIndex + 1}-${i}`;

          let inkPaths: Array<Array<{ x: number; y: number }>> | undefined;
          if (subtypeName === 'Ink') {
            const inkList = dict.lookupMaybe(PDFName.of('InkList'), PDFArray);
            if (inkList) {
              inkPaths = [];
              for (let p = 0; p < inkList.size(); p += 1) {
                const coords = readNumberArray(inkList.get(p));
                const pts: Array<{ x: number; y: number }> = [];
                for (let c = 0; c + 1 < coords.length; c += 2) {
                  pts.push({ x: coords[c] ?? 0, y: coords[c + 1] ?? 0 });
                }
                if (pts.length > 0) inkPaths.push(pts);
              }
            }
          }

          loaded.push({
            id,
            documentId,
            pageNumber: pageIndex + 1,
            type: subtypeToAnnotationType(subtypeName, subj),
            color,
            quote,
            comment: contents,
            author,
            createdAt: 'Saved in PDF',
            tag,
            ...(status ? { status } : {}),
            ...(replies && replies.length > 0 ? { replies } : {}),
            rects: [rect],
            inkPaths,
          });
        }
      }

      this.store.set(documentId, loaded);
      return ok(loaded);
    } catch (cause) {
      return err({
        code: 'ANNOTATIONS_READ_FAILED',
        message: 'Failed to read annotations from PDF.',
        cause,
      });
    }
  }

  public async readAnnotations(
    documentId: string,
    pageNumber?: number,
  ): Promise<Result<readonly IAnnotationGeometry[], IAppError>> {
    const items = this.store.get(documentId) ?? [];
    return ok(
      typeof pageNumber === 'number'
        ? items.filter((item) => item.pageNumber === pageNumber)
        : items,
    );
  }

  public async createAnnotation(
    documentId: string,
    annotation: Omit<IAnnotationGeometry, 'id' | 'createdAt'>,
  ): Promise<Result<IAnnotationGeometry, IAppError>> {
    const created: IAnnotationGeometry = {
      ...annotation,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toLocaleTimeString(),
    };
    const existing = this.store.get(documentId) ?? [];
    this.store.set(documentId, [created, ...existing]);
    return ok(created);
  }

  public async updateAnnotation(
    documentId: string,
    annotationId: string,
    patch: Partial<Pick<IAnnotationGeometry, 'comment' | 'color' | 'tag' | 'rects' | 'status' | 'replies'>>,
  ): Promise<Result<IAnnotationGeometry, IAppError>> {
    const existing = this.store.get(documentId) ?? [];
    const idx = existing.findIndex((item) => item.id === annotationId);
    if (idx === -1) {
      return err({ code: 'ANNOTATION_NOT_FOUND', message: 'Annotation not found.' });
    }
    const current = existing[idx];
    if (!current) {
      return err({ code: 'ANNOTATION_NOT_FOUND', message: 'Annotation not found.' });
    }
    const updated: IAnnotationGeometry = { ...current, ...patch };
    const next = [...existing];
    next[idx] = updated;
    this.store.set(documentId, next);
    return ok(updated);
  }

  public async deleteAnnotation(
    documentId: string,
    annotationId: string,
  ): Promise<Result<void, IAppError>> {
    const existing = this.store.get(documentId) ?? [];
    this.store.set(
      documentId,
      existing.filter((item) => item.id !== annotationId),
    );
    return ok(undefined);
  }

  public async saveAnnotationsToFile(
    documentId: string,
    sourcePath: string,
    annotations: readonly IAnnotationGeometry[],
    outputPath?: string,
  ): Promise<Result<string, IAppError>> {
    try {
      const resolvedSource = resolve(sourcePath);
      const resolvedTarget = resolve(outputPath ?? sourcePath);
      const raw = await readFile(resolvedSource);
      const bytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
      const pdfDoc = await PDFDocument.load(bytes);
      const pages = pdfDoc.getPages();

      this.store.set(documentId, [...annotations]);

      const byPage = new Map<number, IAnnotationGeometry[]>();
      for (const ann of annotations) {
        const list = byPage.get(ann.pageNumber) ?? [];
        list.push(ann);
        byPage.set(ann.pageNumber, list);
      }

      for (let pageIdx = 0; pageIdx < pages.length; pageIdx += 1) {
        const page = pages[pageIdx];
        if (!page) continue;

        // Preserve existing Link and Widget (form) annotations on the page.
        const keptRefs: ReturnType<PDFArray['get']>[] = [];
        const existingAnnots = page.node.Annots();
        if (existingAnnots) {
          for (let i = 0; i < existingAnnots.size(); i += 1) {
            const rawRef = existingAnnots.get(i);
            const dict = existingAnnots.lookupMaybe(i, PDFDict);
            if (!dict || !rawRef) continue;
            const subtype = dict.get(PDFName.of('Subtype'));
            if (
              subtype instanceof PDFName &&
              (subtype.decodeText() === 'Link' || subtype.decodeText() === 'Widget')
            ) {
              keptRefs.push(rawRef);
            }
          }
        }

        const pageAnnots = byPage.get(pageIdx + 1) ?? [];
        const nextArray = pdfDoc.context.obj(keptRefs) as PDFArray;

        for (const ann of pageAnnots) {
          const dict = this.buildAnnotationDict(pdfDoc, ann);
          const ref = pdfDoc.context.register(dict);
          nextArray.push(ref);
        }

        page.node.set(PDFName.of('Annots'), nextArray);
      }

      const savedBytes = await pdfDoc.save();
      const tempPath = `${resolvedTarget}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tempPath, savedBytes);
      await rename(tempPath, resolvedTarget);

      return ok(resolvedTarget);
    } catch (cause) {
      return err({
        code: 'PDF_SAVE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to save PDF annotations.',
        cause,
      });
    }
  }

  private buildAnnotationDict(pdfDoc: PDFDocument, ann: IAnnotationGeometry): PDFDict {
    const rects =
      ann.rects.length > 0
        ? ann.rects
        : [this.computeInkBoundingBox(ann.inkPaths) ?? { x: 72, y: 700, width: 120, height: 20 }];

    const union = rects.reduce(
      (acc, r) => ({
        minX: Math.min(acc.minX, r.x),
        minY: Math.min(acc.minY, r.y),
        maxX: Math.max(acc.maxX, r.x + r.width),
        maxY: Math.max(acc.maxY, r.y + r.height),
      }),
      {
        minX: Number.POSITIVE_INFINITY,
        minY: Number.POSITIVE_INFINITY,
        maxX: Number.NEGATIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
      },
    );

    const rgb = COLOR_RGB_MAP[ann.color] ?? COLOR_RGB_MAP.yellow;
    const dict = pdfDoc.context.obj({
      Type: 'Annot',
      Subtype: this.mapSubtypeName(ann.type),
      Rect: [union.minX, union.minY, union.maxX, union.maxY],
      C: [rgb[0], rgb[1], rgb[2]],
      Contents: PDFString.of(ann.comment || ann.quote),
      T: PDFString.of(ann.author || 'PDF Studio'),
      NM: PDFString.of(ann.id),
      PDFStudioQuote: PDFString.of(ann.quote),
      F: 4, // Print flag
    });

    if (ann.tag) {
      dict.set(PDFName.of('PDFStudioTag'), PDFString.of(ann.tag));
    }
    if (ann.status) {
      dict.set(PDFName.of('PDFStudioStatus'), PDFString.of(ann.status));
      dict.set(PDFName.of('StateModel'), PDFString.of('Review'));
      dict.set(PDFName.of('State'), PDFString.of(ann.status === 'resolved' ? 'Accepted' : 'None'));
    }
    if (ann.replies && ann.replies.length > 0) {
      dict.set(PDFName.of('PDFStudioReplies'), PDFString.of(JSON.stringify(ann.replies)));
    }

    if (ann.type === 'highlight' || ann.type === 'underline' || ann.type === 'strikethrough') {
      const quadNums: number[] = [];
      for (const r of rects) {
        const x1 = r.x;
        const y1 = r.y;
        const x2 = r.x + r.width;
        const y2 = r.y + r.height;
        quadNums.push(x1, y2, x2, y2, x1, y1, x2, y1);
      }
      dict.set(PDFName.of('QuadPoints'), pdfDoc.context.obj(quadNums));
      dict.set(PDFName.of('CA'), PDFNumber.of(ann.type === 'highlight' ? 0.38 : 1));
    } else if (ann.type === 'note' || ann.type === 'voice' || ann.type === 'bookmark') {
      dict.set(PDFName.of('Name'), PDFName.of('Comment'));
      if (ann.type === 'voice') dict.set(PDFName.of('Subj'), PDFString.of('VoiceNote'));
      if (ann.type === 'bookmark') dict.set(PDFName.of('Subj'), PDFString.of('Bookmark'));
    } else if (ann.type === 'ink' && ann.inkPaths && ann.inkPaths.length > 0) {
      const inkArray = pdfDoc.context.obj(
        ann.inkPaths.map((path) => path.flatMap((pt) => [pt.x, pt.y])),
      );
      dict.set(PDFName.of('InkList'), inkArray);
      dict.set(PDFName.of('BS'), pdfDoc.context.obj({ W: 2 }));
    } else if (ann.type === 'shape') {
      dict.set(PDFName.of('BS'), pdfDoc.context.obj({ W: 2 }));
    } else if (ann.type === 'stamp') {
      dict.set(PDFName.of('Name'), PDFName.of(ann.quote.replace(/\s+/g, '') || 'Approved'));
    } else if (ann.type === 'callout') {
      dict.set(PDFName.of('IT'), PDFName.of('FreeTextCallout'));
      dict.set(PDFName.of('DA'), PDFString.of('/Helv 11 Tf 0.1 0.1 0.1 rg'));
    }

    return dict;
  }

  private mapSubtypeName(type: AnnotationType): string {
    switch (type) {
      case 'highlight':
        return 'Highlight';
      case 'underline':
        return 'Underline';
      case 'strikethrough':
        return 'StrikeOut';
      case 'ink':
        return 'Ink';
      case 'shape':
        return 'Square';
      case 'stamp':
        return 'Stamp';
      case 'callout':
        return 'FreeText';
      case 'note':
      case 'voice':
      case 'bookmark':
      default:
        return 'Text';
    }
  }

  private computeInkBoundingBox(
    inkPaths?: readonly (readonly { readonly x: number; readonly y: number }[])[],
  ): IBoundingBox | null {
    if (!inkPaths || inkPaths.length === 0) return null;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const path of inkPaths) {
      for (const pt of path) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
    if (!Number.isFinite(minX)) return null;
    return {
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
    };
  }
}
