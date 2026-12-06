import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface IDiffRegion {
  readonly id: string;
  readonly pageNumber: number;
  readonly kind: 'added' | 'removed' | 'modified';
  readonly summary: string;
  readonly leftSnippet?: string;
  readonly rightSnippet?: string;
  readonly bbox?: IBoundingBox;
}

export interface IComparePageText {
  readonly pageNumber: number;
  readonly leftText: string;
  readonly rightText: string;
}

export interface ICompareReport {
  readonly leftDocumentId: string;
  readonly rightDocumentId: string;
  readonly leftPageCount?: number;
  readonly rightPageCount?: number;
  readonly pageTexts?: readonly IComparePageText[];
  readonly diffs: readonly IDiffRegion[];
}

export interface IComparer {
  compareDocuments(
    leftPath: string,
    rightPath: string,
    mode: 'text' | 'pixel' | 'both',
  ): Promise<Result<ICompareReport, IAppError>>;
}
