import type { IAnnotationItem } from './annotation';
import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface IAnnotationGeometry extends IAnnotationItem {
  readonly rects: readonly IBoundingBox[];
  readonly inkPaths?: readonly (readonly { readonly x: number; readonly y: number }[])[];
}

export interface IAnnotationReader {
  readAnnotations(
    documentId: string,
    pageNumber?: number,
  ): Promise<Result<readonly IAnnotationGeometry[], IAppError>>;
}

export interface IAnnotationWriter {
  createAnnotation(
    documentId: string,
    annotation: Omit<IAnnotationGeometry, 'id' | 'createdAt'>,
  ): Promise<Result<IAnnotationGeometry, IAppError>>;
  updateAnnotation(
    documentId: string,
    annotationId: string,
    patch: Partial<Pick<IAnnotationGeometry, 'comment' | 'color' | 'tag' | 'rects'>>,
  ): Promise<Result<IAnnotationGeometry, IAppError>>;
  deleteAnnotation(documentId: string, annotationId: string): Promise<Result<void, IAppError>>;
}
