import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  err,
  ok,
  type IAppError,
  type IDocumentRecord,
  type IDocumentRepository,
  type IFlashcardItem,
  type IPluginManifest,
  type IVersionEntry,
  type Result,
} from '@shared/domain';

export const SQLITE_SCHEMA_VERSION = 1;

interface ILegacyLibraryJson {
  readonly documents?: readonly IDocumentRecord[];
  readonly versions?: Readonly<Record<string, readonly IVersionEntry[]>>;
}

interface IDocumentRow {
  readonly id: string;
  readonly title: string;
  readonly file_path: string;
  readonly page_count: number;
  readonly size_label: string;
  readonly updated_at: string;
  readonly tags_json: string;
  readonly sha256: string;
  readonly last_opened_at: string;
  readonly current_page: number;
}

interface IVersionRow {
  readonly id: string;
  readonly label: string;
  readonly author: string;
  readonly created_at: string;
  readonly summary: string;
  readonly snapshot_path: string;
  readonly sha256: string;
}

interface IFlashcardRow {
  readonly id: string;
  readonly front: string;
  readonly back: string;
  readonly page_number: number;
  readonly color: string;
  readonly mastered: number;
}

interface IPluginRow {
  readonly manifest_json: string;
  readonly enabled: number;
}

/**
 * SQLite-backed IDocumentRepository (WAL mode + schema_migrations) with automatic
 * migration from Phase 1-9 FileDocumentRepository (library.json).
 */
export class SqliteDocumentRepository implements IDocumentRepository {
  private readonly db: DatabaseSync;
  private readonly userDataDir: string;
  private migratedJson = false;

  public constructor(userDataDir: string, dbFileName = 'pdf-studio.db') {
    this.userDataDir = userDataDir;
    mkdirSync(userDataDir, { recursive: true });
    const dbPath = join(userDataDir, dbFileName);
    this.db = new DatabaseSync(dbPath);
    this.initializeSchema();
  }

  public close(): void {
    this.db.close();
  }

  public async listRecent(limit = 20): Promise<Result<readonly IDocumentRecord[], IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      const stmt = this.db.prepare(
        `SELECT id, title, file_path, page_count, size_label, updated_at, tags_json, sha256, last_opened_at, current_page
         FROM documents
         ORDER BY last_opened_at DESC
         LIMIT ?`,
      );
      const rows = stmt.all(limit) as unknown as IDocumentRow[];
      return ok(rows.map((row) => this.mapDocumentRow(row)));
    } catch (cause) {
      return err({
        code: 'SQLITE_LIST_RECENT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to list recent documents.',
        cause,
      });
    }
  }

  public async getById(id: string): Promise<Result<IDocumentRecord | null, IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      const stmt = this.db.prepare(
        `SELECT id, title, file_path, page_count, size_label, updated_at, tags_json, sha256, last_opened_at, current_page
         FROM documents WHERE id = ?`,
      );
      const row = stmt.get(id) as unknown as IDocumentRow | undefined;
      return ok(row ? this.mapDocumentRow(row) : null);
    } catch (cause) {
      return err({
        code: 'SQLITE_GET_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to fetch document record.',
        cause,
      });
    }
  }

  public async upsertDocument(record: IDocumentRecord): Promise<Result<void, IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      this.upsertDocumentSync(record);
      return ok(undefined);
    } catch (cause) {
      return err({
        code: 'SQLITE_UPSERT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to save document record.',
        cause,
      });
    }
  }

  public async removeDocument(id: string): Promise<Result<void, IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      this.db.prepare('DELETE FROM documents WHERE id = ?').run(id);
      return ok(undefined);
    } catch (cause) {
      return err({
        code: 'SQLITE_DELETE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to remove document record.',
        cause,
      });
    }
  }

  public async listVersions(
    documentId: string,
  ): Promise<Result<readonly IVersionEntry[], IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      const stmt = this.db.prepare(
        `SELECT id, label, author, created_at, summary, snapshot_path, sha256
         FROM versions
         WHERE document_id = ?
         ORDER BY rowid DESC`,
      );
      const rows = stmt.all(documentId) as unknown as IVersionRow[];
      return ok(
        rows.map((row, idx) => ({
          id: row.id,
          label: row.label,
          author: row.author,
          timestamp: row.created_at,
          summary: row.summary,
          current: idx === 0,
          ...(row.snapshot_path ? { snapshotPath: row.snapshot_path } : {}),
          ...(row.sha256 ? { sha256: row.sha256 } : {}),
        })),
      );
    } catch (cause) {
      return err({
        code: 'SQLITE_LIST_VERSIONS_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to list document versions.',
        cause,
      });
    }
  }

  public async saveVersionSnapshot(
    documentId: string,
    entry: Omit<IVersionEntry, 'id'>,
  ): Promise<Result<IVersionEntry, IAppError>> {
    try {
      await this.migrateFromLegacyJsonOnce();
      const created: IVersionEntry = {
        ...entry,
        id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        current: true,
      };
      this.insertVersionSync(documentId, created);
      return ok(created);
    } catch (cause) {
      return err({
        code: 'SQLITE_SAVE_VERSION_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to save version snapshot.',
        cause,
      });
    }
  }

  public listFlashcards(documentId: string): readonly IFlashcardItem[] {
    const rows = this.db
      .prepare(
        `SELECT id, front, back, page_number, color, mastered
         FROM flashcards WHERE document_id = ? ORDER BY page_number ASC, rowid DESC`,
      )
      .all(documentId) as unknown as IFlashcardRow[];
    return rows.map((r) => ({
      id: r.id,
      front: r.front,
      back: r.back,
      pageNumber: r.page_number,
      color: r.color,
      mastered: r.mastered === 1,
    }));
  }

  public upsertFlashcards(documentId: string, cards: readonly IFlashcardItem[]): void {
    const stmt = this.db.prepare(
      `INSERT INTO flashcards (id, document_id, front, back, page_number, color, mastered)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         front = excluded.front,
         back = excluded.back,
         page_number = excluded.page_number,
         color = excluded.color,
         mastered = excluded.mastered`,
    );
    for (const c of cards) {
      stmt.run(c.id, documentId, c.front, c.back, c.pageNumber, c.color, c.mastered ? 1 : 0);
    }
  }

  public listPluginManifests(): readonly IPluginManifest[] {
    const rows = this.db
      .prepare('SELECT manifest_json, enabled FROM plugins ORDER BY name ASC')
      .all() as unknown as IPluginRow[];
    const out: IPluginManifest[] = [];
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.manifest_json) as IPluginManifest;
        out.push({ ...parsed, enabled: row.enabled === 1 });
      } catch {
        // Ignore corrupt manifest row
      }
    }
    return out;
  }

  public upsertPluginManifest(manifest: IPluginManifest): void {
    this.db
      .prepare(
        `INSERT INTO plugins (id, name, version, manifest_json, enabled)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           version = excluded.version,
           manifest_json = excluded.manifest_json,
           enabled = excluded.enabled`,
      )
      .run(
        manifest.id,
        manifest.name,
        manifest.version,
        JSON.stringify(manifest),
        manifest.enabled ? 1 : 0,
      );
  }

  private initializeSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        file_path TEXT NOT NULL UNIQUE,
        page_count INTEGER NOT NULL DEFAULT 0,
        size_label TEXT NOT NULL DEFAULT '0 KB',
        updated_at TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        sha256 TEXT NOT NULL DEFAULT '',
        last_opened_at TEXT NOT NULL,
        current_page INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS versions (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        label TEXT NOT NULL,
        author TEXT NOT NULL,
        summary TEXT NOT NULL,
        snapshot_path TEXT NOT NULL DEFAULT '',
        sha256 TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS flashcards (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        front TEXT NOT NULL,
        back TEXT NOT NULL,
        page_number INTEGER NOT NULL DEFAULT 1,
        color TEXT NOT NULL DEFAULT 'yellow',
        mastered INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS plugins (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        version TEXT NOT NULL,
        manifest_json TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_versions_doc ON versions(document_id);
      CREATE INDEX IF NOT EXISTS idx_flashcards_doc ON flashcards(document_id);
    `);

    const row = this.db
      .prepare('SELECT version FROM schema_migrations WHERE version = ?')
      .get(SQLITE_SCHEMA_VERSION) as { version?: number } | undefined;
    if (!row) {
      this.db
        .prepare('INSERT INTO schema_migrations (version) VALUES (?)')
        .run(SQLITE_SCHEMA_VERSION);
    }
  }

  private async migrateFromLegacyJsonOnce(): Promise<void> {
    if (this.migratedJson) return;
    this.migratedJson = true;

    try {
      const legacyPath = join(this.userDataDir, 'library.json');
      const raw = await readFile(legacyPath, 'utf-8');
      const parsed = JSON.parse(raw) as ILegacyLibraryJson;

      for (const doc of parsed.documents ?? []) {
        this.upsertDocumentSync(doc);
      }

      if (parsed.versions) {
        for (const [docId, entries] of Object.entries(parsed.versions)) {
          for (const entry of entries) {
            this.insertVersionSync(docId, entry);
          }
        }
      }
    } catch {
      // No legacy library.json to migrate.
    }
  }

  private upsertDocumentSync(record: IDocumentRecord): void {
    this.db.prepare('DELETE FROM documents WHERE file_path = ? AND id <> ?').run(record.filePath, record.id);
    this.db
      .prepare(
        `INSERT INTO documents (id, title, file_path, page_count, size_label, updated_at, tags_json, sha256, last_opened_at, current_page)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           file_path = excluded.file_path,
           page_count = excluded.page_count,
           size_label = excluded.size_label,
           updated_at = excluded.updated_at,
           tags_json = excluded.tags_json,
           sha256 = excluded.sha256,
           last_opened_at = excluded.last_opened_at,
           current_page = excluded.current_page`,
      )
      .run(
        record.id,
        record.title,
        record.filePath,
        record.pageCount,
        record.sizeLabel,
        record.updatedAt,
        JSON.stringify(record.tags),
        record.sha256,
        record.lastOpenedAt,
        record.currentPage,
      );
  }

  private insertVersionSync(documentId: string, entry: IVersionEntry): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO versions (id, document_id, label, author, summary, snapshot_path, sha256, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.id,
        documentId,
        entry.label,
        entry.author,
        entry.summary,
        entry.snapshotPath ?? '',
        entry.sha256 ?? '',
        entry.timestamp,
      );
  }

  private mapDocumentRow(row: IDocumentRow): IDocumentRecord {
    let tags: string[] = [];
    try {
      const parsed: unknown = JSON.parse(row.tags_json);
      if (Array.isArray(parsed)) {
        tags = parsed.filter((t): t is string => typeof t === 'string');
      }
    } catch {
      tags = [];
    }

    return {
      id: row.id,
      title: row.title,
      filePath: row.file_path,
      pageCount: row.page_count,
      sizeLabel: row.size_label,
      updatedAt: row.updated_at,
      tags,
      sha256: row.sha256,
      lastOpenedAt: row.last_opened_at,
      currentPage: row.current_page,
    };
  }
}
