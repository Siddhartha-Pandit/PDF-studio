import type { AiProviderKind, IAiCitation } from './ai';
import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface IAiChunk {
  readonly id: string;
  readonly documentId: string;
  readonly pageNumber: number;
  readonly text: string;
  readonly bbox: IBoundingBox;
}

export interface IAiCompletionRequest {
  readonly prompt: string;
  readonly contextChunks: readonly IAiChunk[];
  readonly model: string;
}

export interface IAiCompletionResponse {
  readonly answer: string;
  readonly citations: readonly (IAiCitation & { readonly bbox?: IBoundingBox })[];
}

export interface IAiProvider {
  readonly id: string;
  readonly kind: AiProviderKind;
  readonly label: string;
  complete(request: IAiCompletionRequest): Promise<Result<IAiCompletionResponse, IAppError>>;
  embed(texts: readonly string[]): Promise<Result<readonly (readonly number[])[], IAppError>>;
}

export interface IStoredEmbedding {
  readonly chunk: IAiChunk;
  readonly vector: readonly number[];
}

export interface IEmbeddingSearchHit {
  readonly chunk: IAiChunk;
  readonly score: number;
}

export interface IEmbeddingStore {
  upsertChunks(documentId: string, items: readonly IStoredEmbedding[]): Promise<Result<void, IAppError>>;
  query(
    documentId: string,
    queryVector: readonly number[],
    topK: number,
  ): Promise<Result<readonly IEmbeddingSearchHit[], IAppError>>;
  deleteForDocument(documentId: string): Promise<Result<void, IAppError>>;
}
