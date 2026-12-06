import { app } from 'electron';
import type { AiProviderRegistry, IDocumentRepository, ISettingsStore } from '@shared/domain';
import { FileDocumentRepository } from '@main/db/documentRepository';
import { WorkerManager } from '@main/workers/workerManager';
import { AiPipelineService } from './aiPipelineService';
import { createDefaultAiProviderRegistry } from './aiProviders';
import { DocumentFileService } from './documentFileService';
import { LocalEmbeddingStore } from './localEmbeddingStore';
import { PdfAnnotationService } from './pdfAnnotationService';
import { PdfCompareService } from './pdfCompareService';
import { PdfEditingService } from './pdfEditingService';
import { PdfFormService } from './pdfFormService';
import { PdfSecurityService } from './pdfSecurityService';
import { PdfSignatureService } from './pdfSignatureService';
import { JsonSettingsStore } from './settingsStore';
import { ThemeService } from './themeService';
import { WebCaptureService } from './webCaptureService';

export interface IMainContainer {
  readonly settingsStore: ISettingsStore;
  readonly themeService: ThemeService;
  readonly documentRepository: IDocumentRepository;
  readonly documentFileService: DocumentFileService;
  readonly pdfAnnotationService: PdfAnnotationService;
  readonly pdfCompareService: PdfCompareService;
  readonly pdfEditingService: PdfEditingService;
  readonly pdfFormService: PdfFormService;
  readonly pdfSignatureService: PdfSignatureService;
  readonly pdfSecurityService: PdfSecurityService;
  readonly workerManager: WorkerManager;
  readonly webCaptureService: WebCaptureService;
  readonly embeddingStore: LocalEmbeddingStore;
  readonly aiProviderRegistry: AiProviderRegistry;
  readonly aiPipelineService: AiPipelineService;
}

/**
 * Main-process composition root (CLAUDE.md section 5).
 */
export function createMainContainer(): IMainContainer {
  const userDataDir = app.getPath('userData');
  const settingsStore = new JsonSettingsStore(userDataDir);
  const themeService = new ThemeService(settingsStore);
  const documentRepository = new FileDocumentRepository(userDataDir);
  const documentFileService = new DocumentFileService();
  const pdfAnnotationService = new PdfAnnotationService();
  const pdfCompareService = new PdfCompareService();
  const pdfEditingService = new PdfEditingService();
  const pdfFormService = new PdfFormService();
  const pdfSignatureService = new PdfSignatureService();
  const pdfSecurityService = new PdfSecurityService();
  const workerManager = new WorkerManager();
  const webCaptureService = new WebCaptureService();
  const embeddingStore = new LocalEmbeddingStore(userDataDir);
  const aiProviderRegistry = createDefaultAiProviderRegistry();
  const aiPipelineService = new AiPipelineService(embeddingStore, aiProviderRegistry);

  return {
    settingsStore,
    themeService,
    documentRepository,
    documentFileService,
    pdfAnnotationService,
    pdfCompareService,
    pdfEditingService,
    pdfFormService,
    pdfSignatureService,
    pdfSecurityService,
    workerManager,
    webCaptureService,
    embeddingStore,
    aiProviderRegistry,
    aiPipelineService,
  };
}
