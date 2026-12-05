import type { IMainContainer } from '@main/services/container';
import { registerAppIpc } from './app.ipc';
import { registerThemeIpc } from './theme.ipc';

export function registerAllIpc(container: IMainContainer): () => void {
  const cleanups = [
    registerThemeIpc(container.themeService),
    registerAppIpc(),
  ];

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
