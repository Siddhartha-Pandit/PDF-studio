import type { IAppError, IDocumentRecord, Result, ThemePreference } from '@shared/domain';
import type { AppInfoPayload } from './app.contract';
import type { OpenedDocumentDescriptor } from './document.contract';
import type { ThemeStatePayload } from './theme.contract';

export interface IPdfStudioApi {
  readonly theme: {
    get(): Promise<Result<ThemeStatePayload, IAppError>>;
    set(preference: ThemePreference): Promise<Result<ThemeStatePayload, IAppError>>;
    onChanged(listener: (state: ThemeStatePayload) => void): () => void;
  };
  readonly app: {
    getInfo(): Promise<Result<AppInfoPayload, IAppError>>;
  };
  readonly document: {
    openDialog(): Promise<Result<readonly OpenedDocumentDescriptor[], IAppError>>;
    openPath(filePath: string): Promise<Result<OpenedDocumentDescriptor, IAppError>>;
    readBytes(filePath: string): Promise<Result<Uint8Array, IAppError>>;
    readRange(
      filePath: string,
      offset: number,
      length: number,
    ): Promise<Result<Uint8Array, IAppError>>;
    listRecent(limit?: number): Promise<Result<readonly IDocumentRecord[], IAppError>>;
    updateRecentPage(
      id: string,
      currentPage: number,
      pageCount?: number,
    ): Promise<Result<void, IAppError>>;
    consumePendingOpen(): Promise<Result<readonly string[], IAppError>>;
    onOpenedFromOs(listener: (filePath: string) => void): () => void;
    getPathForFile(file: File): string | null;
  };
}
