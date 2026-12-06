import { BrowserWindow, dialog, ipcMain } from 'electron';
import {
  CreateAnnotationInputSchema,
  DeleteAnnotationInputSchema,
  ExportAnnotationsInputSchema,
  IPC_CHANNELS,
  ListAnnotationsInputSchema,
  SaveAnnotatedPdfInputSchema,
  UpdateAnnotationInputSchema,
} from '@shared/contracts';
import {
  err,
  ok,
  type AnnotationExportFormat,
  type IAnnotationGeometry,
  type IAppError,
  type Result,
} from '@shared/domain';
import type { PdfAnnotationService } from '@main/services/pdfAnnotationService';

function formatExport(
  annotations: readonly IAnnotationGeometry[],
  format: AnnotationExportFormat,
): string {
  if (format === 'json') {
    return JSON.stringify(annotations, null, 2);
  }
  if (format === 'csv') {
    const header = 'page,type,color,tag,quote,comment';
    const rows = annotations.map((item) =>
      [
        item.pageNumber,
        item.type,
        item.color,
        item.tag ?? '',
        `"${item.quote.replace(/"/g, '""')}"`,
        `"${item.comment.replace(/"/g, '""')}"`,
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }
  return `# Exported Annotations\n\n${annotations
    .map(
      (item) =>
        `- **Page ${item.pageNumber} (${item.type} / ${item.color})**: "${item.quote}"${
          item.comment ? `\n  - Note: ${item.comment}` : ''
        }`,
    )
    .join('\n')}`;
}

export function registerAnnotationIpc(annotationService: PdfAnnotationService): () => void {
  ipcMain.handle(
    IPC_CHANNELS.ANNOTATION_LIST,
    async (_event, rawInput: unknown): Promise<Result<readonly IAnnotationGeometry[], IAppError>> => {
      const parsed = ListAnnotationsInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid annotation list payload.',
          cause: parsed.error.flatten(),
        });
      }
      if (parsed.data.filePath) {
        const loaded = await annotationService.loadFromPdfFile(
          parsed.data.documentId,
          parsed.data.filePath,
        );
        if (!loaded.ok) return loaded;
      }
      return await annotationService.readAnnotations(
        parsed.data.documentId,
        parsed.data.pageNumber,
      );
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.ANNOTATION_CREATE,
    async (_event, rawInput: unknown): Promise<Result<IAnnotationGeometry, IAppError>> => {
      const parsed = CreateAnnotationInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid annotation create payload.',
          cause: parsed.error.flatten(),
        });
      }
      const { documentId, filePath: _filePath, ...rest } = parsed.data;
      return await annotationService.createAnnotation(documentId, {
        ...rest,
        documentId,
      });
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.ANNOTATION_UPDATE,
    async (_event, rawInput: unknown): Promise<Result<IAnnotationGeometry, IAppError>> => {
      const parsed = UpdateAnnotationInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid annotation update payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await annotationService.updateAnnotation(
        parsed.data.documentId,
        parsed.data.annotationId,
        {
          comment: parsed.data.comment,
          color: parsed.data.color,
          tag: parsed.data.tag,
          status: parsed.data.status,
          replies: parsed.data.replies,
        },
      );
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.ANNOTATION_DELETE,
    async (_event, rawInput: unknown): Promise<Result<void, IAppError>> => {
      const parsed = DeleteAnnotationInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid annotation delete payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await annotationService.deleteAnnotation(
        parsed.data.documentId,
        parsed.data.annotationId,
      );
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.ANNOTATION_EXPORT,
    async (_event, rawInput: unknown): Promise<Result<string, IAppError>> => {
      const parsed = ExportAnnotationsInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid annotation export payload.',
          cause: parsed.error.flatten(),
        });
      }
      if (parsed.data.annotations) {
        return ok(formatExport(parsed.data.annotations, parsed.data.format));
      }
      const list = await annotationService.readAnnotations(parsed.data.documentId);
      if (!list.ok) return list;
      return ok(formatExport(list.value, parsed.data.format));
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_SAVE,
    async (_event, rawInput: unknown): Promise<Result<string, IAppError>> => {
      const parsed = SaveAnnotatedPdfInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid save payload.',
          cause: parsed.error.flatten(),
        });
      }
      return await annotationService.saveAnnotationsToFile(
        parsed.data.documentId,
        parsed.data.filePath,
        parsed.data.annotations,
        parsed.data.outputPath,
      );
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_SAVE_AS,
    async (_event, rawInput: unknown): Promise<Result<string | null, IAppError>> => {
      const parsed = SaveAnnotatedPdfInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return err({
          code: 'INVALID_PAYLOAD',
          message: 'Invalid save-as payload.',
          cause: parsed.error.flatten(),
        });
      }
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const dialogOpts = {
        title: 'Save Annotated PDF As',
        defaultPath: parsed.data.filePath,
        filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
      };
      const result = win
        ? await dialog.showSaveDialog(win, dialogOpts)
        : await dialog.showSaveDialog(dialogOpts);

      if (result.canceled || !result.filePath) {
        return ok(null);
      }

      return await annotationService.saveAnnotationsToFile(
        parsed.data.documentId,
        parsed.data.filePath,
        parsed.data.annotations,
        result.filePath,
      );
    },
  );

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.ANNOTATION_LIST);
    ipcMain.removeHandler(IPC_CHANNELS.ANNOTATION_CREATE);
    ipcMain.removeHandler(IPC_CHANNELS.ANNOTATION_UPDATE);
    ipcMain.removeHandler(IPC_CHANNELS.ANNOTATION_DELETE);
    ipcMain.removeHandler(IPC_CHANNELS.ANNOTATION_EXPORT);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_SAVE);
    ipcMain.removeHandler(IPC_CHANNELS.DOCUMENT_SAVE_AS);
  };
}
