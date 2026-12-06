import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  AiAskInput,
  AiAskResultPayload,
  AiIndexInput,
  AiIndexResultPayload,
} from '@shared/contracts';
import {
  AiProviderRegistry,
  err,
  ok,
  type IAiChunk,
  type IAiCitation,
  type IAppError,
  type IBoundingBox,
  type IStoredEmbedding,
  type Result,
} from '@shared/domain';
import { toUint8Array } from '../utils/pdfFileHelpers';
import type { IConfigurableAiProvider } from './aiProviders';
import { computeDeterministicEmbedding, LocalEmbeddingStore } from './localEmbeddingStore';

const TARGET_CHUNK_CHARS = 1400; // ~350 tokens
const OVERLAP_CHARS = 200;

interface ISpanRun {
  readonly text: string;
  readonly bbox: IBoundingBox;
}

function unionBoxes(boxes: readonly IBoundingBox[]): IBoundingBox {
  if (boxes.length === 0) {
    return { x: 72, y: 700, width: 220, height: 24 };
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
  };
}

/**
 * Splits positioned PDF text spans into ~350-token overlapping chunks preserving union bounding boxes.
 */
export function chunkPageRuns(
  documentId: string,
  pageNumber: number,
  runs: readonly ISpanRun[],
): IAiChunk[] {
  if (runs.length === 0) return [];
  const chunks: IAiChunk[] = [];
  let startIdx = 0;
  let chunkSeq = 0;

  while (startIdx < runs.length) {
    let charCount = 0;
    let endIdx = startIdx;
    const texts: string[] = [];
    const boxes: IBoundingBox[] = [];

    while (endIdx < runs.length) {
      const run = runs[endIdx];
      if (!run) break;
      if (charCount > 0 && charCount + run.text.length > TARGET_CHUNK_CHARS) {
        break;
      }
      texts.push(run.text);
      boxes.push(run.bbox);
      charCount += run.text.length + 1;
      endIdx += 1;
    }

    const joined = texts.join(' ').replace(/\s+/g, ' ').trim();
    if (joined.length > 0) {
      chunks.push({
        id: `${documentId}-p${pageNumber}-c${chunkSeq}`,
        documentId,
        pageNumber,
        text: joined,
        bbox: unionBoxes(boxes),
      });
      chunkSeq += 1;
    }

    if (endIdx >= runs.length) break;

    // Backtrack for overlap
    let overlapChars = 0;
    let nextStart = endIdx;
    while (nextStart > startIdx + 1 && overlapChars < OVERLAP_CHARS) {
      nextStart -= 1;
      overlapChars += (runs[nextStart]?.text.length ?? 0) + 1;
    }
    startIdx = nextStart > startIdx ? nextStart : endIdx;
  }

  return chunks;
}

async function extractPdfChunks(
  documentId: string,
  filePath: string,
): Promise<{ readonly chunks: readonly IAiChunk[]; readonly pageCount: number }> {
  const bytes = toUint8Array(await readFile(resolve(filePath)));
  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    useSystemFonts: true,
  });

  try {
    const proxy = await loadingTask.promise;
    const allChunks: IAiChunk[] = [];

    for (let pageNumber = 1; pageNumber <= proxy.numPages; pageNumber += 1) {
      const page = await proxy.getPage(pageNumber);
      const content = await page.getTextContent();
      const runs: ISpanRun[] = [];
      for (const item of content.items) {
        if (!('str' in item) || item.str.trim().length === 0) continue;
        const [, , , , x = 0, y = 0] = item.transform;
        runs.push({
          text: item.str.trim(),
          bbox: {
            x,
            y,
            width: Math.max(4, item.width || item.str.length * 5),
            height: Math.max(10, item.height || 12),
          },
        });
      }
      allChunks.push(...chunkPageRuns(documentId, pageNumber, runs));
    }

    return { chunks: allChunks, pageCount: proxy.numPages };
  } finally {
    await loadingTask.destroy();
  }
}

function buildFallbackResponse(
  task: AiAskInput['task'],
  prompt: string,
  chunks: readonly IAiChunk[],
  titleMap: ReadonlyMap<string, string>,
): { readonly answer: string; readonly audioScript?: string } {
  if (chunks.length === 0) {
    return {
      answer: 'No extractable text chunks were found in the selected document(s). Run OCR first if this is a scanned PDF.',
    };
  }

  if (task === 'summary') {
    const bullets = chunks
      .slice(0, 4)
      .map((c) => {
        const title = titleMap.get(c.documentId) ?? c.documentId;
        const snippet = c.text.slice(0, 180).trim();
        return `• [${title} p.${c.pageNumber}] ${snippet}${c.text.length > 180 ? '...' : ''}`;
      })
      .join('\n');
    return {
      answer: `Document Summary (${chunks.length} retrieved passage(s)):\n\n${bullets}`,
    };
  }

  if (task === 'outline') {
    const seenPages = new Set<string>();
    const outlineLines: string[] = [];
    for (const c of chunks) {
      const key = `${c.documentId}:${c.pageNumber}`;
      if (seenPages.has(key)) continue;
      seenPages.add(key);
      const title = titleMap.get(c.documentId) ?? c.documentId;
      const heading = c.text.split(/[.!?]/)[0]?.slice(0, 90).trim() || 'Section';
      outlineLines.push(`${outlineLines.length + 1}. ${heading} (${title}, p.${c.pageNumber})`);
    }
    return {
      answer: `Generated Outline:\n\n${outlineLines.join('\n')}`,
    };
  }

  if (task === 'audio') {
    const first = chunks[0];
    const second = chunks[1] ?? first;
    const firstTitle = first ? titleMap.get(first.documentId) ?? 'this document' : 'this document';
    const script = [
      `Host A: Welcome to your PDF Studio Audio Overview of ${firstTitle}.`,
      first
        ? `Host B: Starting on page ${first.pageNumber}, the document highlights: ${first.text.slice(0, 220)}.`
        : '',
      second && second !== first
        ? `Host A: And on page ${second.pageNumber}, it continues with: ${second.text.slice(0, 220)}.`
        : '',
      'Host B: You can click any page citation below to inspect the exact highlighted passage.',
    ]
      .filter(Boolean)
      .join('\n\n');
    return {
      answer: script,
      audioScript: script,
    };
  }

  // Grounded Q&A
  const lead = chunks[0];
  const supporting = chunks
    .slice(0, 3)
    .map((c) => {
      const title = titleMap.get(c.documentId) ?? c.documentId;
      return `[${title} p.${c.pageNumber}] "${c.text.slice(0, 180)}${c.text.length > 180 ? '...' : ''}"`;
    })
    .join('\n\n');

  return {
    answer: lead
      ? `Grounded answer for "${prompt}":\n\n${supporting}`
      : 'No matching context found.',
  };
}

/**
 * Orchestrates Phase 8 AI pipeline: extraction -> chunking -> embeddings -> retrieval -> Q&A/Summary/Outline/Audio.
 */
export class AiPipelineService {
  public constructor(
    private readonly embeddingStore: LocalEmbeddingStore,
    private readonly providerRegistry: AiProviderRegistry,
  ) {}

  public async indexDocument(input: AiIndexInput): Promise<Result<AiIndexResultPayload, IAppError>> {
    try {
      let chunks: readonly IAiChunk[] = [];
      let pageCount = 1;

      if (input.filePath) {
        const extracted = await extractPdfChunks(input.documentId, input.filePath);
        chunks = extracted.chunks;
        pageCount = extracted.pageCount;
      } else if (input.fallbackText && input.fallbackText.trim().length > 0) {
        chunks = chunkPageRuns(input.documentId, 1, [
          {
            text: input.fallbackText.trim(),
            bbox: { x: 72, y: 680, width: 468, height: 60 },
          },
        ]);
      }

      const provider = this.providerRegistry.getById(input.providerId) as
        | IConfigurableAiProvider
        | undefined;
      const texts = chunks.map((c) => c.text);
      const embedRes =
        texts.length > 0 && provider?.embedWithConfig
          ? await provider.embedWithConfig(texts, undefined, {
              endpoint: input.endpoint,
              apiKey: input.apiKey,
            })
          : ok(texts.map((t) => computeDeterministicEmbedding(t)));

      const vectors = embedRes.ok
        ? embedRes.value
        : texts.map((t) => computeDeterministicEmbedding(t));

      const stored: IStoredEmbedding[] = chunks.map((chunk, idx) => ({
        chunk,
        vector: vectors[idx] ?? computeDeterministicEmbedding(chunk.text),
      }));

      const upsertRes = await this.embeddingStore.upsertChunks(input.documentId, stored);
      if (!upsertRes.ok) {
        return upsertRes;
      }

      return ok({
        documentId: input.documentId,
        chunkCount: stored.length,
        pageCount,
      });
    } catch (cause) {
      return err({
        code: 'AI_INDEX_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to index document for AI.',
        cause,
      });
    }
  }

  public async ask(input: AiAskInput): Promise<Result<AiAskResultPayload, IAppError>> {
    try {
      const targetDocs =
        input.documents && input.documents.length > 0
          ? input.documents
          : [{ documentId: input.documentId, title: input.documentId }];

      const titleMap = new Map<string, string>();
      for (const d of targetDocs) {
        titleMap.set(d.documentId, d.title);
        const alreadyIndexed = await this.embeddingStore.hasDocument(d.documentId);
        if (!alreadyIndexed && (d.filePath || d.fallbackText)) {
          await this.indexDocument({
            documentId: d.documentId,
            filePath: d.filePath,
            fallbackText: d.fallbackText,
            providerId: (input.providerId as 'ollama' | 'openai' | 'anthropic' | 'gemini') || 'ollama',
            model: input.model,
            endpoint: input.endpoint,
            apiKey: input.apiKey,
          });
        }
      }

      const docIds = targetDocs.map((d) => d.documentId);
      const provider = this.providerRegistry.getById(input.providerId) as
        | IConfigurableAiProvider
        | undefined;

      const queryEmbedRes = provider?.embedWithConfig
        ? await provider.embedWithConfig([input.prompt], undefined, {
            endpoint: input.endpoint,
            apiKey: input.apiKey,
          })
        : ok([computeDeterministicEmbedding(input.prompt)]);
      const queryVec =
        queryEmbedRes.ok && queryEmbedRes.value[0]
          ? queryEmbedRes.value[0]
          : computeDeterministicEmbedding(input.prompt);

      const searchRes = await this.embeddingStore.queryMany(docIds, queryVec, input.topK);
      if (!searchRes.ok) {
        return searchRes;
      }

      let contextChunks = searchRes.value.map((hit) => hit.chunk);
      if (contextChunks.length === 0 || input.task === 'outline' || input.task === 'summary') {
        const allStored = await this.embeddingStore.getChunksForDocuments(docIds);
        if (allStored.length > 0 && contextChunks.length === 0) {
          contextChunks = allStored.slice(0, input.topK).map((s) => s.chunk);
        } else if (input.task === 'outline' && allStored.length > 0) {
          contextChunks = allStored.slice(0, Math.max(input.topK, 10)).map((s) => s.chunk);
        }
      }

      const citations: IAiCitation[] = contextChunks.slice(0, 5).map((chunk) => ({
        pageNumber: chunk.pageNumber,
        excerpt: chunk.text.slice(0, 140),
        documentId: chunk.documentId,
        documentTitle: titleMap.get(chunk.documentId) ?? chunk.documentId,
        bbox: chunk.bbox,
      }));

      const taskInstruction =
        input.task === 'summary'
          ? 'Provide a clear, structured summary with bulleted key takeaways and [p.N] citations.'
          : input.task === 'outline'
            ? 'Generate a hierarchical section outline with [p.N] page references.'
            : input.task === 'audio'
              ? 'Write an engaging 2-host conversational Audio Overview script (Host A & Host B) summarizing the document with [p.N] references.'
              : input.prompt;

      if (provider?.completeWithConfig && contextChunks.length > 0) {
        const completion = await provider.completeWithConfig(
          {
            prompt: taskInstruction,
            contextChunks,
            model: input.model,
          },
          { endpoint: input.endpoint, apiKey: input.apiKey },
        );
        if (completion.ok) {
          return ok({
            answer: completion.value.answer,
            task: input.task,
            citations,
            ...(input.task === 'audio' ? { audioScript: completion.value.answer } : {}),
            usedFallback: false,
          });
        }
      }

      const fallback = buildFallbackResponse(input.task, input.prompt, contextChunks, titleMap);
      return ok({
        answer: fallback.answer,
        task: input.task,
        citations,
        ...(fallback.audioScript ? { audioScript: fallback.audioScript } : {}),
        usedFallback: true,
      });
    } catch (cause) {
      return err({
        code: 'AI_ASK_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to process AI query.',
        cause,
      });
    }
  }
}
