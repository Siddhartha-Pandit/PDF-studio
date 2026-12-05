import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  ok,
  type IAppError,
  type IDocumentRecord,
  type IDocumentRepository,
  type IVersionEntry,
  type Result,
} from '@shared/domain';

interface ILibraryStoreData {
  readonly documents: IDocumentRecord[];
  readonly versions: Record<string, IVersionEntry[]>;
}

const EMPTY_STORE: ILibraryStoreData = {
  documents: [],
  versions: {},
};

/**
 * Atomic file-backed IDocumentRepository for recents, library metadata, and versions.
 */
export class FileDocumentRepository implements IDocumentRepository {
  private readonly filePath: string;
  private cache: ILibraryStoreData | null = null;

  public constructor(userDataDir: string) {
    this.filePath = join(userDataDir, 'library.json');
  }

  public async listRecent(limit = 20): Promise<Result<readonly IDocumentRecord[], IAppError>> {
    const data = await this.load();
    const sorted = [...data.documents].sort((a, b) =>
      b.lastOpenedAt.localeCompare(a.lastOpenedAt),
    );
    return ok(sorted.slice(0, limit));
  }

  public async getById(id: string): Promise<Result<IDocumentRecord | null, IAppError>> {
    const data = await this.load();
    return ok(data.documents.find((doc) => doc.id === id) ?? null);
  }

  public async upsertDocument(record: IDocumentRecord): Promise<Result<void, IAppError>> {
    const data = await this.load();
    const filtered = data.documents.filter(
      (doc) => doc.id !== record.id && doc.filePath !== record.filePath,
    );
    const next: ILibraryStoreData = {
      ...data,
      documents: [record, ...filtered],
    };
    await this.save(next);
    return ok(undefined);
  }

  public async removeDocument(id: string): Promise<Result<void, IAppError>> {
    const data = await this.load();
    const next: ILibraryStoreData = {
      ...data,
      documents: data.documents.filter((doc) => doc.id !== id),
    };
    await this.save(next);
    return ok(undefined);
  }

  public async listVersions(
    documentId: string,
  ): Promise<Result<readonly IVersionEntry[], IAppError>> {
    const data = await this.load();
    return ok(data.versions[documentId] ?? []);
  }

  public async saveVersionSnapshot(
    documentId: string,
    entry: Omit<IVersionEntry, 'id'>,
  ): Promise<Result<IVersionEntry, IAppError>> {
    const data = await this.load();
    const created: IVersionEntry = {
      ...entry,
      id: `ver-${Date.now()}`,
    };
    const existing = data.versions[documentId] ?? [];
    const next: ILibraryStoreData = {
      ...data,
      versions: {
        ...data.versions,
        [documentId]: [created, ...existing],
      },
    };
    await this.save(next);
    return ok(created);
  }

  private async load(): Promise<ILibraryStoreData> {
    if (this.cache) {
      return this.cache;
    }
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        Array.isArray((parsed as ILibraryStoreData).documents)
      ) {
        this.cache = {
          documents: (parsed as ILibraryStoreData).documents,
          versions: (parsed as ILibraryStoreData).versions ?? {},
        };
        return this.cache;
      }
    } catch {
      // First launch; initialize empty store.
    }
    this.cache = { documents: [...EMPTY_STORE.documents], versions: {} };
    return this.cache;
  }

  private async save(data: ILibraryStoreData): Promise<void> {
    const dir = dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    await rename(tempPath, this.filePath);
    this.cache = data;
  }
}
