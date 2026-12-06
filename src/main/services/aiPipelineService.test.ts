import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ok, type IAiProvider } from '@shared/domain';
import { AiPipelineService, chunkPageRuns } from './aiPipelineService';
import { createDefaultAiProviderRegistry } from './aiProviders';
import { LocalEmbeddingStore } from './localEmbeddingStore';

describe('AiPipelineService & LocalEmbeddingStore (Phase 8)', () => {
  let tempDir: string;
  let pdfPathA: string;
  let pdfPathB: string;
  let store: LocalEmbeddingStore;
  let service: AiPipelineService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-ai-test-'));
    pdfPathA = join(tempDir, 'architecture.pdf');
    pdfPathB = join(tempDir, 'security.pdf');

    const docA = await PDFDocument.create();
    const fontA = await docA.embedFont(StandardFonts.Helvetica);
    docA
      .addPage([612, 792])
      .drawText('ModeController isolates Read mode annotations from Edit mode mutations.', {
        x: 72,
        y: 700,
        size: 12,
        font: fontA,
      });
    docA
      .addPage([612, 792])
      .drawText('Virtualization renders visible PDF pages with plus or minus two overscan.', {
        x: 72,
        y: 680,
        size: 12,
        font: fontA,
      });
    await writeFile(pdfPathA, await docA.save());

    const docB = await PDFDocument.create();
    const fontB = await docB.embedFont(StandardFonts.Helvetica);
    docB
      .addPage([612, 792])
      .drawText('AES-256 encryption and X.509 PKCS7 incremental signatures protect contracts.', {
        x: 72,
        y: 710,
        size: 12,
        font: fontB,
      });
    await writeFile(pdfPathB, await docB.save());

    store = new LocalEmbeddingStore(tempDir);
    service = new AiPipelineService(store, createDefaultAiProviderRegistry());
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('chunks spans with union bounding boxes and persists embeddings across reloads', async () => {
    const runs = Array.from({ length: 40 }, (_, i) => ({
      text: `Token_${i}_specification_clause_content`,
      bbox: { x: 72, y: 700 - i * 10, width: 180, height: 12 },
    }));
    const chunks = chunkPageRuns('doc-x', 1, runs);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]?.bbox.width).toBe(180);

    const idxRes = await service.indexDocument({
      documentId: 'doc-a',
      filePath: pdfPathA,
      providerId: 'ollama',
    });
    expect(idxRes.ok).toBe(true);
    if (!idxRes.ok) return;
    expect(idxRes.value.pageCount).toBe(2);
    expect(idxRes.value.chunkCount).toBeGreaterThanOrEqual(2);

    // Verify persistence from disk using a fresh LocalEmbeddingStore instance
    const reloadedStore = new LocalEmbeddingStore(tempDir);
    expect(await reloadedStore.hasDocument('doc-a')).toBe(true);
  });

  it('supports multi-doc Q&A with page+bbox citations, summary, outline, audio overview, and custom IAiProvider', async () => {
    const docARef = { documentId: 'doc-a', title: 'architecture.pdf', filePath: pdfPathA };
    const docBRef = { documentId: 'doc-b', title: 'security.pdf', filePath: pdfPathB };
    const multiDocs = [docARef, docBRef];

    const qaRes = await service.ask({
      documentId: 'doc-a',
      documents: multiDocs,
      prompt: 'How do ModeController and AES-256 encryption protect the app?',
      task: 'qa',
      providerId: 'ollama',
      model: 'llama3.2',
      endpoint: 'http://127.0.0.1:1', // force deterministic offline fallback without hanging
      topK: 4,
    });
    expect(qaRes.ok).toBe(true);
    if (!qaRes.ok) return;
    expect(qaRes.value.citations.length).toBeGreaterThan(0);
    expect(qaRes.value.citations[0]?.bbox).toBeDefined();

    const summaryRes = await service.ask({
      documentId: 'doc-a',
      documents: [docARef],
      prompt: 'Summarize',
      task: 'summary',
      providerId: 'ollama',
      model: 'llama3.2',
      endpoint: 'http://127.0.0.1:1',
      topK: 4,
    });
    expect(summaryRes.ok).toBe(true);
    if (summaryRes.ok) expect(summaryRes.value.answer).toContain('Document Summary');

    const outlineRes = await service.ask({
      documentId: 'doc-a',
      documents: [docARef],
      prompt: 'Outline',
      task: 'outline',
      providerId: 'ollama',
      model: 'llama3.2',
      endpoint: 'http://127.0.0.1:1',
      topK: 4,
    });
    expect(outlineRes.ok).toBe(true);
    if (outlineRes.ok) expect(outlineRes.value.answer).toContain('Generated Outline');

    const audioRes = await service.ask({
      documentId: 'doc-a',
      documents: [docARef],
      prompt: 'Audio Overview',
      task: 'audio',
      providerId: 'ollama',
      model: 'llama3.2',
      endpoint: 'http://127.0.0.1:1',
      topK: 4,
    });
    expect(audioRes.ok).toBe(true);
    if (audioRes.ok) {
      expect(audioRes.value.audioScript).toContain('Host A:');
      expect(audioRes.value.audioScript).toContain('Host B:');
    }

    // Swappable custom IAiProvider via Open/Closed AiProviderRegistry
    const registry = createDefaultAiProviderRegistry();
    const mockCloud: IAiProvider & {
      completeWithConfig: IAiProvider['complete'];
      embedWithConfig: IAiProvider['embed'];
    } = {
      id: 'openai',
      kind: 'openai',
      label: 'Mock OpenAI',
      complete: async (req) =>
        ok({
          answer: `Cloud answer (${req.contextChunks.length} chunks)`,
          citations: [],
        }),
      embed: async (texts) => ok(texts.map(() => [1, 0, 0])),
      completeWithConfig: async (req) =>
        ok({
          answer: `Cloud answer (${req.contextChunks.length} chunks)`,
          citations: [],
        }),
      embedWithConfig: async (texts) => ok(texts.map(() => [1, 0, 0])),
    };
    registry.register(mockCloud);
    const customSvc = new AiPipelineService(store, registry);
    const cloudAsk = await customSvc.ask({
      documentId: 'doc-a',
      prompt: 'Explain ModeController',
      task: 'qa',
      providerId: 'openai',
      model: 'gpt-4o-mini',
      topK: 3,
    });
    expect(cloudAsk.ok).toBe(true);
    if (cloudAsk.ok) {
      expect(cloudAsk.value.usedFallback).toBe(false);
      expect(cloudAsk.value.answer).toContain('Cloud answer');
    }
  });
});
