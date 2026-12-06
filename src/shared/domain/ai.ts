import type { IBoundingBox } from './rendering';
import type { Result, IAppError } from './result';

export interface IAiCitation {
  readonly pageNumber: number;
  readonly excerpt: string;
  readonly documentId?: string;
  readonly documentTitle?: string;
  readonly bbox?: IBoundingBox;
}

export type AiTaskKind = 'qa' | 'summary' | 'outline' | 'audio';

export interface IAiMessage {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly text: string;
  readonly task?: AiTaskKind;
  readonly citations?: readonly IAiCitation[];
  readonly audioScript?: string;
}

export type AiProviderKind = 'ollama' | 'openai' | 'anthropic' | 'gemini';

export interface IAiProviderConfig {
  readonly provider: AiProviderKind;
  readonly model: string;
  readonly endpoint?: string;
  readonly apiKey?: string;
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
