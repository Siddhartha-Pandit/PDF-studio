import { create } from 'zustand';
import type { IAiMessage, IAiProviderConfig } from '@shared/domain';
import { mockAiAssistantService } from './services';

export interface IAiStoreState {
  readonly messages: readonly IAiMessage[];
  readonly busy: boolean;
  readonly providerConfig: IAiProviderConfig;
  setProviderConfig: (config: IAiProviderConfig) => void;
  askQuestion: (prompt: string, documentTitle: string) => Promise<void>;
  clearMessages: () => void;
}

export const useAiStore = create<IAiStoreState>((set) => ({
  messages: [
    {
      id: 'ai-welcome',
      role: 'assistant',
      text: 'Ask anything about the active PDF. Answers include page citations.',
      citations: [{ pageNumber: 1, excerpt: 'Executive Architecture Overview' }],
    },
  ],
  busy: false,
  providerConfig: {
    provider: 'ollama',
    model: 'llama3.2',
    endpoint: 'http://localhost:11434',
  },

  setProviderConfig: (providerConfig) => set({ providerConfig }),

  askQuestion: async (prompt, documentTitle) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const userMsg: IAiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    set((state) => ({ messages: [...state.messages, userMsg], busy: true }));

    const result = await mockAiAssistantService.ask(trimmed, documentTitle);
    set((state) => ({
      busy: false,
      messages: result.ok ? [...state.messages, result.value] : state.messages,
    }));
  },

  clearMessages: () => set({ messages: [] }),
}));
