import { BrowserWindow, ipcMain } from 'electron';
import { IPC_CHANNELS, SetThemeInputSchema, type ThemeStatePayload } from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import type { ThemeService } from '@main/services/themeService';

export function registerThemeIpc(themeService: ThemeService): () => void {
  ipcMain.handle(
    IPC_CHANNELS.THEME_GET,
    (): Result<ThemeStatePayload, IAppError> => {
      return ok(themeService.getState());
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.THEME_SET,
    async (_event, rawInput: unknown): Promise<Result<ThemeStatePayload, IAppError>> => {
      const parsed = SetThemeInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid theme preference payload.',
          cause: parsed.error.flatten(),
        });
      }

      const nextState = await themeService.setPreference(parsed.data.preference);
      broadcastThemeChange(nextState);
      return ok(nextState);
    },
  );

  const unsubscribeNative = themeService.onNativeThemeUpdated((state) => {
    broadcastThemeChange(state);
  });

  return () => {
    unsubscribeNative();
    ipcMain.removeHandler(IPC_CHANNELS.THEME_GET);
    ipcMain.removeHandler(IPC_CHANNELS.THEME_SET);
  };
}

function broadcastThemeChange(state: ThemeStatePayload): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.THEME_CHANGED, state);
    }
  }
}
