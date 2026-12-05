import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface IOcrOptions {
  readonly languages: readonly string[];
  readonly dpi: number;
  readonly embedTextLayer: boolean;
}

export interface IOcrWord {
  readonly text: string;
  readonly confidence: number;
  readonly bbox: IBoundingBox;
}

export interface IOcrPageResult {
  readonly pageNumber: number;
  readonly fullText: string;
  readonly words: readonly IOcrWord[];
}

export interface IOcrEngine {
  readonly id: string;
  readonly label: string;
  readonly supportedLanguages: readonly string[];
  recognizePage(
    imageBytes: Uint8Array,
    pageNumber: number,
    options: IOcrOptions,
  ): Promise<Result<IOcrPageResult, IAppError>>;
}
