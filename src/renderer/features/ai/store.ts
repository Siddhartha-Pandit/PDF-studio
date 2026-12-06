import { create } from 'zustand';
import type { AiDocumentRefInput } from '@shared/contracts';
import type {
  AiTaskKind,
  IAiCitation,
  IAiMessage,
  IAiProviderConfig,
} from '@shared/domain';
import { mockAiAssistantService } from './services';

export interface IAskAiOptions {
  readonly task?: AiTaskKind;
  readonly activeDoc?: AiDocumentRefInput;
  readonly multiDocs?: readonly AiDocumentRefInput[];
}

export interface IAiStoreState {
  readonly messages: readonly IAiMessage[];
  readonly busy: boolean;
  readonly indexing: boolean;
  readonly indexedChunkCounts: Readonly<Record<string, number>>;
  readonly activeCitation: IAiCitation | null;
  readonly providerConfig: IAiProviderConfig;
  setProviderConfig: (config: IAiProviderConfig) => void;
  setActiveCitation: (citation: IAiCitation | null) => void;
  indexDocument: (doc: AiDocumentRefInput) => Promise<void>;
  askQuestion: (
    prompt: string,
    documentTitle: string,
    options?: IAskAiOptions,
  ) => Promise<void>;
  clearMessages: () => void;
}

export const useAiStore = create<IAiStoreState>((set, get) => ({
  messages: [
    {
      id: 'ai-welcome',
      role: 'assistant',
      text: 'Ask anything about the active PDF or multiple open PDFs. Answers include page + bounding-box citations.',
      citations: [{ pageNumber: 1, excerpt: 'Executive Architecture Overview' }],
    },
  ],
  busy: false,
  indexing: false,
  indexedChunkCounts: {},
  activeCitation: null,
  providerConfig: {
    provider: 'ollama',
    model: 'llama3.2',
    endpoint: 'http://localhost:11434',
  },

  setProviderConfig: (providerConfig) => set({ providerConfig }),

  setActiveCitation: (activeCitation) => set({ activeCitation }),

  indexDocument: async (doc) => {
    const aiBridge = window.pdfStudio?.ai;
    if (!aiBridge) return;
    const config = get().providerConfig;
    set({ indexing: true });
    const res = await aiBridge.indexDocument({
      documentId: doc.documentId,
      filePath: doc.filePath,
      fallbackText: doc.fallbackText,
      providerId: config.provider,
      model: config.model,
      endpoint: config.endpoint,
      apiKey: config.apiKey,
    });
    set((state) => ({
      indexing: false,
      indexedChunkCounts: res.ok
        ? { ...state.indexedChunkCounts, [doc.documentId]: res.value.chunkCount }
        : state.indexedChunkCounts,
    }));
  },

  askQuestion: async (prompt, documentTitle, options) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const task: AiTaskKind = options?.task ?? 'qa';
    const userMsg: IAiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      task,
    };
    set((state) => ({ messages: [...state.messages, userMsg], busy: true }));

    const aiBridge = window.pdfStudio?.ai;
    const config = get().providerConfig;

    if (aiBridge && options?.activeDoc) {
      const documents =
        options.multiDocs && options.multiDocs.length > 0
          ? [...options.multiDocs]
          : [options.activeDoc];

      const res = await aiBridge.ask({
        documentId: options.activeDoc.documentId,
        documents,
        prompt: trimmed,
        task,
        providerId: config.provider,
        model: config.model,
        endpoint: config.endpoint,
        apiKey: config.apiKey,
        topK: 5,
      });

      if (res.ok) {
        const assistantMsg: IAiMessage = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: res.value.answer,
          task: res.value.task,
          citations: res.value.citations,
          audioScript: res.value.audioScript,
        };
        set((state) => ({
          busy: false,
          messages: [...state.messages, assistantMsg],
        }));
        return;
      }
    }

    const result = await mockAiAssistantService.ask(trimmed, documentTitle);
    set((state) => ({
      busy: false,
      messages: result.ok ? [...state.messages, result.value] : state.messages,
    }));
  },

  clearMessages: () => set({ messages: [], activeCitation: null }),
}));
