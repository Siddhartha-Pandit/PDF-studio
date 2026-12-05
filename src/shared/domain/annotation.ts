import type { Result, IAppError } from './result';

export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'note'
  | 'ink'
  | 'shape'
  | 'stamp'
  | 'callout'
  | 'voice'
  | 'bookmark';

export type AnnotationColorKey = 'yellow' | 'green' | 'blue' | 'pink' | 'orange';

export interface IAnnotationItem {
  readonly id: string;
  readonly documentId: string;
  readonly pageNumber: number;
  readonly type: AnnotationType;
  readonly color: AnnotationColorKey;
  readonly quote: string;
  readonly comment: string;
  readonly author: string;
  readonly createdAt: string;
  readonly tag?: string;
}

export interface ISignatureRecord {
  readonly id: string;
  readonly signerName: string;
  readonly reason: string;
  readonly signedAt: string;
  readonly valid: boolean;
}

export type AnnotationExportFormat = 'markdown' | 'json' | 'csv';

export interface IAnnotationService {
  listAnnotations(documentId: string): Promise<Result<readonly IAnnotationItem[], IAppError>>;
  exportAnnotations(
    annotations: readonly IAnnotationItem[],
    format: AnnotationExportFormat,
  ): Promise<Result<string, IAppError>>;
}
