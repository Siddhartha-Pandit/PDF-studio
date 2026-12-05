import type { IMainContainer } from '@main/services/container';
import { registerAnnotationIpc } from './annotation.ipc';
import { registerAppIpc } from './app.ipc';
import { registerDocumentIpc } from './document.ipc';
import { registerThemeIpc } from './theme.ipc';

export function registerAllIpc(
  container: IMainContainer,
  consumePendingPaths: () => readonly string[],
): () => void {
  const cleanups = [
    registerThemeIpc(container.themeService),
    registerAppIpc(),
    registerDocumentIpc({
      documentFileService: container.documentFileService,
      documentRepository: container.documentRepository,
      consumePendingPaths,
    }),
    registerAnnotationIpc(container.pdfAnnotationService),
  ];

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
