# PDF Studio — Component, Hook & Service Registry

> Search this registry and `src/` before creating any new component, hook, or service (see `CLAUDE.md` section 0).

---

## 1. Tokens & Utilities

| Name | Path | Purpose | API / Props | Example |
|---|---|---|---|---|
| `tokens.css` | `src/renderer/design-system/tokens/tokens.css` | Light/Dark CSS custom properties (`[data-theme="light" \| "dark"]`) | `--color-bg-*`, `--color-text-*`, `--color-border*`, `--color-accent*`, `--color-focus-ring` | Imported in `main.tsx` and `.storybook/preview.tsx` |
| `pdfStudioPreset` | `src/renderer/design-system/tokens/tailwind.preset.ts` | Tailwind semantic classes mapped to tokens | `bg-app`, `bg-panel`, `bg-surface`, `bg-hover`, `bg-canvas`, `bg-accent`, `text-primary`, `text-secondary`, `text-muted`, `border-default`, `border-strong`, `ring-focus` | `presets: [pdfStudioPreset]` in `tailwind.config.ts` |
| `ANNOTATION_COLORS` | `src/renderer/design-system/tokens/annotationColors.ts` | Content-only 5 highlight colors (yellow, green, blue, pink, orange) | `ANNOTATION_COLORS`, `ANNOTATION_COLOR_MAP` | `<ColorSwatch color={c.hex} label={c.id} />` |
| `cn` | `src/renderer/lib/cn.ts` | Merges conditional classes + resolves Tailwind conflicts | `(...inputs: ClassValue[]) => string` | `cn('px-2', isActive && 'bg-accent')` |
| `t` | `src/renderer/lib/i18n.ts` | Translation lookup helper | `(key: string, params?: Record<string, string \| number>) => string` | `t('app.mode.read')` |
| `useDisclosure` | `src/renderer/lib/useDisclosure.ts` | Open/close state for modals, popovers, panels | `(initialOpen?: boolean) => { isOpen, open, close, toggle, setOpen }` | `const dialog = useDisclosure()` |
| `useCommandStack` | `src/renderer/lib/useCommandStack.ts` | Subscribes to shared `CommandStack` undo/redo snapshot | `(stack: CommandStack) => { canUndo, canRedo, undoLabel, redoLabel, undoCount, redoCount }` | `const stackState = useCommandStack(commandStack)` |
| `useHotkey` | `src/renderer/lib/useHotkey.ts` | Normalized keyboard shortcut listener | `(combo: string, handler: (e: KeyboardEvent) => void, options?) => void` | `useHotkey('Ctrl+E', toggleMode)` |
| `useResizeObserver` | `src/renderer/lib/useResizeObserver.ts` | Tracks element width/height | `(ref: RefObject<T \| null>) => { width, height }` | `const size = useResizeObserver(containerRef)` |
| `useWorkerJob` | `src/renderer/lib/useWorkerJob.ts` | Manages worker progress subscription + cancellation for long jobs | `{ running, percent, message, error, run(msg, fn), cancel() }` | `const job = useWorkerJob()` |

---

## 2. Providers & Core Domain

| Name | Path | Purpose | API / Props | Example |
|---|---|---|---|---|
| `ThemeProvider` / `useTheme` | `src/renderer/app/providers/ThemeProvider.tsx` | Light / Dark / System theme, sets `data-theme` on `<html>`, syncs Electron `nativeTheme` via IPC, persists choice | `{ preference, resolvedTheme, setTheme }` | `const { resolvedTheme, setTheme } = useTheme()` |
| `AppProviders` / `useRendererServices` | `src/renderer/app/providers/AppProviders.tsx` | Renderer composition root (TanStack Query, ThemeProvider, TooltipProvider, core services) | `{ modeController, commandStack, toolRegistry, shortcutRegistry }` | `<AppProviders><App /></AppProviders>` |
| `ModeController` | `src/shared/domain/modeController.ts` | Enforces Read/Edit mode boundaries for commands and tools | `getMode()`, `canExecute(cmd)`, `assertCanRunTool(tool)`, `executeCommand(cmd)`, `enterEditMode()`, `exitEditMode(opts)` | `await modeController.executeCommand(cmd)` |
| `CommandStack` | `src/shared/domain/commandStack.ts` | Shared undo/redo stack enforcing `ModeController` | `execute(cmd)`, `undo()`, `redo()`, `getSnapshot()`, `subscribe(fn)` | `await commandStack.undo()` |
| `ToolRegistry` / `toolRegistry` | `src/shared/domain/toolRegistry.ts` | Single data-driven registry for all tools (starts with empty categories) | `register(tool)`, `unregister(id)`, `getById(id)`, `getByCategory(cat)`, `getCategories()`, `getAll()` | `toolRegistry.register(myTool)` |
| `ShortcutRegistry` / `shortcutRegistry` | `src/shared/domain/shortcuts.ts` | Centralized customizable keyboard shortcuts map | `get(id)`, `getAll()`, `setBinding(id, combo)`, `reset(id?)` | `shortcutRegistry.get('mode.toggleEdit')` |
| `ICommand` | `src/shared/domain/command.ts` | Undoable command contract tagged with `'annotate' \| 'edit'` mode | `execute()`, `undo()`, `serialize()`, `mode` | `implements ICommand` |
| `Result` / `ok` / `err` | `src/shared/domain/result.ts` | Typed success/error wrapper across IPC and services | `{ ok: true, value } \| { ok: false, error }` | `return ok(state)` |

---

## 3. Main Process Services & IPC

| Name | Path | Purpose | API / Props | Example |
|---|---|---|---|---|
| `JsonSettingsStore` | `src/main/services/settingsStore.ts` | Atomic temp-file + rename JSON persistence in `userData` | `getSettings()`, `updateSettings(patch)` | `new JsonSettingsStore(app.getPath('userData'))` |
| `ThemeService` | `src/main/services/themeService.ts` | Syncs Electron `nativeTheme` and resolves system theme | `initialize()`, `getState()`, `setPreference(pref)`, `onNativeThemeUpdated(cb)` | `await themeService.setPreference('dark')` |
| `createMainContainer` | `src/main/services/container.ts` | Main-process dependency injection composition root | `() => { settingsStore, themeService, documentRepository, documentFileService }` | `const container = createMainContainer()` |
| `registerThemeIpc` | `src/main/ipc/theme.ipc.ts` | Zod-validated `theme:get` / `theme:set` + `theme:changed` push | `(themeService) => cleanupFn` | `registerThemeIpc(container.themeService)` |
| `DocumentFileService` | `src/main/services/documentFileService.ts` | Inspects PDFs, computes fingerprints, reads bytes and byte ranges | `inspectPdf(path)`, `readFullBytes(path)`, `readRange(path, offset, len)` | `await documentFileService.inspectPdf(filePath)` |
| `FileDocumentRepository` | `src/main/db/documentRepository.ts` | Atomic JSON `IDocumentRepository` for recents, library, and versions | `listRecent()`, `getById()`, `upsertDocument()`, `listVersions()` | `await documentRepository.listRecent(15)` |
| `registerDocumentIpc` | `src/main/ipc/document.ipc.ts` | Zod-validated document open dialog, path, byte-range, recents, OS open-with IPC | `(deps) => cleanupFn` | `registerDocumentIpc(deps)` |
| `PdfAnnotationService` | `src/main/services/pdfAnnotationService.ts` | Reads/writes real PDF `/Annots` via `pdf-lib` with atomic `temp -> rename` save | `loadFromPdfFile()`, `readAnnotations()`, `createAnnotation()`, `saveAnnotationsToFile()` | `await pdfAnnotationService.saveAnnotationsToFile(...)` |
| `registerAnnotationIpc` | `src/main/ipc/annotation.ipc.ts` | Zod-validated `annotation:*` and `document:save` / `document:saveAs` IPC | `(annotationService) => cleanupFn` | `registerAnnotationIpc(container.pdfAnnotationService)` |
| `PdfEditingService` | `src/main/services/pdfEditingService.ts` | Real PDF text edit/reflow, image insert, links, watermark, header/footer, background, crop, merge, split, extract, organize (`pdf-lib`) | `editText()`, `insertImage()`, `addLink()`, `setCropBox()`, `applyWatermark()`, `applyHeaderFooter()`, `applyBackground()`, `organizePages()`, `mergeDocuments()`, `splitDocument()`, `extractPages()` | `await pdfEditingService.applyWatermark(input)` |
| `registerEditingIpc` | `src/main/ipc/editing.ipc.ts` | Zod-validated `editing:*` and file/dir picker IPC handlers | `(editingService) => cleanupFn` | `registerEditingIpc(container.pdfEditingService)` |
| `OcrJobService` / `TesseractOcrEngine` | `src/main/services/ocrService.ts` | Tesseract.js `IOcrEngine` + searchable text layer embedding (`pdf-lib`) | `recognizePage()`, `runOcrJob(input, onProgress, isCancelled)` | `await ocrJobService.runOcrJob(...)` |
| `ConvertExportService` | `src/main/services/convertExportService.ts` | Convert Office/images/MD/HTML -> PDF, export PDF -> DOCX/XLSX/PPTX/HTML/PNG/MD, compress PDF | `convertToPdf()`, `exportPdf()`, `compressPdf()` | `await convertExportService.exportPdf(...)` |
| `WebCaptureService` | `src/main/services/webCaptureService.ts` | Hidden sandboxed `BrowserWindow.printToPDF` for URLs/HTML | `captureToPdf(input, onProgress, isCancelled)`, `cancel(jobId)` | `await webCaptureService.captureToPdf(...)` |
| `WorkerManager` | `src/main/workers/workerManager.ts` | Forks and cancels `utilityProcess` workers (`ocrWorker.js`, `convertWorker.js`) | `runInUtilityWorker()`, `cancelJob(jobId)`, `shutdownAll()` | `await workerManager.runInUtilityWorker(...)` |
| `registerWorkersIpc` | `src/main/ipc/workers.ipc.ts` | Zod-validated `worker:*` IPC handlers and progress broadcasts | `(deps) => cleanupFn` | `registerWorkersIpc(deps)` |

---

## 4. Primitives (`src/renderer/design-system/primitives`)

| Name | Path | Purpose | Key Props / Slots | Example |
|---|---|---|---|---|
| `Badge` | `primitives/Badge.tsx` | Status and mode pills | `variant: 'neutral' \| 'accent' \| 'subtle' \| 'outline'`, `size: 'sm' \| 'md'` | `<Badge variant="accent">Editing</Badge>` |
| `Button` | `primitives/Button.tsx` | Primary interactive button | `variant: 'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'subtle'`, `size: 'sm' \| 'md' \| 'lg'`, `leadingIcon`, `trailingIcon` | `<Button variant="primary">Save</Button>` |
| `Checkbox` | `primitives/Checkbox.tsx` | Radix accessible checkbox | `checked: boolean \| 'indeterminate'`, `onCheckedChange`, `size: 'sm' \| 'md'` | `<Checkbox checked={val} onCheckedChange={setVal} />` |
| `ColorSwatch` | `primitives/ColorSwatch.tsx` | Selectable annotation color button | `color: string`, `label: string`, `selected?: boolean`, `variant: 'circle' \| 'square'` | `<ColorSwatch color="#FDE047" label="Yellow" selected />` |
| `Dialog` | `primitives/Dialog.tsx` | Accessible Radix modal dialog | `.Trigger`, `.Content`, `.Header`, `.Title`, `.Description`, `.Footer`, `.Close` | `<Dialog><Dialog.Content>...</Dialog.Content></Dialog>` |
| `Divider` | `primitives/Divider.tsx` | Horizontal/vertical separator | `orientation: 'horizontal' \| 'vertical'`, `tone: 'default' \| 'strong'` | `<Divider orientation="vertical" />` |
| `IconButton` | `primitives/IconButton.tsx` | Square icon-only button | `aria-label` (required), `variant`, `size`, `active?: boolean` | `<IconButton aria-label="Search"><Search size={16} /></IconButton>` |
| `Input` | `primitives/Input.tsx` | Text input field | `variant: 'default' \| 'panel'`, `size: 'sm' \| 'md' \| 'lg'`, `tone` | `<Input placeholder="Page..." />` |
| `Kbd` | `primitives/Kbd.tsx` | Keyboard shortcut chip | `variant: 'default' \| 'panel'`, `size: 'sm' \| 'md'` | `<Kbd>Ctrl+K</Kbd>` |
| `Menu` | `primitives/Menu.tsx` | Radix dropdown menu | `.Trigger`, `.Content`, `.Item`, `.Label`, `.Separator`, `.Shortcut`, `.Group` | `<Menu><Menu.Trigger>...</Menu.Trigger><Menu.Content>...</Menu.Content></Menu>` |
| `Popover` | `primitives/Popover.tsx` | Radix floating popover | `.Trigger`, `.Anchor`, `.Content`, `.Close` | `<Popover><Popover.Content>...</Popover.Content></Popover>` |
| `Progress` | `primitives/Progress.tsx` | Accessible progress bar | `value?: number`, `size: 'sm' \| 'md' \| 'lg'`, `tone: 'default' \| 'accent'`, `label` | `<Progress value={65} label="Reading progress" />` |
| `ScrollArea` | `primitives/ScrollArea.tsx` | Styled custom scrollbar viewport | `orientation: 'vertical' \| 'horizontal' \| 'both'`, `variant` | `<ScrollArea className="h-64">...</ScrollArea>` |
| `Select` | `primitives/Select.tsx` | Accessible Radix dropdown select | `.Trigger`, `.Value`, `.Content`, `.Item`, `.Group`, `.Label` | `<Select value={v} onValueChange={setV}>...</Select>` |
| `Skeleton` | `primitives/Skeleton.tsx` | Loading placeholder block | `variant: 'rect' \| 'panel' \| 'circle' \| 'text'`, `size`, `tone` | `<Skeleton variant="panel" size="lg" />` |
| `Slider` | `primitives/Slider.tsx` | Radix range slider | `value`, `defaultValue`, `min`, `max`, `step`, `thumbLabel` | `<Slider defaultValue={[100]} thumbLabel="Zoom" />` |
| `Spinner` | `primitives/Spinner.tsx` | Animated loading indicator | `size: 'sm' \| 'md' \| 'lg'`, `tone: 'default' \| 'accent' \| 'onAccent'`, `label` | `<Spinner size="sm" tone="accent" />` |
| `Switch` | `primitives/Switch.tsx` | Radix toggle switch | `checked`, `onCheckedChange`, `size: 'sm' \| 'md'` | `<Switch aria-label="Invert pages" />` |
| `Tabs` | `primitives/Tabs.tsx` | Radix tabbed navigation | `.List`, `.Trigger`, `.Content` | `<Tabs defaultValue="a"><Tabs.List>...</Tabs.List></Tabs>` |
| `Textarea` | `primitives/Textarea.tsx` | Multi-line text input | `variant: 'default' \| 'panel'`, `size: 'sm' \| 'md' \| 'lg'`, `tone` | `<Textarea placeholder="Add comment..." />` |
| `Toast` | `primitives/Toast.tsx` | Radix toast notification | `.Provider`, `.Viewport`, `.Title`, `.Description`, `.Action`, `.Close` | `<Toast open><Toast.Title>Saved</Toast.Title></Toast>` |
| `Tooltip` | `primitives/Tooltip.tsx` | Radix tooltip (shorthand or compound) | `content`, `side`, `.Provider`, `.Root`, `.Trigger`, `.Content` | `<Tooltip content="Edit"><Button>Edit</Button></Tooltip>` |

---

## 5. Patterns (`src/renderer/design-system/patterns`)

| Name | Path | Purpose | Key Props / Slots | Example |
|---|---|---|---|---|
| `ConfirmDialog` | `patterns/ConfirmDialog.tsx` | Standardized confirmation modal | `open`, `onOpenChange`, `title`, `description`, `onConfirm`, `extraActions` | `<ConfirmDialog open={...} title="Discard?" onConfirm={...} />` |
| `EmptyState` | `patterns/EmptyState.tsx` | Empty view placeholder with CTA | `icon`, `title`, `description`, `action` | `<EmptyState title="No document open" />` |
| `ErrorState` | `patterns/ErrorState.tsx` | Accessible error card with retry | `title`, `message`, `code`, `onRetry`, `actions` | `<ErrorState title="Error" message="Corrupt PDF" onRetry={retry} />` |
| `FileDropZone` | `patterns/FileDropZone.tsx` | Drag-and-drop + file browse target | `accept`, `multiple`, `title`, `hint`, `onFilesSelected` | `<FileDropZone onFilesSelected={openFiles} />` |
| `ListItem` | `patterns/ListItem.tsx` | Selectable list row with icon/trailing | `title`, `subtitle`, `leading`, `trailing`, `selected` | `<ListItem title="Page 1" selected />` |
| `Panel` | `patterns/Panel.tsx` | Docked or standalone panel container | `position: 'left' \| 'right' \| 'standalone'`, `scrollable`, `.Header` | `<Panel position="right"><Panel.Header title="Properties" /></Panel>` |
| `PanelHeader` | `patterns/PanelHeader.tsx` | Panel header with title/subtitle/actions | `title`, `subtitle`, `actions` | `<PanelHeader title="Annotations" />` |
| `ProgressDialog` | `patterns/ProgressDialog.tsx` | Modal progress bar with cancel | `open`, `title`, `message`, `progress`, `onCancel` | `<ProgressDialog open title="OCR" progress={40} />` |
| `PropertyRow` | `patterns/PropertyRow.tsx` | Label + control inspector row | `label`, `description`, `htmlFor`, `control` | `<PropertyRow label="Invert" control={<Switch />} />` |
| `ScreenState` | `patterns/ScreenState.tsx` | Ready / Empty / Loading (Skeleton) / Error wrapper | `status`, `loadingVariant: 'pages' \| 'grid' \| 'list'`, `empty`, `error` | `<ScreenState status="loading" loadingVariant="pages">...</ScreenState>` |
| `SearchField` | `patterns/SearchField.tsx` | Search input with clear action | `value`, `onValueChange`, `onClear`, `placeholder` | `<SearchField value={q} onValueChange={setQ} />` |
| `Sidebar` | `patterns/Sidebar.tsx` | Left sidebar + optional icon rail | `rail`, `collapsed`, `.Rail` | `<Sidebar rail={<Sidebar.Rail items={...} />}>...</Sidebar>` |
| `SidebarRail` | `patterns/SidebarRail.tsx` | Vertical icon rail with tooltips | `items`, `activeId`, `onSelectItem`, `footer` | `<SidebarRail items={items} activeId={active} />` |
| `StatusBar` | `patterns/StatusBar.tsx` | Bottom application status bar | `left`, `center`, `right` | `<StatusBar left={...} center={...} right={...} />` |
| `StepList` | `patterns/StepList.tsx` | Multi-step workflow progress list | `steps: Array<{ id, label, description?, status }>` | `<StepList steps={steps} />` |
| `Toolbar` | `patterns/Toolbar.tsx` | Horizontal/vertical action bar | `orientation`, `label`, `.Group` | `<Toolbar><Toolbar.Group>...</Toolbar.Group></Toolbar>` |
| `ToolbarGroup` | `patterns/ToolbarGroup.tsx` | Accessible group inside Toolbar | `label`, `children` | `<ToolbarGroup label="Zoom">...</ToolbarGroup>` |
| `ToolCard` | `patterns/ToolCard.tsx` | Interactive tool card for grids | `title`, `description`, `icon`, `badge`, `shortcut` | `<ToolCard title="OCR" icon={<Search />} />` |
| `ToolWorkspace` | `patterns/ToolWorkspace.tsx` | Shared layout shell for tool screens with state preview | `title`, `subtitle`, `onBack`, `actions`, `loadingVariant` | `<ToolWorkspace title="Merge PDFs" onBack={back}>...</ToolWorkspace>` |

---

## 6. Features (`src/renderer/features/*`)

All feature modules expose their public API strictly through `index.ts` and consume mock services behind `src/shared/domain` interfaces:

- `viewer` (`src/renderer/features/viewer/index.ts`): `DocumentTabs`, `ViewerCanvas`, `PdfPageView`, `PdfThumbnailItem`, `ViewerSidebarContent`, `ViewerStatusBar`, `ReadAloudBar`, `pdfjsEngine` (`PdfjsEngine`), `useViewerStore`, `mockDocumentService`
- `annotations` (`src/renderer/features/annotations/index.ts`): `PdfAnnotationOverlay`, `SelectionFloatingToolbar`, `AnnotationToolbar`, `AnnotationsSidebarPanel`, `CommentsPanel` (threaded replies, resolve/reopen, live BroadcastChannel CRDT sync), `AnnotationExportDialog`, `formatDynamicStampLabel` (`STAMP_PRESETS`), `BroadcastReviewSyncProvider`, `screenPointToPdfPoint`, `pdfPointToScreenPoint`, `screenRectToPdfRect`, `pdfRectToScreenRect`, `domSelectionToScreenRects`, `useAnnotationStore`, `mockAnnotationService`
- `editing` (`src/renderer/features/editing/index.ts`): `EditToolbar`, `EditToolInspector`, `PdfEditOverlay`, `PropertiesPanel`, `useEditingStore`, `createContentEditCommand`
- `lookup` (`src/renderer/features/lookup/index.ts`): `LookupPopover` (live dictionary API + offline glossary/translation via `extras.lookup`), `mockLookupService`
- `ai` (`src/renderer/features/ai/index.ts`): `AiAssistantPanel` (indexing, multi-doc chat, Summarize, Outline, Audio Overview + Web Speech playback, clickable page + bbox citations), `useAiStore`, `mockAiAssistantService`
- `tools` (`src/renderer/features/tools/index.ts`): `AllToolsScreen` (rendered from `ToolRegistry`)
- `library` (`src/renderer/features/library/index.ts`): `LibraryScreen`
- `organize` (`src/renderer/features/organize/index.ts`): `MergeScreen`, `OrganizePagesScreen`
- `compare` (`src/renderer/features/compare/index.ts`): `CompareScreen` (Side-by-Side, Text Diff, RGBA Pixel Diff heatmap), `computeRgbaPixelDiff`, `renderComparePagePixelDiff`
- `security` (`src/renderer/features/security/index.ts`): `RedactScreen`, `ProtectScreen` (Encrypt/Unlock AES-256 & 128-bit RC4, encryption status inspection, Sanitize, Bates Numbering)
- `forms` (`src/renderer/features/forms/index.ts`): `FormBuilderScreen` (AcroForm list/add/fill/delete/flatten via `PdfFormService`), `PdfFormOverlay` (interactive in-viewer AcroForm field overlay)
- `signatures` (`src/renderer/features/signatures/index.ts`): `FillSignScreen` (Visual signature pad + typed signature + X.509 incremental save with placement & existing signature-field binding), `RequestSignaturesScreen`

- `ocr` (`src/renderer/features/ocr/index.ts`): `OcrScreen`
- `convert` (`src/renderer/features/convert/index.ts`): `ConvertToPdfScreen`, `OptimizeScreen`, `ExportScreen`, `WebCaptureScreen`, `PortfolioScreen`, `renderTabPagesToPng`
- `automation` (`src/renderer/features/automation/index.ts`): `ActionWizardScreen` (batch step composer + execution via `pro.runAutomation`)
- `accessibility` (`src/renderer/features/accessibility/index.ts`): `AccessibilityScreen` (PDF/UA audit, language/alt-text, reading-order reordering & auto-tagging)
- `preflight` (`src/renderer/features/preflight/index.ts`): `PreflightScreen` (PDF/A-2b, PDF/X-4, PDF/E-1, PDF/UA-1 validate & auto-fix)
- `print` (`src/renderer/features/print/index.ts`): `PrintProductionScreen` (CMYK plate toggles, Trim/Bleed box inspection, crop marks, overprint, press PDF export)
- `measure` (`src/renderer/features/measure/index.ts`): `MeasureScreen`, `CalibratedMeasureTool` (`calibratedMeasureTool` implementing `IMeasureTool` for distance, perimeter, Shoelace area)
- `command-palette` (`src/renderer/features/command-palette/index.ts`): `CommandPalette`
- `flashcards` (`src/renderer/features/flashcards/index.ts`): `FlashcardsScreen` (live highlight-to-flashcard deck + SQLite persistence), `ScholarToolsScreen` (BibTeX/APA/MLA Citations, Table-to-CSV export, Math OCR to LaTeX)
- `versions` (`src/renderer/features/versions/index.ts`): `VersionHistoryScreen` (create/list/restore immutable PDF version snapshots via `extras`)
- `plugins` (`src/renderer/features/plugins/index.ts`): `PluginManagerScreen` (runtime plugins discovery, permission badges, enable/disable via `PluginHostService`)
- `settings` (`src/renderer/features/settings/index.ts`): `SettingsScreen` (Appearance, AI Providers, Auto-Updater & Crash Diagnostics)

---

## 7. Main Process Services & IPC Modules (`src/main/`)

- `SqliteDocumentRepository` (`src/main/db/sqliteRepository.ts`) + `FileDocumentRepository` (`src/main/db/fileRepository.ts`): WAL-mode `node:sqlite` (`DatabaseSync`) storage implementing `IDocumentRepository` (`documents`, `versions`, `flashcards`, `plugins`, `schema_migrations`), including automatic migration from legacy `library.json`.
- `PdfFormService` (`src/main/services/pdfFormService.ts`) + `forms.ipc.ts`: AcroForm field discovery, filling, creation (`text`, `checkbox`, `radio`, `dropdown`, `date`, `signature`), deletion (`deleteField`), and flattening via `pdf-lib`.
- `PdfSignatureService` (`src/main/services/pdfSignatureService.ts`) + `security.ipc.ts`: Visual signature placement (`applyVisualSignature`), X.509 PKCS#7 detached certificate signing with true PDF incremental updates (`signDocument`, supporting new or existing `fieldName`), PFX/P12 loading via `node-forge`, and signature hash verification (`listSignatures`).
- `PdfSecurityService` (`src/main/services/pdfSecurityService.ts`) + `security.ipc.ts`: Security inspection (`inspectSecurity`), AES-256 & 128-bit encryption/decryption (`@pdfsmaller/pdf-encrypt`, `@pdfsmaller/pdf-decrypt`), true content-stream/image redaction (`redactDocument`), metadata/JavaScript/AcroForm-action/embedded-file/OCG sanitization (`sanitizeDocument`), and Bates numbering (`applyBatesNumbering`).
- `PdfPreflightService` (`src/main/services/pdfPreflightService.ts`) + `pro.ipc.ts`: `IPreflightValidator` compliance validation & auto-fix for `pdfa-2b`, `pdfx-4`, `pdfe-1`, `pdfua-1` (XMP metadata, OutputIntents, TrimBox/BleedBox, MarkInfo/Lang, JS stripping).
- `PdfProToolsService` (`src/main/services/pdfProToolsService.ts`) + `pro.ipc.ts`: PDF/UA accessibility audit & tagging (`auditAccessibility`, `fixAccessibility` with `/StructTreeRoot`, `/Alt`, `/Lang`, reading order) and print production box/colorspace inspection & press-ready export (`inspectPrint`, `exportPressPdf` with bleed/crop marks/overprint).
- `ActionWizardService` (`src/main/services/actionWizardService.ts`) + `pro.ipc.ts`: Built-in `IActionStep` handlers registered in `ActionStepRegistry` (`convert.ocr`, `pro.preflight`, `convert.optimize`, `protect.sanitize`, `protect.bates`, `edit.watermark`, `pro.accessibility`, `forms.flatten`) with sequential batch execution (`automation:runAction`).
- `AiPipelineService` (`src/main/services/aiPipelineService.ts`) + `LocalEmbeddingStore` (`src/main/services/localEmbeddingStore.ts`) + `aiProviders.ts` + `ai.ipc.ts`: PDF text+bbox chunking (~350 tokens with overlap), local vector persistence (`IEmbeddingStore`), Ollama & cloud (`OpenAI` / `Anthropic` / `Gemini`) `IAiProvider` adapters via `AiProviderRegistry`, grounded fallback RAG, summaries, outlines, multi-doc chat, and audio overview scripts (`ai:indexDocument`, `ai:ask`).
- `PdfCompareService` (`src/main/services/pdfCompareService.ts`) + `compare.ipc.ts`: `IComparer` real per-page PDF.js text extraction + LCS line diffing + SHA-256 content-stream structural comparison (`compare:run`, `compare:pickPdf`).
- `PdfExtrasService` (`src/main/services/pdfExtrasService.ts`) + `extras.ipc.ts`: Live dictionary/glossary lookup, BibTeX/APA/MLA citation export with DOI detection, PDF table-to-CSV extraction, math notation to LaTeX (`convertMathTextToLatex`), flashcards CRUD, and immutable version snapshot create/restore.
- `PluginHostService` (`src/main/services/pluginHostService.ts`) + `extras.ipc.ts`: Built-in `IPlugin` registry + user plugins from `userData/plugins/` loaded inside isolated `node:vm` contexts with permission-checked `IPluginContext`.
- `ShippingService` (`src/main/services/shippingService.ts`) + `extras.ipc.ts`: Electron `crashReporter` setup, uncaught exception/rejection crash logs in `userData/crashes/`, diagnostics inspection (`app:getDiagnostics`), and auto-update checks (`app:checkUpdates`).
- `pdfFileHelpers.ts` (`src/main/utils/pdfFileHelpers.ts`): `toUint8Array`, `atomicWriteBytes`, `parsePageRange`, `decodePdfString`, `readNumberArray`.
