import { app, ipcMain } from 'electron';
import { IPC_CHANNELS, type AppInfoPayload } from '@shared/contracts';
import { ok, type IAppError, type Result } from '@shared/domain';

export function registerAppIpc(): () => void {
  ipcMain.handle(
    IPC_CHANNELS.APP_GET_INFO,
    (): Result<AppInfoPayload, IAppError> => {
      return ok({
        name: app.getName(),
        version: app.getVersion(),
        platform: process.platform,
      });
    },
  );

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.APP_GET_INFO);
  };
}
