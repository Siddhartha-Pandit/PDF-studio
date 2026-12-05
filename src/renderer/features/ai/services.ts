import {
  ok,
  type IAiAssistantService,
  type IAiMessage,
  type IAppError,
  type Result,
} from '@shared/domain';

export class MockAiAssistantService implements IAiAssistantService {
  public async ask(
    prompt: string,
    documentTitle: string,
  ): Promise<Result<IAiMessage, IAppError>> {
    return ok({
      id: `ai-${Date.now()}`,
      role: 'assistant',
      text: `Based on "${documentTitle}", here is a concise answer for "${prompt}": Read mode isolates mutations via ModeController while workers handle rendering, OCR, and redaction safely.`,
      citations: [
        { pageNumber: 1, excerpt: 'Read mode and Edit mode separation' },
        { pageNumber: 3, excerpt: 'True redaction and certificate signatures' },
      ],
    });
  }
}

export const mockAiAssistantService = new MockAiAssistantService();
