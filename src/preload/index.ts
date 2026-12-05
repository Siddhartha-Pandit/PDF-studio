import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  IPC_CHANNELS,
  type IPdfStudioApi,
  type ThemeStatePayload,
} from '@shared/contracts';
import type { ThemePreference } from '@shared/domain';

const pdfStudioApi: IPdfStudioApi = {
  theme: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.THEME_GET),
    set: (preference: ThemePreference) =>
      ipcRenderer.invoke(IPC_CHANNELS.THEME_SET, { preference }),
    onChanged: (listener) => {
      const handler = (_event: IpcRendererEvent, state: ThemeStatePayload): void => {
        listener(state);
      };
      ipcRenderer.on(IPC_CHANNELS.THEME_CHANGED, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.THEME_CHANGED, handler);
      };
    },
  },
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  },
};

contextBridge.exposeInMainWorld('pdfStudio', pdfStudioApi);
