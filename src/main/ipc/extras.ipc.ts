import { ipcMain } from 'electron';
import {
  CheckUpdatesInputSchema,
  CreateVersionSnapshotInputSchema,
  ExportCitationInputSchema,
  IPC_CHANNELS,
  ListFlashcardsInputSchema,
  ListVersionsInputSchema,
  LookupTermInputSchema,
  MathOcrInputSchema,
  RestoreVersionSnapshotInputSchema,
  SaveFlashcardsInputSchema,
  TableToCsvInputSchema,
  TogglePluginInputSchema,
} from '@shared/contracts';
import { err, type IAppError, type Result } from '@shared/domain';
import type { PdfExtrasService } from '@main/services/pdfExtrasService';
import type { PluginHostService } from '@main/services/pluginHostService';
import type { ShippingService } from '@main/services/shippingService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid extras or plugin payload.',
    cause,
  });
}

export interface IExtrasIpcDeps {
  readonly extrasService: PdfExtrasService;
  readonly pluginHostService: PluginHostService;
  readonly shippingService: ShippingService;
}

export function registerExtrasIpc(deps: IExtrasIpcDeps): () => void {
  ipcMain.handle(IPC_CHANNELS.EXTRAS_LOOKUP, async (_event, raw: unknown) => {
    const parsed = LookupTermInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.lookupTerm(parsed.data.term);
  });

  ipcMain.handle(IPC_CHANNELS.EXTRAS_EXPORT_CITATION, async (_event, raw: unknown) => {
    const parsed = ExportCitationInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.exportCitation(parsed.data.filePath, parsed.data.format);
  });

  ipcMain.handle(IPC_CHANNELS.EXTRAS_TABLE_TO_CSV, async (_event, raw: unknown) => {
    const parsed = TableToCsvInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.extractTableToCsv(
      parsed.data.filePath,
      parsed.data.pageNumber,
    );
  });

  ipcMain.handle(IPC_CHANNELS.EXTRAS_MATH_OCR, async (_event, raw: unknown) => {
    const parsed = MathOcrInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.mathOcrToLatex(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.EXTRAS_LIST_FLASHCARDS, (_event, raw: unknown) => {
    const parsed = ListFlashcardsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return deps.extrasService.listFlashcards(parsed.data.documentId);
  });

  ipcMain.handle(IPC_CHANNELS.EXTRAS_SAVE_FLASHCARDS, (_event, raw: unknown) => {
    const parsed = SaveFlashcardsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return deps.extrasService.saveFlashcards(parsed.data.documentId, parsed.data.cards);
  });

  ipcMain.handle(IPC_CHANNELS.LIBRARY_LIST_VERSIONS, async (_event, raw: unknown) => {
    const parsed = ListVersionsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.listVersions(parsed.data.documentId);
  });

  ipcMain.handle(IPC_CHANNELS.LIBRARY_CREATE_VERSION, async (_event, raw: unknown) => {
    const parsed = CreateVersionSnapshotInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.createVersionSnapshot(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.LIBRARY_RESTORE_VERSION, async (_event, raw: unknown) => {
    const parsed = RestoreVersionSnapshotInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.extrasService.restoreVersionSnapshot(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.PLUGINS_LIST, async () => {
    return await deps.pluginHostService.listManifests();
  });

  ipcMain.handle(IPC_CHANNELS.PLUGINS_TOGGLE, async (_event, raw: unknown) => {
    const parsed = TogglePluginInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.pluginHostService.togglePlugin(parsed.data.pluginId, parsed.data.enabled);
  });

  ipcMain.handle(IPC_CHANNELS.APP_CHECK_UPDATES, async (_event, raw: unknown) => {
    const parsed = CheckUpdatesInputSchema.safeParse(raw ?? {});
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.shippingService.checkForUpdates(parsed.data.feedUrl);
  });

  ipcMain.handle(IPC_CHANNELS.APP_GET_DIAGNOSTICS, () => {
    return deps.shippingService.getDiagnostics();
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_LOOKUP);
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_EXPORT_CITATION);
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_TABLE_TO_CSV);
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_MATH_OCR);
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_LIST_FLASHCARDS);
    ipcMain.removeHandler(IPC_CHANNELS.EXTRAS_SAVE_FLASHCARDS);
    ipcMain.removeHandler(IPC_CHANNELS.LIBRARY_LIST_VERSIONS);
    ipcMain.removeHandler(IPC_CHANNELS.LIBRARY_CREATE_VERSION);
    ipcMain.removeHandler(IPC_CHANNELS.LIBRARY_RESTORE_VERSION);
    ipcMain.removeHandler(IPC_CHANNELS.PLUGINS_LIST);
    ipcMain.removeHandler(IPC_CHANNELS.PLUGINS_TOGGLE);
    ipcMain.removeHandler(IPC_CHANNELS.APP_CHECK_UPDATES);
    ipcMain.removeHandler(IPC_CHANNELS.APP_GET_DIAGNOSTICS);
  };
}
