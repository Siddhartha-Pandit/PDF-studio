import { BrowserWindow, dialog, ipcMain } from 'electron';
import { CompareDocumentsInputSchema, IPC_CHANNELS } from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import type { PdfCompareService } from '@main/services/pdfCompareService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid compare payload.',
    cause,
  });
}

export function registerCompareIpc(compareService: PdfCompareService): () => void {
  ipcMain.handle(IPC_CHANNELS.COMPARE_RUN, async (_event, raw: unknown) => {
    const parsed = CompareDocumentsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await compareService.compareDocuments(
      parsed.data.leftPath,
      parsed.data.rightPath,
      parsed.data.mode,
    );
  });

  ipcMain.handle(IPC_CHANNELS.COMPARE_PICK_PDF, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = win
      ? await dialog.showOpenDialog(win, {
          title: 'Select PDF Document to Compare',
          filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
          properties: ['openFile'],
        })
      : await dialog.showOpenDialog({
          title: 'Select PDF Document to Compare',
          filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
          properties: ['openFile'],
        });
    if (result.canceled || result.filePaths.length === 0) {
      return ok(null);
    }
    return ok(result.filePaths[0] ?? null);
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.COMPARE_RUN);
    ipcMain.removeHandler(IPC_CHANNELS.COMPARE_PICK_PDF);
  };
}
