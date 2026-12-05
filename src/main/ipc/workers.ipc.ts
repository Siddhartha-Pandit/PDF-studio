import { BrowserWindow, dialog, ipcMain } from 'electron';
import {
  CancelJobInputSchema,
  CompressPdfInputSchema,
  ConvertToPdfInputSchema,
  ExportPdfInputSchema,
  IPC_CHANNELS,
  RunOcrInputSchema,
  WebCaptureInputSchema,
  type CompressResultPayload,
  type JobProgressPayload,
  type OcrSummaryPayload,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import type { WebCaptureService } from '@main/services/webCaptureService';
import type { WorkerManager } from '@main/workers/workerManager';

function broadcastProgress(progress: JobProgressPayload): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.WORKER_PROGRESS, progress);
    }
  }
}

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid worker payload.',
    cause,
  });
}

const EXPORT_EXTENSION_MAP: Record<string, { name: string; ext: string }> = {
  docx: { name: 'Word Document', ext: 'docx' },
  xlsx: { name: 'Excel Workbook', ext: 'xlsx' },
  pptx: { name: 'PowerPoint Presentation', ext: 'pptx' },
  html: { name: 'HTML5 Document', ext: 'html' },
  png: { name: 'PNG Image', ext: 'png' },
  jpeg: { name: 'JPEG Image', ext: 'jpg' },
  txt: { name: 'Plain Text', ext: 'txt' },
  markdown: { name: 'Markdown', ext: 'md' },
};

export interface IWorkersIpcDeps {
  readonly workerManager: WorkerManager;
  readonly webCaptureService: WebCaptureService;
}

export function registerWorkersIpc({
  workerManager,
  webCaptureService,
}: IWorkersIpcDeps): () => void {
  const cancelledCaptureJobs = new Set<string>();

  ipcMain.handle(
    IPC_CHANNELS.WORKER_OCR,
    async (_event, raw: unknown): Promise<Result<OcrSummaryPayload, IAppError>> => {
      const parsed = RunOcrInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      return await workerManager.runInUtilityWorker<OcrSummaryPayload>({
        workerFile: 'ocrWorker.js',
        jobId: parsed.data.jobId,
        message: { type: 'run', jobId: parsed.data.jobId, payload: parsed.data },
        onProgress: broadcastProgress,
      });
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_CONVERT,
    async (_event, raw: unknown): Promise<Result<string, IAppError>> => {
      const parsed = ConvertToPdfInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      return await workerManager.runInUtilityWorker<string>({
        workerFile: 'convertWorker.js',
        jobId: parsed.data.jobId,
        message: { type: 'convert', jobId: parsed.data.jobId, payload: parsed.data },
        onProgress: broadcastProgress,
      });
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_EXPORT,
    async (_event, raw: unknown): Promise<Result<string, IAppError>> => {
      const parsed = ExportPdfInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      return await workerManager.runInUtilityWorker<string>({
        workerFile: 'convertWorker.js',
        jobId: parsed.data.jobId,
        message: { type: 'export', jobId: parsed.data.jobId, payload: parsed.data },
        onProgress: broadcastProgress,
      });
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_COMPRESS,
    async (_event, raw: unknown): Promise<Result<CompressResultPayload, IAppError>> => {
      const parsed = CompressPdfInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      return await workerManager.runInUtilityWorker<CompressResultPayload>({
        workerFile: 'convertWorker.js',
        jobId: parsed.data.jobId,
        message: { type: 'compress', jobId: parsed.data.jobId, payload: parsed.data },
        onProgress: broadcastProgress,
      });
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_WEB_CAPTURE,
    async (_event, raw: unknown): Promise<Result<string, IAppError>> => {
      const parsed = WebCaptureInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      const jobId = parsed.data.jobId;
      const result = await webCaptureService.captureToPdf(
        parsed.data,
        broadcastProgress,
        () => cancelledCaptureJobs.has(jobId),
      );
      cancelledCaptureJobs.delete(jobId);
      return result;
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_CANCEL,
    (_event, raw: unknown): Result<void, IAppError> => {
      const parsed = CancelJobInputSchema.safeParse(raw);
      if (!parsed.success) return invalidPayload(parsed.error.flatten());
      const { jobId } = parsed.data;
      workerManager.cancelJob(jobId);
      cancelledCaptureJobs.add(jobId);
      webCaptureService.cancel(jobId);
      return ok(undefined);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_PICK_CONVERT_SOURCE,
    async (): Promise<Result<string | null, IAppError>> => {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const opts = {
        title: 'Select File to Convert to PDF',
        filters: [
          {
            name: 'Supported Files',
            extensions: ['docx', 'xlsx', 'pptx', 'html', 'htm', 'md', 'txt', 'png', 'jpg', 'jpeg'],
          },
        ],
        properties: ['openFile'] as ('openFile')[],
      };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (res.canceled || res.filePaths.length === 0) return ok(null);
      return ok(res.filePaths[0] ?? null);
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKER_PICK_EXPORT_PATH,
    async (
      _event,
      formatRaw: unknown,
      stemRaw?: unknown,
    ): Promise<Result<string | null, IAppError>> => {
      const format = typeof formatRaw === 'string' ? formatRaw : 'docx';
      const meta = EXPORT_EXTENSION_MAP[format] ?? { name: 'File', ext: 'bin' };
      const stem = typeof stemRaw === 'string' && stemRaw ? stemRaw : 'exported_document';
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const opts = {
        title: `Export as ${meta.name}`,
        defaultPath: `${stem}.${meta.ext}`,
        filters: [{ name: meta.name, extensions: [meta.ext] }],
      };
      const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
      if (res.canceled || !res.filePath) return ok(null);
      return ok(res.filePath);
    },
  );

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_OCR);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_CONVERT);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_EXPORT);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_COMPRESS);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_WEB_CAPTURE);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_CANCEL);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_PICK_CONVERT_SOURCE);
    ipcMain.removeHandler(IPC_CHANNELS.WORKER_PICK_EXPORT_PATH);
  };
}
