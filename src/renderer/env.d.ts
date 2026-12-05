/// <reference types="vite/client" />
import type { IPdfStudioApi } from '@shared/contracts';

declare global {
  interface Window {
    readonly pdfStudio?: IPdfStudioApi;
  }
}

export {};
