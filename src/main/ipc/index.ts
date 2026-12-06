import type { IMainContainer } from '@main/services/container';
import { registerAiIpc } from './ai.ipc';
import { registerAnnotationIpc } from './annotation.ipc';
import { registerAppIpc } from './app.ipc';
import { registerCompareIpc } from './compare.ipc';
import { registerDocumentIpc } from './document.ipc';
import { registerEditingIpc } from './editing.ipc';
import { registerExtrasIpc } from './extras.ipc';
import { registerFormsIpc } from './forms.ipc';
import { registerProIpc } from './pro.ipc';
import { registerSecurityIpc } from './security.ipc';
import { registerThemeIpc } from './theme.ipc';
import { registerWorkersIpc } from './workers.ipc';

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
    registerAiIpc(container.aiPipelineService),
    registerCompareIpc(container.pdfCompareService),
    registerEditingIpc(container.pdfEditingService),
    registerExtrasIpc({
      extrasService: container.extrasService,
      pluginHostService: container.pluginHostService,
      shippingService: container.shippingService,
    }),
    registerFormsIpc(container.pdfFormService),
    registerProIpc({
      pdfPreflightService: container.pdfPreflightService,
      pdfProToolsService: container.pdfProToolsService,
      actionWizardService: container.actionWizardService,
    }),
    registerSecurityIpc({
      signatureService: container.pdfSignatureService,
      securityService: container.pdfSecurityService,
    }),
    registerWorkersIpc({
      workerManager: container.workerManager,
      webCaptureService: container.webCaptureService,
    }),
  ];

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
