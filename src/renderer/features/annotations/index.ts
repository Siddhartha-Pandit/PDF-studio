export { mockAnnotationService, MockAnnotationService } from './services';
export {
  getDocumentAnnotations,
  useAnnotationStore,
  type IAnnotationStoreState,
} from './store';
export {
  domSelectionToScreenRects,
  pdfPointToScreenPoint,
  pdfRectToScreenRect,
  screenPointToPdfPoint,
  screenRectToPdfRect,
  type IScreenPoint,
} from './coordinateMapping';
export {
  PdfAnnotationOverlay,
  type IPdfAnnotationOverlayProps,
} from './components/PdfAnnotationOverlay';
export {
  SelectionFloatingToolbar,
  type ISelectionFloatingToolbarProps,
} from './components/SelectionFloatingToolbar';
export {
  AnnotationToolbar,
  type IAnnotationToolbarProps,
} from './components/AnnotationToolbar';
export {
  AnnotationsSidebarPanel,
  type IAnnotationsSidebarPanelProps,
} from './components/AnnotationsSidebarPanel';
export { CommentsPanel, type ICommentsPanelProps } from './components/CommentsPanel';
export {
  AnnotationExportDialog,
  type IAnnotationExportDialogProps,
} from './components/AnnotationExportDialog';
export {
  STAMP_PRESETS,
  formatDynamicStampLabel,
  isDynamicStampPreset,
  type IStampPresetOption,
} from './dynamicStamps';
export {
  BroadcastReviewSyncProvider,
  type IReviewSyncMessage,
  type IReviewSyncProvider,
} from './reviewSync';
