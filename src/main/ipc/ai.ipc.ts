import { ipcMain } from 'electron';
import {
  AiAskInputSchema,
  AiIndexInputSchema,
  IPC_CHANNELS,
} from '@shared/contracts';
import { err, type IAppError, type Result } from '@shared/domain';
import type { AiPipelineService } from '@main/services/aiPipelineService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid AI request payload.',
    cause,
  });
}

export function registerAiIpc(aiPipelineService: AiPipelineService): () => void {
  ipcMain.handle(IPC_CHANNELS.AI_INDEX_DOCUMENT, async (_event, raw: unknown) => {
    const parsed = AiIndexInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await aiPipelineService.indexDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.AI_ASK, async (_event, raw: unknown) => {
    const parsed = AiAskInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await aiPipelineService.ask(parsed.data);
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.AI_INDEX_DOCUMENT);
    ipcMain.removeHandler(IPC_CHANNELS.AI_ASK);
  };
}
