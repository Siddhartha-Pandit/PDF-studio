import { useCallback, useEffect, useRef, useState } from 'react';
import type { IAppError, Result } from '@shared/domain';

export interface IWorkerJobState {
  readonly running: boolean;
  readonly percent: number;
  readonly message: string;
  readonly error: string | null;
}

export function useWorkerJob() {
  const [state, setState] = useState<IWorkerJobState>({
    running: false,
    percent: 0,
    message: '',
    error: null,
  });
  const activeJobIdRef = useRef<string | null>(null);

  useEffect(() => {
    const bridge = window.pdfStudio?.worker;
    if (!bridge) return;
    return bridge.onProgress((progress) => {
      if (progress.jobId === activeJobIdRef.current) {
        setState((prev) => ({
          ...prev,
          percent: progress.percent,
          message: progress.message ?? progress.stage,
        }));
      }
    });
  }, []);

  const run = useCallback(
    async <T,>(
      initialMessage: string,
      executor: (jobId: string) => Promise<Result<T, IAppError>>,
    ): Promise<Result<T, IAppError> | null> => {
      const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeJobIdRef.current = jobId;
      setState({ running: true, percent: 5, message: initialMessage, error: null });

      const result = await executor(jobId);
      if (activeJobIdRef.current !== jobId) {
        return null;
      }
      activeJobIdRef.current = null;
      setState((prev) => ({
        ...prev,
        running: false,
        percent: result.ok ? 100 : prev.percent,
        error: result.ok ? null : result.error.message,
      }));
      return result;
    },
    [],
  );

  const cancel = useCallback(async (): Promise<void> => {
    const jobId = activeJobIdRef.current;
    activeJobIdRef.current = null;
    setState((prev) => ({ ...prev, running: false, message: 'Cancelled' }));
    if (jobId && window.pdfStudio?.worker) {
      await window.pdfStudio.worker.cancelJob(jobId);
    }
  }, []);

  return {
    ...state,
    run,
    cancel,
  };
}
