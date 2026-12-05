import { BrowserWindow, dialog, ipcMain } from 'electron';
import {
  IPC_CHANNELS,
  OpenDocumentPathInputSchema,
  ReadFileBytesInputSchema,
  ReadFileRangeInputSchema,
  UpdateRecentDocumentInputSchema,
  type OpenedDocumentDescriptor,
} from '@shared/contracts';
import {
  err,
  ok,
  type IAppError,
  type IDocumentRecord,
  type IDocumentRepository,
  type Result,
} from '@shared/domain';
import type { DocumentFileService } from '@main/services/documentFileService';

export interface IDocumentIpcDeps {
  readonly documentFileService: DocumentFileService;
  readonly documentRepository: IDocumentRepository;
  readonly consumePendingPaths: () => readonly string[];
}

export function registerDocumentIpc({
  documentFileService,
  documentRepository,
  consumePendingPaths,
}: IDocumentIpcDeps): () => void {
  const openAndRecord = async (
    filePath: string,
  ): Promise<Result<OpenedDocumentDescriptor, IAppError>> => {
    const inspected = await documentFileService.inspectPdf(filePath);
    if (!inspected.ok) {
      return inspected;
    }

    const existing = await documentRepository.getById(inspected.value.id);
    const now = new Date().toISOString();
    const record: IDocumentRecord = {
      id: inspected.value.id,
      title: inspected.value.title,
      filePath: inspected.value.filePath,
      pageCount: existing.ok && existing.value ? existing.value.pageCount : 0,
      currentPage: existing.ok && existing.value ? existing.value.currentPage : 1,
      updatedAt: now,
      lastOpenedAt: now,
      tags: existing.ok && existing.value ? existing.value.tags : ['PDF'],
      sizeLabel: documentFileService.formatSize(inspected.value.sizeBytes),
      sha256: inspected.value.sha256,
    };
    await documentRepository.upsertDocument(record);
    return inspected;
  };

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_OPEN_DIALOG,
    async (): Promise<Result<readonly OpenedDocumentDescriptor[], IAppError>> => {
      const parentWindow = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const dialogResult = parentWindow
        ? await dialog.showOpenDialog(parentWindow, {
            title: 'Open PDF Document',
            filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
            properties: ['openFile', 'multiSelections'],
          })
        : await dialog.showOpenDialog({
            title: 'Open PDF Document',
            filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
            properties: ['openFile', 'multiSelections'],
          });

      if (dialogResult.canceled || dialogResult.filePaths.length === 0) {
        return ok([]);
      }

      const opened: OpenedDocumentDescriptor[] = [];
      for (const path of dialogResult.filePaths) {
        const res = await openAndRecord(path);
        if (!res.ok) {
          return res;
        }
        opened.push(res.value);
      }
      return ok(opened);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_OPEN_PATH,
    async (_event, rawInput: unknown): Promise<Result<OpenedDocumentDescriptor, IAppError>> => {
      const parsed = OpenDocumentPathInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid file path payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await openAndRecord(parsed.data.filePath);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_READ_BYTES,
    async (_event, rawInput: unknown): Promise<Result<Uint8Array, IAppError>> => {
      const parsed = ReadFileBytesInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid read bytes payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await documentFileService.readFullBytes(parsed.data.filePath);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_READ_RANGE,
    async (_event, rawInput: unknown): Promise<Result<Uint8Array, IAppError>> => {
      const parsed = ReadFileRangeInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid range read payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await documentFileService.readRange(
        parsed.data.filePath,
        parsed.data.offset,
        parsed.data.length,
      );
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_LIST_RECENT,
    async (_event, limit?: unknown): Promise<Result<readonly IDocumentRecord[], IAppError>> => {
      const safeLimit = typeof limit === 'number' && limit > 0 && limit <= 100 ? limit : 20;
      return await documentRepository.listRecent(safeLimit);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_UPDATE_RECENT,
    async (_event, rawInput: unknown): Promise<Result<void, IAppError>> => {
      const parsed = UpdateRecentDocumentInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid recent update payload.',
          cause: parsed.error.flatten(),
        });
      }
      const existing = await documentRepository.getById(parsed.data.id);
      if (!existing.ok || !existing.value) {
        return ok(undefined);
      }
      await documentRepository.upsertDocument({
        ...existing.value,
        currentPage: parsed.data.currentPage,
        pageCount: parsed.data.pageCount ?? existing.value.pageCount,
        lastOpenedAt: new Date().toISOString(),
      });
      return ok(undefined);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_CONSUME_PENDING_OPEN,
    (): Result<readonly string[], IAppError> => {
      return ok(consumePendingPaths());
    },
  );

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_OPEN_DIALOG);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_OPEN_PATH);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_READ_BYTES);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_READ_RANGE);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_LIST_RECENT);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_UPDATE_RECENT);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_CONSUME_PENDING_OPEN);
  };
}
