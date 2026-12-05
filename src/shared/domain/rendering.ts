import type { IAppError, Result } from './result';

export interface IBoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface IPageMetrics {
  readonly pageNumber: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly rotation: 0 | 90 | 180 | 270;
}

export interface IRenderTileRequest {
  readonly documentId: string;
  readonly pageNumber: number;
  readonly scale: number;
  readonly tileRect?: IBoundingBox;
  readonly priority?: 'visible' | 'prefetch' | 'thumbnail';
}

export interface IRenderedBitmap {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
  readonly format: 'rgba' | 'png' | 'webp';
}

export interface IPageRenderer {
  getPageCount(documentId: string): Promise<Result<number, IAppError>>;
  getPageMetrics(documentId: string, pageNumber: number): Promise<Result<IPageMetrics, IAppError>>;
  renderPage(request: IRenderTileRequest): Promise<Result<IRenderedBitmap, IAppError>>;
  cancelRender(documentId: string, pageNumber?: number): void;
}

export interface ITextSpan {
  readonly text: string;
  readonly bbox: IBoundingBox;
  readonly fontName?: string;
  readonly fontSizePt?: number;
}

export interface ITextExtractor {
  extractPageText(documentId: string, pageNumber: number): Promise<Result<string, IAppError>>;
  extractTextSpans(
    documentId: string,
    pageNumber: number,
  ): Promise<Result<readonly ITextSpan[], IAppError>>;
}
