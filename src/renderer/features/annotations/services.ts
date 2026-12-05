import {
  ok,
  type AnnotationExportFormat,
  type IAnnotationItem,
  type IAnnotationService,
  type IAppError,
  type Result,
} from '@shared/domain';

const INITIAL_ANNOTATIONS: readonly IAnnotationItem[] = [
  {
    id: 'ann-1',
    documentId: 'doc-architecture',
    pageNumber: 1,
    type: 'highlight',
    color: 'yellow',
    quote: 'PDF Studio separates Read mode and Edit mode at the domain core',
    comment: 'Verify ModeController unit test coverage for this invariant.',
    author: 'Alex Rivera',
    createdAt: '10:15 AM',
    tag: 'Architecture',
  },
  {
    id: 'ann-2',
    documentId: 'doc-architecture',
    pageNumber: 3,
    type: 'underline',
    color: 'blue',
    quote: 'True redaction removes underlying glyph streams',
    comment: 'Ensure Phase 6 uses mupdf redaction rather than overlay boxes.',
    author: 'Samira Patel',
    createdAt: '11:02 AM',
    tag: 'Security',
  },
  {
    id: 'ann-3',
    documentId: 'doc-architecture',
    pageNumber: 5,
    type: 'note',
    color: 'green',
    quote: 'Preflight profiles validate PDF/A archival compliance',
    comment: 'Check PDF/A-2b ICC profile embedding.',
    author: 'Alex Rivera',
    createdAt: '11:40 AM',
    tag: 'Preflight',
  },
];

export class MockAnnotationService implements IAnnotationService {
  public getInitialAnnotations(): readonly IAnnotationItem[] {
    return INITIAL_ANNOTATIONS;
  }

  public async listAnnotations(
    documentId: string,
  ): Promise<Result<readonly IAnnotationItem[], IAppError>> {
    return ok(INITIAL_ANNOTATIONS.filter((item) => item.documentId === documentId));
  }

  public async exportAnnotations(
    annotations: readonly IAnnotationItem[],
    format: AnnotationExportFormat,
  ): Promise<Result<string, IAppError>> {
    if (format === 'json') {
      return ok(JSON.stringify(annotations, null, 2));
    }
    if (format === 'csv') {
      const header = 'page,type,color,tag,quote,comment';
      const rows = annotations.map((item) =>
        [
          item.pageNumber,
          item.type,
          item.color,
          item.tag ?? '',
          `"${item.quote.replace(/"/g, '""')}"`,
          `"${item.comment.replace(/"/g, '""')}"`,
        ].join(','),
      );
      return ok([header, ...rows].join('\n'));
    }
    const markdown = annotations
      .map(
        (item) =>
          `- **Page ${item.pageNumber} (${item.type} / ${item.color})**: "${item.quote}"${
            item.comment ? `\n  - Note: ${item.comment}` : ''
          }`,
      )
      .join('\n');
    return ok(`# Exported Annotations\n\n${markdown}`);
  }
}

export const mockAnnotationService = new MockAnnotationService();
