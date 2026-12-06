# PDF Studio — Project Progress & Agent Handoff Tracker

> **Purpose:** Give this file to any teammate or AI agent to continue development seamlessly from the exact current state.
> **Required Reading First:**
> 1. [CLAUDE.md](./CLAUDE.md) — Single source of truth for rules, design tokens, folder boundaries, SOLID, security, and DoD.
> 2. [PROMPTS.md](./PROMPTS.md) — Master prompt and Phase 1–10 roadmap.
> 3. [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) & [docs/DECISIONS.md](./docs/DECISIONS.md) — System architecture, SQLite DDL, non-AGPL engine map, and ADRs.
> 4. [docs/COMPONENTS.md](./docs/COMPONENTS.md) — Registry of all design-system primitives, patterns, hooks, domain services, and features.

---

## 1. Current Status Overview

### Progress Summary (Done vs Pending)
- **Overall Roadmap (13 milestones: Prompts 0–2 + Phases 1–10):** **13 Done (100%)** | **0 Pending (0%)**
- **Implementation Phases (Phases 1–10):** **10 of 10 Done (100%)** | **0 of 10 Pending (0%)**
- **Done:** Prompt 0 (Bootstrap & Design System), Prompt 1 (All UI Screens), Prompt 2 (Architecture & Contracts), Phase 1 (Viewer), Phase 2 (Read-Mode Annotations & Save), Phase 3 (ModeController & Shared Undo/Redo), Phase 4 (Edit Mode & Organize/Merge/Split/Extract), Phase 5 (OCR, Convert, Export, Compress, Web Capture Workers), Phase 6 (Forms, Signatures & Security), Phase 7 (Review & Compare), Phase 8 (AI Pipeline), Phase 9 (Pro Tools), Phase 10 (Extras, SQLite & Shipping)
- **Pending:** None (full roadmap complete)

| Milestone | Scope | Status | Verification |
|---|---|---|---|
| **Prompt 0** | Bootstrap Electron + React + TS strict + Tailwind + tokens + ThemeProvider + 20 primitives + 16 patterns + Storybook + `docs/COMPONENTS.md` | **Done** | Tested + Storybook built |
| **Prompt 1** | App shell + Read/Edit mode surfaces + all 20+ tool & extra screens (with mock services) | **Done** | Tested in Light & Dark |
| **Prompt 2** | `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, 25 domain interfaces, 7 registries, `CommandStack`, full Zod IPC contracts | **Done** | Unit + contract tests pass |
| **Phase 1** | Real PDF Viewer (`pdfjs-dist` worker, Open dialog, drag-drop, OS open-with, recents, virtualized ±2 pages, selectable `TextLayer`, zoom, view modes, thumbnails, outline, search, tabs, split view) | **Done** | Tested (`viewer.test.tsx`, `documentFileService.test.ts`) |
| **Phase 2** | Read-mode annotations (`pdf-lib` real `/Annots` read/write, screen ↔ PDF coordinate mapping, selection floating toolbar, ink/shapes/stamps/notes/callouts/voice/bookmarks, tags, export, atomic save `Ctrl+S`/`Ctrl+Shift+S`) | **Done** | Tested (`pdfAnnotationService.test.ts`, `annotations.test.tsx`) |
| **Phase 3** | `ModeController` wiring (`Edit` / `Ctrl+E`, `assertCanRunTool` mode guard, `Save / Save As / Discard / Cancel` unsaved-changes dialog, shared reactive `CommandStack` undo/redo) | **Done** | Tested (`modeController.test.ts`, `AppShell.test.tsx`) |
| **Phase 4** | Real Edit mode (`PdfEditingService` via `pdf-lib`: text edit with font matching & reflow, insert image, `/Link` annotations, header/footer, watermark, background, crop, organize pages, merge, split, extract) | **Done** | Tested (`pdfEditingService.test.ts`, `editing.test.tsx`) |
| **Phase 5** | `utilityProcess` workers (`ocrWorker.js`, `convertWorker.js`): Tesseract.js OCR + searchable text layer, convert DOCX/XLSX/MD/HTML/PNG/JPEG -> PDF, export PDF -> DOCX/XLSX/PPTX/HTML/PNG/MD, compress PDF, Electron `BrowserWindow.printToPDF` Web Capture; live progress + cancel | **Done** | Tested (`ocrService.test.ts`, `convertExportService.test.ts`) |
| **Phase 6** | Forms (`PdfFormService` + `PdfFormOverlay` in-viewer filling + `FormBuilderScreen`), Fill & Sign, X.509 certificate signatures (`PdfSignatureService` incremental save + existing field binding), AES-256/128-bit encryption & inspect, true content-stream/region redaction (`PdfSecurityService`), sanitize, Bates numbering | **Done** | Tested (`pdfFormService.test.ts`, `pdfSignatureService.test.ts`, `pdfSecurityService.test.ts`, `securityForms.test.tsx`) |
| **Phase 7** | Review: comment threads (`replies` + `status` persisted in PDF `/Annots`), dynamic stamps (`DYNAMIC:*` author/timestamp presets), compare (`PdfCompareService` text LCS + structural diff + HTML5 Canvas RGBA pixel diff in `CompareScreen`), optional real-time review (`BroadcastReviewSyncProvider` CRDT merge behind `IReviewSyncProvider`) | **Done** | Tested (`pdfCompareService.test.ts`, `pdfAnnotationService.test.ts`, `reviewAndCompare.test.tsx`) |
| **Phase 8** | AI: extraction -> chunking -> local embeddings (`LocalEmbeddingStore` / `IEmbeddingStore`), Q&A with page + bbox citations (`AiAssistantPanel` + canvas highlight), summaries, outlines, multi-doc chat, audio overview + Web Speech playback; Ollama & cloud (`OpenAI`/`Anthropic`/`Gemini`) `IAiProvider` via `AiProviderRegistry` | **Done** | Tested (`aiPipelineService.test.ts`, `aiAssistant.test.tsx`) |
| **Phase 9** | Pro tools: Action Wizard execution (`ActionWizardService` / `IActionStep` in `ActionStepRegistry`), accessibility checker + PDF/UA tagging + reading order (`PdfProToolsService`), PDF/A-X-E-UA preflight (`PdfPreflightService` / `IPreflightValidator`), print production (`inspectPrint` + `exportPressPdf`), and calibrated measurement (`CalibratedMeasureTool` / `IMeasureTool`) | **Done** | Tested (`proToolsService.test.ts`, `proTools.test.tsx`) |
| **Phase 10** | Extras + shipping: SQLite (`node:sqlite` WAL `DatabaseSync`) migration (`SqliteDocumentRepository` migrating `library.json`), live flashcards/lookup/citations/table-to-CSV/math-OCR (`PdfExtrasService` + `ScholarToolsScreen`), version history snapshots, sandboxed plugin host (`PluginHostService` via `node:vm`), crash reporting & auto-update (`ShippingService`), `electron-builder.yml` installers & code-signing config, core flows E2E suite + Playwright Electron runner | **Done** | Tested (`phase10Extras.test.ts`, `coreFlows.e2e.test.ts`, `phase10Extras.test.tsx`) |

---

## 2. Verified Baseline (As of Phase 10 Completion)

All commands ran and exited with code `0` after the final Phase 10 edit:
- `npm run typecheck` (`tsc --noEmit`): **0 errors**
- `npm run lint` (`eslint .`): **0 errors, 0 warnings**
- `npm test` (`vitest run`): **28 test files, 89 tests passed**
- `npm run build` (`electron-vite build`):
  - `out/main/index.js` (`250.56 kB`)
  - `out/main/workers/ocrWorker.js` (`0.67 kB`)
  - `out/main/workers/convertWorker.js` (`1.02 kB`)
  - `out/preload/index.js` (`30.60 kB`)
  - `out/renderer/index.html` (`0.42 kB`) + `out/renderer/assets/pdf.worker.min-CIqJB0yW.mjs` (`1,271.91 kB`) + `out/renderer/assets/index-BmgW0rfV.css` (`37.25 kB`) + `out/renderer/assets/index-BfA0Nikw.js` (`2,142.33 kB`)

---

## 3. Key Architecture & File Map

### Main Process (`src/main/`)
- [index.ts](src/main/index.ts): Window creation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), strict CSP (`worker-src 'self' blob:;`), OS `open-file` / CLI `argv` / `second-instance` handling.
- [services/container.ts](src/main/services/container.ts): Main-process DI composition root.
- [services/documentFileService.ts](src/main/services/documentFileService.ts): PDF inspection, sha256 fingerprint, full & byte-range reads.
- [services/pdfAnnotationService.ts](src/main/services/pdfAnnotationService.ts): `IAnnotationReader` + `IAnnotationWriter` via `pdf-lib` with atomic saves, comment thread replies, and review status persistence.
- [services/pdfCompareService.ts](src/main/services/pdfCompareService.ts): `IComparer` real per-page PDF.js text extraction + LCS diffing + SHA-256 content-stream structural comparison.
- [services/pdfEditingService.ts](src/main/services/pdfEditingService.ts): Text edit + font match + reflow, image insert, `/Link`, watermark, header/footer, background, crop, organize, merge, split, extract.
- [services/ocrService.ts](src/main/services/ocrService.ts): `TesseractOcrEngine` + `OcrJobService` (searchable invisible text layer).
- [services/convertExportService.ts](src/main/services/convertExportService.ts): Office/image/MD/HTML conversion, DOCX/XLSX/PPTX/HTML/PNG/MD export, and PDF compression.
- [services/pdfFormService.ts](src/main/services/pdfFormService.ts): AcroForm discovery, filling, field creation, deletion, and flattening via `pdf-lib`.
- [services/pdfSignatureService.ts](src/main/services/pdfSignatureService.ts): Fill & Sign visual signatures + X.509 PKCS#7 detached certificate signing with true PDF incremental updates (`node-forge`) and SHA-256 verification.
- [services/pdfSecurityService.ts](src/main/services/pdfSecurityService.ts): Security inspection, AES-256/128-bit encryption & decryption (`@pdfsmaller/pdf-encrypt` / `@pdfsmaller/pdf-decrypt`), true content-stream/region redaction, sanitization, and Bates numbering.
- [services/webCaptureService.ts](src/main/services/webCaptureService.ts): Sandboxed hidden `BrowserWindow.printToPDF`.
- [services/localEmbeddingStore.ts](src/main/services/localEmbeddingStore.ts): Atomic JSON `IEmbeddingStore` with cosine similarity + multi-document retrieval and deterministic local embedding fallback.
- [services/aiProviders.ts](src/main/services/aiProviders.ts): `OllamaAiProvider` and `CloudAiProvider` (`openai`, `anthropic`, `gemini`) registered in `AiProviderRegistry`.
- [services/aiPipelineService.ts](src/main/services/aiPipelineService.ts): PDF text+bbox chunking, indexing, grounded Q&A with page + bbox citations, summaries, outlines, multi-doc chat, and audio overview scripts.
- [services/pdfPreflightService.ts](src/main/services/pdfPreflightService.ts): `IPreflightValidator` PDF/A-2b, PDF/X-4, PDF/E-1, PDF/UA-1 compliance validation and auto-fix.
- [services/pdfProToolsService.ts](src/main/services/pdfProToolsService.ts): PDF/UA accessibility audit & structure tagging + print production box/colorspace inspection and press PDF export.
- [services/actionWizardService.ts](src/main/services/actionWizardService.ts): `ActionStepRegistry` batch step execution (`pro.preflight`, `protect.sanitize`, `protect.bates`, `convert.optimize`, `edit.watermark`, `pro.accessibility`, `forms.flatten`, `convert.ocr`).
- [services/pdfExtrasService.ts](src/main/services/pdfExtrasService.ts): Live dictionary API + offline glossary/translations (`lookupTerm`), BibTeX/APA/MLA citations, `pdfjs-dist` table-to-CSV export, `convertMathTextToLatex`, flashcards CRUD, and immutable version snapshot create/restore.
- [services/pluginHostService.ts](src/main/services/pluginHostService.ts): Built-in `IPlugin` registry + user plugins from `userData/plugins/*.json|.js` isolated inside `node:vm` contexts with permission-checked `IPluginContext`.
- [services/shippingService.ts](src/main/services/shippingService.ts): Electron `crashReporter`, local `userData/crashes/*.log` uncaught error logging, diagnostics report, and auto-update feed check.
- [workers/workerManager.ts](src/main/workers/workerManager.ts): Supervises `utilityProcess.fork` workers (`ocr.worker.ts`, `convert.worker.ts`), streams `worker:progress`, handles `worker:cancel`.
- [db/sqliteRepository.ts](src/main/db/sqliteRepository.ts) & [db/documentRepository.ts](src/main/db/documentRepository.ts): WAL-mode `node:sqlite` `DatabaseSync` `IDocumentRepository` (`documents`, `versions`, `flashcards`, `plugins`, `schema_migrations`) with automatic one-time migration from `userData/library.json`.
- [ipc/](src/main/ipc/): `theme.ipc.ts`, `app.ipc.ts`, `document.ipc.ts`, `annotation.ipc.ts`, `ai.ipc.ts`, `compare.ipc.ts`, `editing.ipc.ts`, `extras.ipc.ts`, `forms.ipc.ts`, `pro.ipc.ts`, `security.ipc.ts`, `workers.ipc.ts`.

### Shared (`src/shared/`)
- [domain/](src/shared/domain/): All 25 segregated interfaces (`IPageRenderer`, `ITextExtractor`, `IAnnotationReader`, `IAnnotationWriter`, `IContentEditor`, `IPageOrganizer`, `IOcrEngine`, `IConverter`, `IExporter`, `IFormEngine`, `ISigner`, `IEncryptor`, `IRedactor`, `ISanitizer`, `IComparer`, `IAiProvider`, `IEmbeddingStore`, `IPreflightValidator`, `IMeasureTool`, `IActionStep`, `IPlugin`, `ICommand`, `IModeController`, `IDocumentRepository`, `ISettingsStore`), `ModeController`, `CommandStack`, `ToolRegistry`, `ShortcutRegistry`, and `BaseRegistry` subclasses.
- [contracts/](src/shared/contracts/): Zod schemas + `IPC_CHANNELS` + `IPdfStudioApi` (`preload.ts`).

### Renderer (`src/renderer/`)
- [design-system/](src/renderer/design-system/): `tokens.css`, `tailwind.preset.ts`, `annotationColors.ts`, 22 primitives (`Textarea` & `Progress` added in Prompt 1), 19 patterns (`ScreenState`, `StatusBar`, `ToolWorkspace` added in Prompt 1).
- [app/AppShell.tsx](src/renderer/app/AppShell.tsx) & [app/ScreenRouter.tsx](src/renderer/app/ScreenRouter.tsx): Main shell, toolbars, sidebars, `CommandPalette`, `ConfirmDialog`, `LookupPopover`, `AnnotationExportDialog`.
- [features/viewer/](src/renderer/features/viewer/): `pdfjsEngine.ts` (`PDFDataRangeTransport`, 24-page LRU cache, outline, text search), `PdfPageView.tsx` (virtualized ±2 pages + `TextLayer`), `PdfThumbnailItem.tsx`, `ViewerCanvas.tsx`, `ViewerStatusBar.tsx`.
- [features/annotations/](src/renderer/features/annotations/): `coordinateMapping.ts`, `dynamicStamps.ts`, `reviewSync.ts`, `PdfAnnotationOverlay.tsx`, `SelectionFloatingToolbar.tsx`, `AnnotationToolbar.tsx`, `AnnotationsSidebarPanel.tsx`, `CommentsPanel.tsx`, `AnnotationExportDialog.tsx`.
- [features/compare/](src/renderer/features/compare/): `CompareScreen.tsx` & `pixelDiff.ts` (Side-by-Side, Text Diff, RGBA Pixel Diff).
- [features/ai/](src/renderer/features/ai/): `AiAssistantPanel.tsx`, `store.ts` wired to `ai:indexDocument` and `ai:ask` (multi-doc chat, summaries, outlines, audio overview, page+bbox citation highlighting).
- [features/editing/](src/renderer/features/editing/): `PdfEditOverlay.tsx`, `EditToolInspector.tsx`, `EditToolbar.tsx`, `PropertiesPanel.tsx`, `commands.ts`.
- [features/convert/](src/renderer/features/convert/), [features/ocr/](src/renderer/features/ocr/), [features/organize/](src/renderer/features/organize/): Wired to real Main services & workers.
- [features/forms/](src/renderer/features/forms/), [features/signatures/](src/renderer/features/signatures/), [features/security/](src/renderer/features/security/): `FormBuilderScreen`, `PdfFormOverlay`, `FillSignScreen`, `RequestSignaturesScreen`, `ProtectScreen`, and `RedactScreen` wired to real Main services & IPC.
- [features/settings/](src/renderer/features/settings/): `SettingsScreen` (theme, shortcuts, AI provider / model / endpoint / API key configuration, Updates & Diagnostics).
- [features/automation/](src/renderer/features/automation/), [features/accessibility/](src/renderer/features/accessibility/), [features/preflight/](src/renderer/features/preflight/), [features/print/](src/renderer/features/print/), [features/measure/](src/renderer/features/measure/): Pro tools (`ActionWizardScreen`, `AccessibilityScreen`, `PreflightScreen`, `PrintProductionScreen`, `MeasureScreen` + `CalibratedMeasureTool`) wired to Main Pro services & IPC.
- [features/flashcards/](src/renderer/features/flashcards/), [features/lookup/](src/renderer/features/lookup/), [features/versions/](src/renderer/features/versions/), [features/plugins/](src/renderer/features/plugins/): `FlashcardsScreen` (live highlight deck + SQLite persistence), `ScholarToolsScreen` (Citations, Table-to-CSV, Math OCR to LaTeX), `LookupPopover`, `VersionHistoryScreen`, and `PluginManagerScreen` wired via `extras` IPC.
- Packaging & E2E: [electron-builder.yml](electron-builder.yml) (Windows NSIS/portable, macOS DMG/zip notarization hooks, Linux AppImage/deb) & [e2e/playwright.electron.mjs](e2e/playwright.electron.mjs).

---

## 4. Handoff Notes & Gotchas for the Next Agent

1. **Always check `CLAUDE.md` & `docs/COMPONENTS.md` first**:
   - ESLint enforces **named exports only** inside `src/` (except `*.stories.tsx`), **no `any`**, **no `!`**, and strict import boundaries (`design-system` cannot import `features`; `renderer` cannot import `main`).
   - Use **only semantic Tailwind token classes** (`bg-app`, `bg-panel`, `bg-surface`, `bg-hover`, `bg-canvas`, `text-primary`, `text-secondary`, `text-muted`, `bg-accent`, `text-on-accent`, `border-default`, `border-strong`, `ring-focus`) — never raw colors or `dark:` prefixes.
   - Register every new reusable component, hook, IPC module, or service in `docs/COMPONENTS.md`.
2. **Launching Electron in IDE Terminals**:
   - `npm run dev` runs [scripts/electron-vite.mjs](scripts/electron-vite.mjs), which deletes `ELECTRON_RUN_AS_NODE` so Electron does not boot in Node-only mode when launched from VS Code / IDE terminals.
   - New `utilityProcess` worker entries must be added to `build.rollupOptions.input` in [electron.vite.config.ts](electron.vite.config.ts).
3. **`pdf-lib` in Vitest (`jsdom` realm)**:
   - Node `fs.readFile()` returns a `Buffer` whose `Uint8Array` prototype differs from `jsdom`'s `Uint8Array`. Always copy/wrap via `new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)` before passing bytes to `PDFDocument.load(...)` so both Electron Main and Vitest `jsdom` tests work.
4. **Packaging & Runtime Commands (All 10 Phases Complete)**:
   - Run the dev app with `npm run dev`.
   - Build production bundles and unpacked/installer binaries with `npm run build`, `npm run dist:dir`, or `npm run dist` (configured in [electron-builder.yml](electron-builder.yml); set `CSC_LINK` / `CSC_KEY_PASSWORD` for code signing).
   - Run full unit + integration + core-flows E2E verification with `npm test` (`src/main/services/coreFlows.e2e.test.ts` + all 28 suites) or launch the Playwright Electron runner (`npm run test:e2e`).
