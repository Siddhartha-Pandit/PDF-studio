import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import {
  IPC_CHANNELS,
  type IPdfStudioApi,
  type JobProgressPayload,
  type ThemeStatePayload,
} from '@shared/contracts';
import type {
  AnnotationExportFormat,
  IAnnotationGeometry,
  ThemePreference,
} from '@shared/domain';

const pdfStudioApi: IPdfStudioApi = {
  theme: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.THEME_GET),
    set: (preference: ThemePreference) =>
      ipcRenderer.invoke(IPC_CHANNELS.THEME_SET, { preference }),
    onChanged: (listener) => {
      const handler = (_event: IpcRendererEvent, state: ThemeStatePayload): void => {
        listener(state);
      };
      ipcRenderer.on(IPC_CHANNELS.THEME_CHANGED, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.THEME_CHANGED, handler);
      };
    },
  },
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  },
  document: {
    openDialog: () => ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_OPEN_DIALOG),
    openPath: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_OPEN_PATH, { filePath }),
    readBytes: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_READ_BYTES, { filePath }),
    readRange: (filePath: string, offset: number, length: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_READ_RANGE, { filePath, offset, length }),
    listRecent: (limit?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_LIST_RECENT, limit),
    updateRecentPage: (id: string, currentPage: number, pageCount?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_UPDATE_RECENT, {
        id,
        currentPage,
        pageCount,
      }),
    consumePendingOpen: () => ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_CONSUME_PENDING_OPEN),
    onOpenedFromOs: (listener) => {
      const handler = (_event: IpcRendererEvent, filePath: string): void => {
        listener(filePath);
      };
      ipcRenderer.on(IPC_CHANNELS.DOCUMENT_OPENED_FROM_OS, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.DOCUMENT_OPENED_FROM_OS, handler);
      };
    },
    getPathForFile: (file: File) => {
      try {
        return webUtils.getPathForFile(file) || null;
      } catch {
        return null;
      }
    },
    saveAnnotations: (documentId, filePath, annotations) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_SAVE, {
        documentId,
        filePath,
        annotations,
      }),
    saveAnnotationsAs: (documentId, filePath, annotations) =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_SAVE_AS, {
        documentId,
        filePath,
        annotations,
      }),
  },
  annotation: {
    list: (documentId: string, filePath?: string, pageNumber?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.ANNOTATION_LIST, {
        documentId,
        filePath,
        pageNumber,
      }),
    create: (input: Omit<IAnnotationGeometry, 'id' | 'createdAt'> & { readonly filePath?: string }) =>
      ipcRenderer.invoke(IPC_CHANNELS.ANNOTATION_CREATE, input),
    update: (documentId, annotationId, patch) =>
      ipcRenderer.invoke(IPC_CHANNELS.ANNOTATION_UPDATE, {
        documentId,
        annotationId,
        ...patch,
      }),
    delete: (documentId, annotationId) =>
      ipcRenderer.invoke(IPC_CHANNELS.ANNOTATION_DELETE, {
        documentId,
        annotationId,
      }),
    exportText: (
      documentId: string,
      format: AnnotationExportFormat,
      annotations?: readonly IAnnotationGeometry[],
    ) =>
      ipcRenderer.invoke(IPC_CHANNELS.ANNOTATION_EXPORT, {
        documentId,
        format,
        annotations,
      }),
  },
  editing: {
    editText: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_TEXT, input),
    insertImage: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_INSERT_IMAGE, input),
    addLink: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_ADD_LINK, input),
    setCropBox: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_SET_CROP, input),
    applyWatermark: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_WATERMARK, input),
    applyHeaderFooter: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_HEADER_FOOTER, input),
    applyBackground: (input) => ipcRenderer.invoke(IPC_CHANNELS.EDIT_BACKGROUND, input),
    organizePages: (input) => ipcRenderer.invoke(IPC_CHANNELS.ORGANIZE_PAGES, input),
    mergeDocuments: (input) => ipcRenderer.invoke(IPC_CHANNELS.ORGANIZE_MERGE, input),
    splitDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.ORGANIZE_SPLIT, input),
    extractPages: (input) => ipcRenderer.invoke(IPC_CHANNELS.ORGANIZE_EXTRACT, input),
    pickImageFile: () => ipcRenderer.invoke(IPC_CHANNELS.EDIT_PICK_IMAGE),
    pickSavePdf: (defaultName?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.EDIT_PICK_SAVE_PDF, defaultName),
    pickDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.EDIT_PICK_DIRECTORY),
  },
  worker: {
    runOcr: (input) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_OCR, input),
    convertToPdf: (input) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_CONVERT, input),
    exportPdf: (input) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_EXPORT, input),
    compressPdf: (input) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_COMPRESS, input),
    webCapture: (input) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_WEB_CAPTURE, input),
    cancelJob: (jobId: string) => ipcRenderer.invoke(IPC_CHANNELS.WORKER_CANCEL, { jobId }),
    pickConvertSource: () => ipcRenderer.invoke(IPC_CHANNELS.WORKER_PICK_CONVERT_SOURCE),
    pickExportPath: (format: string, defaultStem?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.WORKER_PICK_EXPORT_PATH, format, defaultStem),
    onProgress: (listener) => {
      const handler = (_event: IpcRendererEvent, progress: JobProgressPayload): void => {
        listener(progress);
      };
      ipcRenderer.on(IPC_CHANNELS.WORKER_PROGRESS, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.WORKER_PROGRESS, handler);
      };
    },
  },
  forms: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.FORMS_LIST, input),
    setField: (input) => ipcRenderer.invoke(IPC_CHANNELS.FORMS_SET_FIELD, input),
    addField: (input) => ipcRenderer.invoke(IPC_CHANNELS.FORMS_ADD_FIELD, input),
    deleteField: (input) => ipcRenderer.invoke(IPC_CHANNELS.FORMS_DELETE_FIELD, input),
    flatten: (input) => ipcRenderer.invoke(IPC_CHANNELS.FORMS_FLATTEN, input),
  },
  security: {
    inspectSecurity: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_INSPECT, input),
    listSignatures: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_LIST_SIGNATURES, input),
    applyVisualSignature: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_VISUAL_SIGN, input),
    signDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_SIGN, input),
    pickCertificate: () => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_PICK_CERT),
    encryptDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_ENCRYPT, input),
    decryptDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_DECRYPT, input),
    redactDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_REDACT, input),
    sanitizeDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_SANITIZE, input),
    applyBatesNumbering: (input) => ipcRenderer.invoke(IPC_CHANNELS.SECURITY_BATES, input),
  },
  compare: {
    run: (input) => ipcRenderer.invoke(IPC_CHANNELS.COMPARE_RUN, input),
    pickPdf: () => ipcRenderer.invoke(IPC_CHANNELS.COMPARE_PICK_PDF),
  },
  ai: {
    indexDocument: (input) => ipcRenderer.invoke(IPC_CHANNELS.AI_INDEX_DOCUMENT, input),
    ask: (input) => ipcRenderer.invoke(IPC_CHANNELS.AI_ASK, input),
  },
  pro: {
    preflightValidate: (input) => ipcRenderer.invoke(IPC_CHANNELS.PREFLIGHT_VALIDATE, input),
    preflightAutoFix: (input) => ipcRenderer.invoke(IPC_CHANNELS.PREFLIGHT_AUTOFIX, input),
    auditAccessibility: (input) => ipcRenderer.invoke(IPC_CHANNELS.ACCESSIBILITY_AUDIT, input),
    fixAccessibility: (input) => ipcRenderer.invoke(IPC_CHANNELS.ACCESSIBILITY_FIX, input),
    inspectPrint: (input) => ipcRenderer.invoke(IPC_CHANNELS.PRINT_INSPECT, input),
    exportPressPdf: (input) => ipcRenderer.invoke(IPC_CHANNELS.PRINT_EXPORT_PRESS, input),
    runAutomation: (input) => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_RUN, input),
  },
  extras: {
    lookup: (input) => ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_LOOKUP, input),
    exportCitation: (input) => ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_EXPORT_CITATION, input),
    extractTableToCsv: (input) => ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_TABLE_TO_CSV, input),
    mathOcrToLatex: (input) => ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_MATH_OCR, input),
    listFlashcards: (documentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_LIST_FLASHCARDS, { documentId }),
    saveFlashcards: (input) => ipcRenderer.invoke(IPC_CHANNELS.EXTRAS_SAVE_FLASHCARDS, input),
    listVersions: (documentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_LIST_VERSIONS, { documentId }),
    createVersionSnapshot: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_CREATE_VERSION, input),
    restoreVersionSnapshot: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_RESTORE_VERSION, input),
    listPlugins: () => ipcRenderer.invoke(IPC_CHANNELS.PLUGINS_LIST),
    togglePlugin: (pluginId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLUGINS_TOGGLE, { pluginId, enabled }),
    checkUpdates: (feedUrl) => ipcRenderer.invoke(IPC_CHANNELS.APP_CHECK_UPDATES, { feedUrl }),
    getDiagnostics: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_DIAGNOSTICS),
  },
};

contextBridge.exposeInMainWorld('pdfStudio', pdfStudioApi);
