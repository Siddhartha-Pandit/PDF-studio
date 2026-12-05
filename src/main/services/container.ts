import { app } from 'electron';
import type { IDocumentRepository, ISettingsStore } from '@shared/domain';
import { FileDocumentRepository } from '@main/db/documentRepository';
import { DocumentFileService } from './documentFileService';
import { PdfAnnotationService } from './pdfAnnotationService';
import { PdfEditingService } from './pdfEditingService';
import { JsonSettingsStore } from './settingsStore';
import { ThemeService } from './themeService';

export interface IMainContainer {
  readonly settingsStore: ISettingsStore;
  readonly themeService: ThemeService;
  readonly documentRepository: IDocumentRepository;
  readonly documentFileService: DocumentFileService;
  readonly pdfAnnotationService: PdfAnnotationService;
  readonly pdfEditingService: PdfEditingService;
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
  const pdfEditingService = new PdfEditingService();

  return {
    settingsStore,
    themeService,
    documentRepository,
    documentFileService,
    pdfAnnotationService,
    pdfEditingService,
  };
}
