import type {
  AnnotationExportFormat,
  IAcroFormField,
  IAnnotationGeometry,
  IAppError,
  ICompareReport,
  IDocumentRecord,
  IFlashcardItem,
  ILookupResult,
  IPluginManifest,
  IPreflightReport,
  ISignatureRecord,
  IVersionEntry,
  Result,
  ThemePreference,
} from '@shared/domain';
import type { AppInfoPayload } from './app.contract';
import type { OpenedDocumentDescriptor } from './document.contract';
import type { JobProgressPayload } from './common.contract';
import type {
  CompressPdfInput,
  CompressResultPayload,
  ConvertToPdfInput,
  ExportPdfInput,
  OcrSummaryPayload,
  RunOcrInput,
  WebCaptureInput,
} from './workers.contract';
import type {
  AddLinkInput,
  ApplyBackgroundInput,
  ApplyHeaderFooterInput,
  ApplyWatermarkInput,
  EditTextInput,
  ExtractPagesInput,
  InsertImageInput,
  MergeDocumentsInput,
  OrganizePagesInput,
  SetCropBoxInput,
  SplitDocumentInput,
} from './editing.contract';
import type {
  AddFormFieldInput,
  ApplyVisualSignatureInput,
  BatesNumberingInput,
  DecryptDocumentInput,
  DeleteFormFieldInput,
  EncryptDocumentInput,
  FlattenFormInput,
  InspectSecurityInput,
  ListFormFieldsInput,
  ListSignaturesInput,
  RedactDocumentInput,
  SanitizeDocumentInput,
  SetFormFieldInput,
  SignDocumentInput,
} from './securityForms.contract';
import type {
  AccessibilityAuditInput,
  AccessibilityFixInput,
  AiAskInput,
  AiAskResultPayload,
  AiIndexInput,
  AiIndexResultPayload,
  CompareDocumentsInput,
  CreateVersionSnapshotInput,
  ExportCitationInput,
  LookupTermInput,
  MathOcrInput,
  PreflightInput,
  PrintExportPressInput,
  PrintInspectInput,
  RestoreVersionSnapshotInput,
  RunAutomationInput,
  SaveFlashcardsInput,
  TableToCsvInput,
} from './proAi.contract';
import type { ThemeStatePayload } from './theme.contract';

export interface IPdfStudioApi {
  readonly theme: {
    get(): Promise<Result<ThemeStatePayload, IAppError>>;
    set(preference: ThemePreference): Promise<Result<ThemeStatePayload, IAppError>>;
    onChanged(listener: (state: ThemeStatePayload) => void): () => void;
  };
  readonly app: {
    getInfo(): Promise<Result<AppInfoPayload, IAppError>>;
  };
  readonly document: {
    openDialog(): Promise<Result<readonly OpenedDocumentDescriptor[], IAppError>>;
    openPath(filePath: string): Promise<Result<OpenedDocumentDescriptor, IAppError>>;
    readBytes(filePath: string): Promise<Result<Uint8Array, IAppError>>;
    readRange(
      filePath: string,
      offset: number,
      length: number,
    ): Promise<Result<Uint8Array, IAppError>>;
    listRecent(limit?: number): Promise<Result<readonly IDocumentRecord[], IAppError>>;
    updateRecentPage(
      id: string,
      currentPage: number,
      pageCount?: number,
    ): Promise<Result<void, IAppError>>;
    consumePendingOpen(): Promise<Result<readonly string[], IAppError>>;
    onOpenedFromOs(listener: (filePath: string) => void): () => void;
    getPathForFile(file: File): string | null;
    saveAnnotations(
      documentId: string,
      filePath: string,
      annotations: readonly IAnnotationGeometry[],
    ): Promise<Result<string, IAppError>>;
    saveAnnotationsAs(
      documentId: string,
      filePath: string,
      annotations: readonly IAnnotationGeometry[],
    ): Promise<Result<string | null, IAppError>>;
  };
  readonly annotation: {
    list(
      documentId: string,
      filePath?: string,
      pageNumber?: number,
    ): Promise<Result<readonly IAnnotationGeometry[], IAppError>>;
    create(
      input: Omit<IAnnotationGeometry, 'id' | 'createdAt'> & { readonly filePath?: string },
    ): Promise<Result<IAnnotationGeometry, IAppError>>;
    update(
      documentId: string,
      annotationId: string,
      patch: Partial<Pick<IAnnotationGeometry, 'comment' | 'color' | 'tag' | 'status' | 'replies'>>,
    ): Promise<Result<IAnnotationGeometry, IAppError>>;
    delete(documentId: string, annotationId: string): Promise<Result<void, IAppError>>;
    exportText(
      documentId: string,
      format: AnnotationExportFormat,
      annotations?: readonly IAnnotationGeometry[],
    ): Promise<Result<string, IAppError>>;
  };
  readonly editing: {
    editText(input: EditTextInput): Promise<Result<string, IAppError>>;
    insertImage(input: InsertImageInput): Promise<Result<string, IAppError>>;
    addLink(input: AddLinkInput): Promise<Result<string, IAppError>>;
    setCropBox(input: SetCropBoxInput): Promise<Result<string, IAppError>>;
    applyWatermark(input: ApplyWatermarkInput): Promise<Result<string, IAppError>>;
    applyHeaderFooter(input: ApplyHeaderFooterInput): Promise<Result<string, IAppError>>;
    applyBackground(input: ApplyBackgroundInput): Promise<Result<string, IAppError>>;
    organizePages(input: OrganizePagesInput): Promise<Result<string, IAppError>>;
    mergeDocuments(input: MergeDocumentsInput): Promise<Result<string, IAppError>>;
    splitDocument(input: SplitDocumentInput): Promise<Result<readonly string[], IAppError>>;
    extractPages(input: ExtractPagesInput): Promise<Result<string, IAppError>>;
    pickImageFile(): Promise<Result<string | null, IAppError>>;
    pickSavePdf(defaultName?: string): Promise<Result<string | null, IAppError>>;
    pickDirectory(): Promise<Result<string | null, IAppError>>;
  };
  readonly worker: {
    runOcr(input: RunOcrInput): Promise<Result<OcrSummaryPayload, IAppError>>;
    convertToPdf(input: ConvertToPdfInput): Promise<Result<string, IAppError>>;
    exportPdf(input: ExportPdfInput): Promise<Result<string, IAppError>>;
    compressPdf(input: CompressPdfInput): Promise<Result<CompressResultPayload, IAppError>>;
    webCapture(input: WebCaptureInput): Promise<Result<string, IAppError>>;
    cancelJob(jobId: string): Promise<Result<void, IAppError>>;
    pickConvertSource(): Promise<Result<string | null, IAppError>>;
    pickExportPath(format: string, defaultStem?: string): Promise<Result<string | null, IAppError>>;
    onProgress(listener: (progress: JobProgressPayload) => void): () => void;
  };
  readonly forms: {
    list(input: ListFormFieldsInput): Promise<Result<readonly IAcroFormField[], IAppError>>;
    setField(input: SetFormFieldInput): Promise<Result<readonly IAcroFormField[], IAppError>>;
    addField(input: AddFormFieldInput): Promise<Result<IAcroFormField, IAppError>>;
    deleteField(input: DeleteFormFieldInput): Promise<Result<readonly IAcroFormField[], IAppError>>;
    flatten(input: FlattenFormInput): Promise<Result<string, IAppError>>;
  };
  readonly security: {
    inspectSecurity(
      input: InspectSecurityInput,
    ): Promise<Result<{ readonly encrypted: boolean; readonly algorithm?: string }, IAppError>>;
    listSignatures(input: ListSignaturesInput): Promise<Result<readonly ISignatureRecord[], IAppError>>;
    applyVisualSignature(input: ApplyVisualSignatureInput): Promise<Result<string, IAppError>>;
    signDocument(
      input: SignDocumentInput,
    ): Promise<Result<{ readonly outputPath: string; readonly signature: ISignatureRecord }, IAppError>>;
    pickCertificate(): Promise<Result<string | null, IAppError>>;
    encryptDocument(input: EncryptDocumentInput): Promise<Result<string, IAppError>>;
    decryptDocument(
      input: DecryptDocumentInput,
    ): Promise<Result<{ readonly outputPath: string; readonly decrypted: boolean }, IAppError>>;
    redactDocument(input: RedactDocumentInput): Promise<Result<string, IAppError>>;
    sanitizeDocument(input: SanitizeDocumentInput): Promise<Result<string, IAppError>>;
    applyBatesNumbering(input: BatesNumberingInput): Promise<Result<string, IAppError>>;
  };
  readonly compare: {
    run(input: CompareDocumentsInput): Promise<Result<ICompareReport, IAppError>>;
    pickPdf(): Promise<Result<string | null, IAppError>>;
  };
  readonly ai: {
    indexDocument(input: AiIndexInput): Promise<Result<AiIndexResultPayload, IAppError>>;
    ask(input: AiAskInput): Promise<Result<AiAskResultPayload, IAppError>>;
  };
  readonly pro: {
    preflightValidate(input: PreflightInput): Promise<Result<IPreflightReport, IAppError>>;
    preflightAutoFix(
      input: PreflightInput,
    ): Promise<Result<{ readonly report: IPreflightReport; readonly outputPath: string }, IAppError>>;
    auditAccessibility(input: AccessibilityAuditInput): Promise<
      Result<
        {
          readonly tagged: boolean;
          readonly language: string | null;
          readonly hasTitle: boolean;
          readonly imageCount: number;
          readonly missingAltCount: number;
          readonly readingOrder: readonly string[];
          readonly issues: readonly {
            readonly id: string;
            readonly label: string;
            readonly description: string;
            readonly status: 'done' | 'error';
          }[];
        },
        IAppError
      >
    >;
    fixAccessibility(input: AccessibilityFixInput): Promise<Result<string, IAppError>>;
    inspectPrint(input: PrintInspectInput): Promise<
      Result<
        {
          readonly pageCount: number;
          readonly trimWidthIn: number;
          readonly trimHeightIn: number;
          readonly bleedIn: number;
          readonly hasTrimBox: boolean;
          readonly hasBleedBox: boolean;
          readonly colorSpaces: readonly string[];
          readonly hasOverprint: boolean;
        },
        IAppError
      >
    >;
    exportPressPdf(input: PrintExportPressInput): Promise<Result<string, IAppError>>;
    runAutomation(input: RunAutomationInput): Promise<
      Result<
        {
          readonly outputPath: string;
          readonly executedSteps: readonly {
            readonly stepId: string;
            readonly label: string;
            readonly ok: boolean;
            readonly message: string;
          }[];
        },
        IAppError
      >
    >;
  };
  readonly extras: {
    lookup(input: LookupTermInput): Promise<Result<ILookupResult, IAppError>>;
    exportCitation(input: ExportCitationInput): Promise<Result<string, IAppError>>;
    extractTableToCsv(input: TableToCsvInput): Promise<Result<string, IAppError>>;
    mathOcrToLatex(input: MathOcrInput): Promise<Result<string, IAppError>>;
    listFlashcards(documentId: string): Promise<Result<readonly IFlashcardItem[], IAppError>>;
    saveFlashcards(input: SaveFlashcardsInput): Promise<Result<readonly IFlashcardItem[], IAppError>>;
    listVersions(documentId: string): Promise<Result<readonly IVersionEntry[], IAppError>>;
    createVersionSnapshot(input: CreateVersionSnapshotInput): Promise<Result<IVersionEntry, IAppError>>;
    restoreVersionSnapshot(input: RestoreVersionSnapshotInput): Promise<Result<string, IAppError>>;
    listPlugins(): Promise<Result<readonly IPluginManifest[], IAppError>>;
    togglePlugin(pluginId: string, enabled: boolean): Promise<Result<readonly IPluginManifest[], IAppError>>;
    checkUpdates(feedUrl?: string): Promise<
      Result<
        {
          readonly currentVersion: string;
          readonly status: 'up-to-date' | 'update-available' | 'dev-mode';
          readonly latestVersion: string;
          readonly message: string;
        },
        IAppError
      >
    >;
    getDiagnostics(): Promise<
      Result<
        {
          readonly appVersion: string;
          readonly electronVersion: string;
          readonly platform: string;
          readonly dbEngine: 'sqlite';
          readonly crashLogCount: number;
          readonly crashesDir: string;
        },
        IAppError
      >
    >;
  };
}
