export { err, ok, type IAppError, type Result } from './result';
export {
  type CommandMode,
  type ICommand,
  type ISerializedCommand,
} from './command';
export {
  CommandStack,
  type CommandStackListener,
  type ICommandStackSnapshot,
} from './commandStack';
export {
  ModeController,
  type AppMode,
  type IModeController,
  type IModeExitOptions,
  type ModeChangeListener,
} from './modeController';
export {
  TOOL_CATEGORIES,
  ToolRegistry,
  toolRegistry,
  type IToolDefinition,
  type IToolExecutionContext,
  type IToolRegistry,
  type ToolCategory,
  type ToolModeAvailability,
  type ToolRegistryListener,
} from './toolRegistry';
export {
  ActionStepRegistry,
  AiProviderRegistry,
  AnnotationTypeRegistry,
  BaseRegistry,
  ExporterRegistry,
  OcrEngineRegistry,
  PluginRegistry,
  actionStepRegistry,
  aiProviderRegistry,
  annotationTypeRegistry,
  exporterRegistry,
  ocrEngineRegistry,
  pluginRegistry,
  type IAnnotationTypeDefinition,
  type RegistryListener,
} from './registries';
export {
  DEFAULT_SHORTCUTS,
  ShortcutRegistry,
  shortcutRegistry,
  type IShortcutBinding,
  type ShortcutActionId,
} from './shortcuts';
export {
  type IAppSettings,
  type ISettingsStore,
  type IThemeState,
  type ResolvedTheme,
  type ThemePreference,
} from './theme';
export {
  type DocumentLoadErrorKind,
  type IAttachmentItem,
  type IDocumentCatalogItem,
  type IDocumentService,
  type IDocumentTab,
  type ILayerItem,
  type IOutlineItem,
  type IPdfPageModel,
  type ISearchHit,
  type ViewMode,
  type ZoomMode,
} from './document';
export {
  type IBoundingBox,
  type IPageMetrics,
  type IPageRenderer,
  type IRenderTileRequest,
  type IRenderedBitmap,
  type ITextExtractor,
  type ITextSpan,
} from './rendering';
export {
  type AnnotationColorKey,
  type AnnotationExportFormat,
  type AnnotationReviewStatus,
  type AnnotationType,
  type IAnnotationItem,
  type IAnnotationService,
  type ICommentReply,
  type ISignatureRecord,
} from './annotation';
export {
  type IAnnotationGeometry,
  type IAnnotationReader,
  type IAnnotationWriter,
} from './annotationEngine';
export {
  type IContentEditor,
  type IHeaderFooterOptions,
  type IImageInsertOperation,
  type IPageOrganizer,
  type ITextEditOperation,
  type IWatermarkOptions,
} from './editing';
export {
  type IOcrEngine,
  type IOcrOptions,
  type IOcrPageResult,
  type IOcrWord,
} from './ocr';
export {
  type ConvertInputFormat,
  type ExportOutputFormat,
  type IConvertJobOptions,
  type IConverter,
  type IExportOptions,
  type IExporter,
} from './conversion';
export { type IAcroFormField, type IFormEngine } from './forms';
export {
  type IEncryptionOptions,
  type IEncryptionPermissions,
  type IEncryptor,
  type IRedactionRegion,
  type IRedactor,
  type ISanitizeOptions,
  type ISanitizer,
  type ISigner,
  type ISigningCertificate,
} from './security';
export {
  type IComparePageText,
  type ICompareReport,
  type IComparer,
  type IDiffRegion,
} from './compare';
export {
  type AiProviderKind,
  type AiTaskKind,
  type IAiAssistantService,
  type IAiCitation,
  type IAiMessage,
  type IAiProviderConfig,
  type ILookupResult,
  type ILookupService,
} from './ai';
export {
  type IAiChunk,
  type IAiCompletionRequest,
  type IAiCompletionResponse,
  type IAiProvider,
  type IEmbeddingSearchHit,
  type IEmbeddingStore,
  type IStoredEmbedding,
} from './aiEngine';
export {
  type IMeasureTool,
  type IPoint2D,
  type IPreflightIssue,
  type IPreflightReport,
  type IPreflightValidator,
  type IScaleCalibration,
  type PreflightStandard,
} from './pro';
export { type IActionStep, type IActionStepContext } from './automation';
export {
  type IPlugin,
  type IPluginContext,
  type ISidebarPanelContribution,
  type PluginPermission,
} from './plugin';
export { type IDocumentRecord, type IDocumentRepository } from './repository';
export {
  type AppScreenId,
  type FormFieldType,
  type IActionStepTemplate,
  type IFlashcardItem,
  type IFormFieldItem,
  type IPluginManifest,
  type IRedactionMark,
  type IVersionEntry,
  type LeftSidebarSection,
  type RightPanelSection,
} from './workspace';
