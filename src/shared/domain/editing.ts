import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface ITextEditOperation {
  readonly pageNumber: number;
  readonly blockId: string;
  readonly nextText: string;
  readonly fontFamily?: string;
  readonly fontSizePt?: number;
  readonly bbox: IBoundingBox;
}

export interface IImageInsertOperation {
  readonly pageNumber: number;
  readonly imageBytes: Uint8Array;
  readonly mimeType: 'image/png' | 'image/jpeg';
  readonly bbox: IBoundingBox;
}

export interface IWatermarkOptions {
  readonly text: string;
  readonly opacity: number;
  readonly rotationDeg: number;
  readonly pageRange?: string;
}

export interface IHeaderFooterOptions {
  readonly headerLeft?: string;
  readonly headerCenter?: string;
  readonly headerRight?: string;
  readonly footerLeft?: string;
  readonly footerCenter?: string;
  readonly footerRight?: string;
}

export interface IContentEditor {
  editText(documentId: string, op: ITextEditOperation): Promise<Result<void, IAppError>>;
  insertImage(documentId: string, op: IImageInsertOperation): Promise<Result<void, IAppError>>;
  setCropBox(
    documentId: string,
    pageNumber: number,
    cropBox: IBoundingBox,
  ): Promise<Result<void, IAppError>>;
  applyWatermark(documentId: string, options: IWatermarkOptions): Promise<Result<void, IAppError>>;
  applyHeaderFooter(
    documentId: string,
    options: IHeaderFooterOptions,
  ): Promise<Result<void, IAppError>>;
}

export interface IPageOrganizer {
  mergeDocuments(
    sourcePaths: readonly string[],
    outputPath: string,
  ): Promise<Result<string, IAppError>>;
  reorderPages(documentId: string, newOrder: readonly number[]): Promise<Result<void, IAppError>>;
  rotatePages(
    documentId: string,
    pageNumbers: readonly number[],
    deltaDegrees: 90 | 180 | 270,
  ): Promise<Result<void, IAppError>>;
  deletePages(documentId: string, pageNumbers: readonly number[]): Promise<Result<void, IAppError>>;
  extractPages(
    documentId: string,
    pageNumbers: readonly number[],
    outputPath: string,
  ): Promise<Result<string, IAppError>>;
}
