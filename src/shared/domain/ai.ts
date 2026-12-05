import type { Result, IAppError } from './result';

export interface IAiCitation {
  readonly pageNumber: number;
  readonly excerpt: string;
}

export interface IAiMessage {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly text: string;
  readonly citations?: readonly IAiCitation[];
}

export type AiProviderKind = 'ollama' | 'openai' | 'anthropic' | 'gemini';

export interface IAiProviderConfig {
  readonly provider: AiProviderKind;
  readonly model: string;
  readonly endpoint?: string;
}

export interface ILookupResult {
  readonly term: string;
  readonly partOfSpeech: string;
  readonly definition: string;
  readonly translationEs: string;
  readonly translationFr: string;
}

export interface IAiAssistantService {
  ask(prompt: string, documentTitle: string): Promise<Result<IAiMessage, IAppError>>;
}

export interface ILookupService {
  lookup(term: string): Promise<Result<ILookupResult, IAppError>>;
}
