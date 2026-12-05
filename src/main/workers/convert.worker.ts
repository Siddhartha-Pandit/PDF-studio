import type {
  CompressPdfInput,
  ConvertToPdfInput,
  ExportPdfInput,
  JobProgressPayload,
} from '@shared/contracts';
import { ConvertExportService } from '@main/services/convertExportService';

type WorkerRequest =
  | { readonly type: 'convert'; readonly jobId: string; readonly payload: ConvertToPdfInput }
  | { readonly type: 'export'; readonly jobId: string; readonly payload: ExportPdfInput }
  | { readonly type: 'compress'; readonly jobId: string; readonly payload: CompressPdfInput }
  | { readonly type: 'cancel'; readonly jobId: string };

const service = new ConvertExportService();
const cancelledJobs = new Set<string>();

const port = process.parentPort;
if (port) {
  port.on('message', (event) => {
    const msg = event.data as WorkerRequest;
    if (msg.type === 'cancel') {
      cancelledJobs.add(msg.jobId);
      return;
    }

    const emitProgress = (progress: JobProgressPayload): void => {
      port.postMessage({ type: 'progress', jobId: msg.jobId, progress });
    };
    const isCancelled = (): boolean => cancelledJobs.has(msg.jobId);

    const handleResult = (result: unknown): void => {
      cancelledJobs.delete(msg.jobId);
      port.postMessage({ type: 'result', jobId: msg.jobId, result });
    };

    if (msg.type === 'convert') {
      void service.convertToPdf(msg.payload, emitProgress, isCancelled).then(handleResult);
    } else if (msg.type === 'export') {
      void service.exportPdf(msg.payload, emitProgress, isCancelled).then(handleResult);
    } else if (msg.type === 'compress') {
      void service.compressPdf(msg.payload, emitProgress, isCancelled).then(handleResult);
    }
  });
}
