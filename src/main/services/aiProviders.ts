import {
  AiProviderRegistry,
  err,
  ok,
  type AiProviderKind,
  type IAiChunk,
  type IAiCompletionRequest,
  type IAiCompletionResponse,
  type IAiProvider,
  type IAppError,
  type Result,
} from '@shared/domain';
import { computeDeterministicEmbedding } from './localEmbeddingStore';

export interface IProviderCallOverrides {
  readonly endpoint?: string;
  readonly apiKey?: string;
}

export interface IConfigurableAiProvider extends IAiProvider {
  completeWithConfig(
    request: IAiCompletionRequest,
    overrides?: IProviderCallOverrides,
  ): Promise<Result<IAiCompletionResponse, IAppError>>;
  embedWithConfig(
    texts: readonly string[],
    model?: string,
    overrides?: IProviderCallOverrides,
  ): Promise<Result<readonly (readonly number[])[], IAppError>>;
}

function buildGroundedSystemPrompt(chunks: readonly IAiChunk[]): string {
  const contextText = chunks
    .map((c, idx) => `[#${idx + 1} Doc=${c.documentId} Page=${c.pageNumber}] ${c.text}`)
    .join('\n\n');
  return [
    'You are PDF Studio Assistant. Answer strictly from the provided document excerpts.',
    'Cite page numbers using [p.N]. Do not invent facts outside the context.',
    '',
    'Context:',
    contextText,
  ].join('\n');
}

function extractCitationsFromChunks(chunks: readonly IAiChunk[]): IAiCompletionResponse['citations'] {
  return chunks.slice(0, 4).map((c) => ({
    pageNumber: c.pageNumber,
    excerpt: c.text.slice(0, 140),
    bbox: c.bbox,
  }));
}

/**
 * Local Ollama provider via HTTP fetch (/api/chat and /api/embeddings).
 */
export class OllamaAiProvider implements IConfigurableAiProvider {
  public readonly id = 'ollama';
  public readonly kind: AiProviderKind = 'ollama';
  public readonly label = 'Ollama (Local)';

  public async complete(
    request: IAiCompletionRequest,
  ): Promise<Result<IAiCompletionResponse, IAppError>> {
    return await this.completeWithConfig(request);
  }

  public async embed(
    texts: readonly string[],
  ): Promise<Result<readonly (readonly number[])[], IAppError>> {
    return await this.embedWithConfig(texts);
  }

  public async completeWithConfig(
    request: IAiCompletionRequest,
    overrides?: IProviderCallOverrides,
  ): Promise<Result<IAiCompletionResponse, IAppError>> {
    const endpoint = (overrides?.endpoint || 'http://localhost:11434').replace(/\/+$/, '');
    try {
      const response = await fetch(`${endpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          model: request.model || 'llama3.2',
          stream: false,
          messages: [
            { role: 'system', content: buildGroundedSystemPrompt(request.contextChunks) },
            { role: 'user', content: request.prompt },
          ],
        }),
      });
      if (!response.ok) {
        return err({
          code: 'OLLAMA_HTTP_ERROR',
          message: `Ollama returned HTTP ${response.status}`,
        });
      }
      const data = (await response.json()) as { readonly message?: { readonly content?: string } };
      const answer = data.message?.content?.trim();
      if (!answer) {
        return err({ code: 'OLLAMA_EMPTY_RESPONSE', message: 'Ollama returned an empty response.' });
      }
      return ok({
        answer,
        citations: extractCitationsFromChunks(request.contextChunks),
      });
    } catch (cause) {
      return err({
        code: 'OLLAMA_UNAVAILABLE',
        message: cause instanceof Error ? cause.message : 'Ollama endpoint unavailable.',
        cause,
      });
    }
  }

  public async embedWithConfig(
    texts: readonly string[],
    model = 'nomic-embed-text',
    overrides?: IProviderCallOverrides,
  ): Promise<Result<readonly (readonly number[])[], IAppError>> {
    const endpoint = (overrides?.endpoint || 'http://localhost:11434').replace(/\/+$/, '');
    try {
      const vectors: number[][] = [];
      for (const prompt of texts) {
        const res = await fetch(`${endpoint}/api/embeddings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(6_000),
          body: JSON.stringify({ model, prompt }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as { readonly embedding?: number[] };
        if (!Array.isArray(json.embedding) || json.embedding.length === 0) {
          throw new Error('Missing embedding array');
        }
        vectors.push(json.embedding);
      }
      return ok(vectors);
    } catch {
      return ok(texts.map((t) => computeDeterministicEmbedding(t)));
    }
  }
}

/**
 * Cloud AI provider adapter supporting OpenAI, Anthropic, and Gemini REST APIs.
 */
export class CloudAiProvider implements IConfigurableAiProvider {
  public readonly id: string;
  public readonly kind: AiProviderKind;
  public readonly label: string;

  public constructor(kind: Exclude<AiProviderKind, 'ollama'>, label: string) {
    this.id = kind;
    this.kind = kind;
    this.label = label;
  }

  public async complete(
    request: IAiCompletionRequest,
  ): Promise<Result<IAiCompletionResponse, IAppError>> {
    return await this.completeWithConfig(request);
  }

  public async embed(
    texts: readonly string[],
  ): Promise<Result<readonly (readonly number[])[], IAppError>> {
    return await this.embedWithConfig(texts);
  }

  public async completeWithConfig(
    request: IAiCompletionRequest,
    overrides?: IProviderCallOverrides,
  ): Promise<Result<IAiCompletionResponse, IAppError>> {
    const apiKey = overrides?.apiKey?.trim();
    if (!apiKey) {
      return err({
        code: 'MISSING_API_KEY',
        message: `No API key configured for ${this.label}.`,
      });
    }

    const systemPrompt = buildGroundedSystemPrompt(request.contextChunks);

    try {
      if (this.kind === 'openai') {
        const base = (overrides?.endpoint || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            model: request.model || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: request.prompt },
            ],
          }),
        });
        if (!res.ok) {
          return err({ code: 'OPENAI_HTTP_ERROR', message: `OpenAI HTTP ${res.status}` });
        }
        const json = (await res.json()) as {
          readonly choices?: readonly { readonly message?: { readonly content?: string } }[];
        };
        const answer = json.choices?.[0]?.message?.content?.trim();
        if (!answer) {
          return err({ code: 'OPENAI_EMPTY', message: 'OpenAI returned no content.' });
        }
        return ok({ answer, citations: extractCitationsFromChunks(request.contextChunks) });
      }

      if (this.kind === 'anthropic') {
        const base = (overrides?.endpoint || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
        const res = await fetch(`${base}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            model: request.model || 'claude-3-5-sonnet-latest',
            max_tokens: 1024,
            system: systemPrompt,
            messages: [{ role: 'user', content: request.prompt }],
          }),
        });
        if (!res.ok) {
          return err({ code: 'ANTHROPIC_HTTP_ERROR', message: `Anthropic HTTP ${res.status}` });
        }
        const json = (await res.json()) as {
          readonly content?: readonly { readonly text?: string }[];
        };
        const answer = json.content?.[0]?.text?.trim();
        if (!answer) {
          return err({ code: 'ANTHROPIC_EMPTY', message: 'Anthropic returned no content.' });
        }
        return ok({ answer, citations: extractCitationsFromChunks(request.contextChunks) });
      }

      // Gemini
      const base = (overrides?.endpoint || 'https://generativelanguage.googleapis.com/v1beta').replace(
        /\/+$/,
        '',
      );
      const model = request.model || 'gemini-2.0-flash';
      const res = await fetch(
        `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}\n\nQuestion:\n${request.prompt}` }],
              },
            ],
          }),
        },
      );
      if (!res.ok) {
        return err({ code: 'GEMINI_HTTP_ERROR', message: `Gemini HTTP ${res.status}` });
      }
      const json = (await res.json()) as {
        readonly candidates?: readonly {
          readonly content?: { readonly parts?: readonly { readonly text?: string }[] };
        }[];
      };
      const answer = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!answer) {
        return err({ code: 'GEMINI_EMPTY', message: 'Gemini returned no content.' });
      }
      return ok({ answer, citations: extractCitationsFromChunks(request.contextChunks) });
    } catch (cause) {
      return err({
        code: 'CLOUD_PROVIDER_FAILED',
        message: cause instanceof Error ? cause.message : 'Cloud AI request failed.',
        cause,
      });
    }
  }

  public async embedWithConfig(
    texts: readonly string[],
  ): Promise<Result<readonly (readonly number[])[], IAppError>> {
    return ok(texts.map((t) => computeDeterministicEmbedding(t)));
  }
}

export function createDefaultAiProviderRegistry(): AiProviderRegistry {
  const registry = new AiProviderRegistry();
  registry.register(new OllamaAiProvider());
  registry.register(new CloudAiProvider('openai', 'OpenAI'));
  registry.register(new CloudAiProvider('anthropic', 'Anthropic'));
  registry.register(new CloudAiProvider('gemini', 'Gemini'));
  return registry;
}
