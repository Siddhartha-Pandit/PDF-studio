import { ipcMain } from 'electron';
import {
  AccessibilityAuditInputSchema,
  AccessibilityFixInputSchema,
  IPC_CHANNELS,
  PreflightInputSchema,
  PrintExportPressInputSchema,
  PrintInspectInputSchema,
  RunAutomationInputSchema,
} from '@shared/contracts';
import { err, type IAppError, type Result } from '@shared/domain';
import type { ActionWizardService } from '@main/services/actionWizardService';
import type { PdfPreflightService } from '@main/services/pdfPreflightService';
import type { PdfProToolsService } from '@main/services/pdfProToolsService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid Pro tool payload.',
    cause,
  });
}

export interface IProIpcDeps {
  readonly pdfPreflightService: PdfPreflightService;
  readonly pdfProToolsService: PdfProToolsService;
  readonly actionWizardService: ActionWizardService;
}

export function registerProIpc(deps: IProIpcDeps): () => void {
  ipcMain.handle(IPC_CHANNELS.PREFLIGHT_VALIDATE, async (_event, raw: unknown) => {
    const parsed = PreflightInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfPreflightService.validate(parsed.data.filePath, parsed.data.standard);
  });

  ipcMain.handle(IPC_CHANNELS.PREFLIGHT_AUTOFIX, async (_event, raw: unknown) => {
    const parsed = PreflightInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfPreflightService.autoFixFile(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.ACCESSIBILITY_AUDIT, async (_event, raw: unknown) => {
    const parsed = AccessibilityAuditInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfProToolsService.auditAccessibility(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.ACCESSIBILITY_FIX, async (_event, raw: unknown) => {
    const parsed = AccessibilityFixInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfProToolsService.fixAccessibility(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.PRINT_INSPECT, async (_event, raw: unknown) => {
    const parsed = PrintInspectInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfProToolsService.inspectPrint(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.PRINT_EXPORT_PRESS, async (_event, raw: unknown) => {
    const parsed = PrintExportPressInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pdfProToolsService.exportPressPdf(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_RUN, async (_event, raw: unknown) => {
    const parsed = RunAutomationInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.actionWizardService.runSequence(parsed.data);
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.PREFLIGHT_VALIDATE);
    ipcMain.removeHandler(IPC_CHANNELS.PREFLIGHT_AUTOFIX);
    ipcMain.removeHandler(IPC_CHANNELS.ACCESSIBILITY_AUDIT);
    ipcMain.removeHandler(IPC_CHANNELS.ACCESSIBILITY_FIX);
    ipcMain.removeHandler(IPC_CHANNELS.PRINT_INSPECT);
    ipcMain.removeHandler(IPC_CHANNELS.PRINT_EXPORT_PRESS);
    ipcMain.removeHandler(IPC_CHANNELS.AUTOMATION_RUN);
  };
}
