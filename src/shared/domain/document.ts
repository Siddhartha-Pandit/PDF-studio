import type { Result, IAppError } from './result';

export type ViewMode = 'single' | 'continuous' | 'two-page' | 'book';

export type ZoomMode = 'custom' | 'fit-width' | 'fit-page';

export type DocumentLoadErrorKind = 'corrupt' | 'password';

export interface IPdfPageModel {
  readonly pageNumber: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly rotation: 0 | 90 | 180 | 270;
}

export interface IOutlineItem {
  readonly id: string;
  readonly title: string;
  readonly pageNumber: number;
  readonly children?: readonly IOutlineItem[];
}

export interface IAttachmentItem {
  readonly id: string;
  readonly name: string;
  readonly sizeLabel: string;
  readonly mimeType: string;
}

export interface ILayerItem {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
}

export interface ISearchHit {
  readonly id: string;
  readonly pageNumber: number;
  readonly snippet: string;
}

export interface IDocumentTab {
  readonly id: string;
  readonly title: string;
  readonly filePath: string;
  readonly pageCount: number;
  readonly currentPage: number;
  readonly zoomPercent: number;
  readonly zoomMode: ZoomMode;
  readonly viewMode: ViewMode;
  readonly dirty: boolean;
  readonly passwordProtected?: boolean;
  readonly pages: readonly IPdfPageModel[];
  readonly outline: readonly IOutlineItem[];
  readonly attachments: readonly IAttachmentItem[];
  readonly layers: readonly ILayerItem[];
}

export interface IDocumentCatalogItem {
  readonly id: string;
  readonly title: string;
  readonly filePath: string;
  readonly pageCount: number;
  readonly updatedAt: string;
  readonly tags: readonly string[];
  readonly sizeLabel: string;
}

export interface IDocumentService {
  getLibrary(): Promise<Result<readonly IDocumentCatalogItem[], IAppError>>;
  openDocument(id: string): Promise<Result<IDocumentTab, IAppError>>;
  searchDocument(doc: IDocumentTab, query: string): readonly ISearchHit[];
}
