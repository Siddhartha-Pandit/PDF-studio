import type { IDocumentCatalogItem } from './document';
import type { IAppError, Result } from './result';
import type { IVersionEntry } from './workspace';

export interface IDocumentRecord extends IDocumentCatalogItem {
  readonly sha256: string;
  readonly lastOpenedAt: string;
  readonly currentPage: number;
}

export interface IDocumentRepository {
  listRecent(limit?: number): Promise<Result<readonly IDocumentRecord[], IAppError>>;
  getById(id: string): Promise<Result<IDocumentRecord | null, IAppError>>;
  upsertDocument(record: IDocumentRecord): Promise<Result<void, IAppError>>;
  removeDocument(id: string): Promise<Result<void, IAppError>>;
  listVersions(documentId: string): Promise<Result<readonly IVersionEntry[], IAppError>>;
  saveVersionSnapshot(
    documentId: string,
    entry: Omit<IVersionEntry, 'id'>,
  ): Promise<Result<IVersionEntry, IAppError>>;
}
