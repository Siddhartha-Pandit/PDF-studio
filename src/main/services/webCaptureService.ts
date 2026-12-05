import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { BrowserWindow } from 'electron';
import type { JobProgressPayload, WebCaptureInput } from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';

function isAllowedCaptureUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'file:'
    );
  } catch {
    return false;
  }
}

/**
 * Captures live URLs or local HTML files to PDF via a sandboxed hidden BrowserWindow.
 */
export class WebCaptureService {
  private readonly activeWindows = new Map<string, BrowserWindow>();

  public async captureToPdf(
    input: WebCaptureInput,
    onProgress: (progress: JobProgressPayload) => void,
    isCancelled: () => boolean,
  ): Promise<Result<string, IAppError>> {
    if (!isAllowedCaptureUrl(input.url)) {
      return err({
        code: 'INVALID_CAPTURE_URL',
        message: 'Only http://, https://, and file:// URLs are allowed.',
      });
    }

    let win: BrowserWindow | null = null;
    try {
      onProgress({
        jobId: input.jobId,
        stage: 'load',
        percent: 20,
        message: `Loading ${input.url}...`,
      });

      win = new BrowserWindow({
        show: false,
        width: 1280,
        height: 900,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
      this.activeWindows.set(input.jobId, win);

      await win.loadURL(input.url);

      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'Web capture cancelled.' });
      }

      onProgress({
        jobId: input.jobId,
        stage: 'print',
        percent: 70,
        message: 'Printing page to PDF...',
      });

      const pdfBuffer = await win.webContents.printToPDF({
        printBackground: input.includeBackground,
        landscape: input.landscape,
      });

      const targetPath = resolve(input.outputPath);
      await mkdir(dirname(targetPath), { recursive: true });
      const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tempPath, pdfBuffer);
      await rename(tempPath, targetPath);

      onProgress({
        jobId: input.jobId,
        stage: 'done',
        percent: 100,
        message: 'Web capture complete.',
      });

      return ok(targetPath);
    } catch (cause) {
      if (isCancelled()) {
        return err({ code: 'JOB_CANCELLED', message: 'Web capture cancelled.' });
      }
      return err({
        code: 'WEB_CAPTURE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to capture web page.',
        cause,
      });
    } finally {
      this.activeWindows.delete(input.jobId);
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    }
  }

  public cancel(jobId: string): void {
    const win = this.activeWindows.get(jobId);
    if (win && !win.isDestroyed()) {
      win.destroy();
    }
    this.activeWindows.delete(jobId);
  }
}
