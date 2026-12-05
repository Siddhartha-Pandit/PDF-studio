import { BrowserWindow, dialog, ipcMain } from 'electron';
import {
  AddLinkInputSchema,
  ApplyBackgroundInputSchema,
  ApplyHeaderFooterInputSchema,
  ApplyWatermarkInputSchema,
  EditTextInputSchema,
  ExtractPagesInputSchema,
  IPC_CHANNELS,
  InsertImageInputSchema,
  MergeDocumentsInputSchema,
  OrganizePagesInputSchema,
  SetCropBoxInputSchema,
  SplitDocumentInputSchema,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import type { PdfEditingService } from '@main/services/pdfEditingService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid editing payload.',
    cause,
  });
}

export function registerEditingIpc(editingService: PdfEditingService): () => void {
  ipcMain.handle(IPC_CHANNELS.EDIT_TEXT, async (_event, raw: unknown) => {
    const parsed = EditTextInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.editText(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_INSERT_IMAGE, async (_event, raw: unknown) => {
    const parsed = InsertImageInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.insertImage(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_ADD_LINK, async (_event, raw: unknown) => {
    const parsed = AddLinkInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.addLink(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_SET_CROP, async (_event, raw: unknown) => {
    const parsed = SetCropBoxInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.setCropBox(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_WATERMARK, async (_event, raw: unknown) => {
    const parsed = ApplyWatermarkInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.applyWatermark(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_HEADER_FOOTER, async (_event, raw: unknown) => {
    const parsed = ApplyHeaderFooterInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.applyHeaderFooter(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EDIT_BACKGROUND, async (_event, raw: unknown) => {
    const parsed = ApplyBackgroundInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.applyBackground(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.ORGANIZE_PAGES, async (_event, raw: unknown) => {
    const parsed = OrganizePagesInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.organizePages(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.ORGANIZE_MERGE, async (_event, raw: unknown) => {
    const parsed = MergeDocumentsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.mergeDocuments(parsed.data.sourcePaths, parsed.data.outputPath);
  });

  ipcMain.handle(IPC_CHANNELS.ORGANIZE_SPLIT, async (_event, raw: unknown) => {
    const parsed = SplitDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.splitDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.ORGANIZE_EXTRACT, async (_event, raw: unknown) => {
    const parsed = ExtractPagesInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await editingService.extractPages(parsed.data);
  });

  ipcMain.handle(
    IPC_CHANNELS.EDIT_PICK_IMAGE,
    async (): Promise<Result<string | null, IAppError>> => {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const opts = {
        title: 'Select Image to Insert',
        filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }],
        properties: ['openFile'] as ('openFile')[],
      };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (res.canceled || res.filePaths.length === 0) return ok(null);
      return ok(res.filePaths[0] ?? null);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.EDIT_PICK_SAVE_PDF,
    async (_event, defaultName?: unknown): Promise<Result<string | null, IAppError>> => {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const opts = {
        title: 'Save PDF Output',
        defaultPath: typeof defaultName === 'string' ? defaultName : 'output.pdf',
        filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
      };
      const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
      if (res.canceled || !res.filePath) return ok(null);
      return ok(res.filePath);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.EDIT_PICK_DIRECTORY,
    async (): Promise<Result<string | null, IAppError>> => {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const opts = {
        title: 'Select Output Folder',
        properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[],
      };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (res.canceled || res.filePaths.length === 0) return ok(null);
      return ok(res.filePaths[0] ?? null);
    },
  );

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_TEXT);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_INSERT_IMAGE);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_ADD_LINK);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_SET_CROP);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_WATERMARK);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_HEADER_FOOTER);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_BACKGROUND);
    ipcMain.removeHandler(IPC_CHANNELS.ORGANIZE_PAGES);
    ipcMain.removeHandler(IPC_CHANNELS.ORGANIZE_MERGE);
    ipcMain.removeHandler(IPC_CHANNELS.ORGANIZE_SPLIT);
    ipcMain.removeHandler(IPC_CHANNELS.ORGANIZE_EXTRACT);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_PICK_IMAGE);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_PICK_SAVE_PDF);
    ipcMain.removeHandler(IPC_CHANNELS.EDIT_PICK_DIRECTORY);
  };
}
