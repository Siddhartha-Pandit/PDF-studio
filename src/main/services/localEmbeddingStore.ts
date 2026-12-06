import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  err,
  ok,
  type IAppError,
  type IEmbeddingSearchHit,
  type IEmbeddingStore,
  type IStoredEmbedding,
  type Result,
} from '@shared/domain';

const EMBEDDING_DIM = 128;

function fnv1aHash(token: string): number {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic 128-dim L2-normalized token+bigram embedding for offline/local RAG fallback.
 */
export function computeDeterministicEmbedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (!tok) continue;
    const idx = fnv1aHash(tok) % EMBEDDING_DIM;
    vec[idx] = (vec[idx] ?? 0) + 1;

    const next = tokens[i + 1];
    if (next) {
      const biIdx = fnv1aHash(`${tok}_${next}`) % EMBEDDING_DIM;
      vec[biIdx] = (vec[biIdx] ?? 0) + 0.6;
    }
  }

  let normSq = 0;
  for (const v of vec) {
    normSq += v * v;
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    vec[0] = 1;
    return vec;
  }
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    magA += va * va;
    magB += vb * vb;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Atomic JSON vector store implementing IEmbeddingStore (swappable for SQLite in Phase 10).
 */
export class LocalEmbeddingStore implements IEmbeddingStore {
  private readonly filePath: string;
  private loaded = false;
  private store = new Map<string, IStoredEmbedding[]>();

  public constructor(userDataDir: string) {
    this.filePath = join(userDataDir, 'ai-embeddings.json');
  }

  public async upsertChunks(
    documentId: string,
    items: readonly IStoredEmbedding[],
  ): Promise<Result<void, IAppError>> {
    try {
      await this.ensureLoaded();
      this.store.set(documentId, [...items]);
      await this.persist();
      return ok(undefined);
    } catch (cause) {
      return err({
        code: 'EMBEDDING_UPSERT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to store document embeddings.',
        cause,
      });
    }
  }

  public async query(
    documentId: string,
    queryVector: readonly number[],
    topK: number,
  ): Promise<Result<readonly IEmbeddingSearchHit[], IAppError>> {
    return await this.queryMany([documentId], queryVector, topK);
  }

  public async queryMany(
    documentIds: readonly string[],
    queryVector: readonly number[],
    topK: number,
  ): Promise<Result<readonly IEmbeddingSearchHit[], IAppError>> {
    try {
      await this.ensureLoaded();
      const hits: IEmbeddingSearchHit[] = [];

      for (const docId of documentIds) {
        const entries = this.store.get(docId) ?? [];
        for (const entry of entries) {
          hits.push({
            chunk: entry.chunk,
            score: cosineSimilarity(queryVector, entry.vector),
          });
        }
      }

      hits.sort((a, b) => b.score - a.score);
      return ok(hits.slice(0, Math.max(1, topK)));
    } catch (cause) {
      return err({
        code: 'EMBEDDING_QUERY_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to query embeddings.',
        cause,
      });
    }
  }

  public async getChunksForDocuments(
    documentIds: readonly string[],
  ): Promise<readonly IStoredEmbedding[]> {
    await this.ensureLoaded();
    const all: IStoredEmbedding[] = [];
    for (const id of documentIds) {
      const items = this.store.get(id);
      if (items) all.push(...items);
    }
    return all;
  }

  public async hasDocument(documentId: string): Promise<boolean> {
    await this.ensureLoaded();
    const entries = this.store.get(documentId);
    return Boolean(entries && entries.length > 0);
  }

  public async deleteForDocument(documentId: string): Promise<Result<void, IAppError>> {
    try {
      await this.ensureLoaded();
      this.store.delete(documentId);
      await this.persist();
      return ok(undefined);
    } catch (cause) {
      return err({
        code: 'EMBEDDING_DELETE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to delete document embeddings.',
        cause,
      });
    }
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        for (const [docId, list] of Object.entries(parsed as Record<string, unknown>)) {
          if (Array.isArray(list)) {
            this.store.set(docId, list as IStoredEmbedding[]);
          }
        }
      }
    } catch {
      // First run; start with empty store.
    }
  }

  private async persist(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const obj: Record<string, IStoredEmbedding[]> = {};
    for (const [docId, items] of this.store.entries()) {
      obj[docId] = items;
    }
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, JSON.stringify(obj), 'utf-8');
    await rename(tempPath, this.filePath);
  }
}
