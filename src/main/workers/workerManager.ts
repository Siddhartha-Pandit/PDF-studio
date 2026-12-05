import { join } from 'node:path';
import { utilityProcess, type UtilityProcess } from 'electron';
import type { JobProgressPayload } from '@shared/contracts';
import { err, type IAppError, type Result } from '@shared/domain';

interface IActiveWorkerJob {
  readonly proc: UtilityProcess;
  readonly cancel: () => void;
}

/**
 * Supervises Electron utilityProcess workers for OCR, convert, export, and compress.
 */
export class WorkerManager {
  private readonly jobs = new Map<string, IActiveWorkerJob>();

  public runInUtilityWorker<TResult>(params: {
    readonly workerFile: 'ocrWorker.js' | 'convertWorker.js';
    readonly jobId: string;
    readonly message: Record<string, unknown>;
    readonly onProgress: (progress: JobProgressPayload) => void;
  }): Promise<Result<TResult, IAppError>> {
    return new Promise((resolve) => {
      const workerPath = join(__dirname, 'workers', params.workerFile);
      const child = utilityProcess.fork(workerPath);
      let settled = false;

      const finish = (res: Result<TResult, IAppError>): void => {
        if (settled) return;
        settled = true;
        this.jobs.delete(params.jobId);
        if (!child.kill()) {
          // Process already exited.
        }
        resolve(res);
      };

      this.jobs.set(params.jobId, {
        proc: child,
        cancel: () => {
          child.postMessage({ type: 'cancel', jobId: params.jobId });
          finish(err({ code: 'JOB_CANCELLED', message: 'Job cancelled by user.' }));
        },
      });

      child.on('message', (msg: {
        readonly type?: string;
        readonly progress?: JobProgressPayload;
        readonly result?: Result<TResult, IAppError>;
      }) => {
        if (msg.type === 'progress' && msg.progress) {
          params.onProgress(msg.progress);
          return;
        }
        if (msg.type === 'result' && msg.result) {
          finish(msg.result);
        }
      });

      child.on('exit', (code) => {
        if (!settled) {
          finish(
            err({
              code: 'WORKER_EXITED',
              message: `Worker exited unexpectedly (code ${code}).`,
            }),
          );
        }
      });

      child.postMessage(params.message);
    });
  }

  public cancelJob(jobId: string): boolean {
    const active = this.jobs.get(jobId);
    if (!active) {
      return false;
    }
    active.cancel();
    return true;
  }

  public shutdownAll(): void {
    for (const [id, active] of this.jobs.entries()) {
      active.proc.kill();
      this.jobs.delete(id);
    }
  }
}
