import type { JobProgressPayload, RunOcrInput } from '@shared/contracts';
import { OcrJobService } from '@main/services/ocrService';

type WorkerRequest =
  | { readonly type: 'run'; readonly jobId: string; readonly payload: RunOcrInput }
  | { readonly type: 'cancel'; readonly jobId: string };

const ocrService = new OcrJobService();
const cancelledJobs = new Set<string>();

const port = process.parentPort;
if (port) {
  port.on('message', (event) => {
    const msg = event.data as WorkerRequest;
    if (msg.type === 'cancel') {
      cancelledJobs.add(msg.jobId);
      return;
    }

    if (msg.type === 'run') {
      void ocrService
        .runOcrJob(
          msg.payload,
          (progress: JobProgressPayload) => {
            port.postMessage({ type: 'progress', jobId: msg.jobId, progress });
          },
          () => cancelledJobs.has(msg.jobId),
        )
        .then((result) => {
          cancelledJobs.delete(msg.jobId);
          port.postMessage({ type: 'result', jobId: msg.jobId, result });
        });
    }
  });
}
