# PDF Studio — System Architecture

> Reference specification for Main, Preload, Renderer, Workers, Domain Interfaces, IPC Contracts, SQLite Storage, AI Pipeline, Plugins, Performance, and Security.

---

## 1. High-Level Architecture

```mermaid
flowchart LR
  subgraph Renderer["Renderer Process (Sandboxed React + Zustand)"]
    UI["Features & Design System"]
    Cmd["CommandStack + ModeController"]
    Store["TanStack Query + Zustand Stores"]
  end

  subgraph Preload["Preload Script (contextBridge)"]
    Bridge["window.pdfStudio Typed Whitelisted API"]
  end

  subgraph Main["Electron Main Process"]
    IPC["Zod-Validated IPC Handlers"]
    Root["Composition Root (container.ts)"]
    Repo["Repositories & SettingsStore"]
    Workers["Worker Supervisor"]
  end

  subgraph UtilityWorkers["utilityProcess Workers"]
    WRender["Render Worker (PDF.js)"]
    WOcr["OCR Worker (Tesseract.js)"]
    WConvert["Convert / Edit / Security Worker"]
    WAi["AI / Embeddings Worker"]
  end

  subgraph Storage["Local Persistence & Files"]
    SQLite["SQLite (better-sqlite3)"]
    Files["PDF Files (Temp -> Atomic Rename)"]
  end

  UI --> Cmd
  Cmd --> Store
  Store --> Bridge
  Bridge -->|"IPC + Zod + Result<T, E>"| IPC
  IPC --> Root
  Root --> Repo
  Root --> Workers
  Workers --> WRender
  Workers --> WOcr
  Workers --> WConvert
  Workers --> WAi
  Repo --> SQLite
  WRender --> Files
  WConvert --> Files
```

---

## 2. Process Model

| Process | Responsibilities | Why Isolated Here |
|---|---|---|
| **Renderer** (`src/renderer`) | React UI, design system, virtualized page viewport, selection/annotation UI, `ModeController` UI state, `CommandStack` orchestration. | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Zero Node/filesystem access so untrusted PDF content cannot escape into OS APIs. |
| **Preload** (`src/preload/index.ts`) | Exposes strictly typed `window.pdfStudio` API via `contextBridge`. | Single auditable boundary between untrusted DOM and Electron IPC. |
| **Main** (`src/main`) | Window lifecycle, native dialogs/menus, `nativeTheme` sync, Zod IPC validation, SQLite (`better-sqlite3`), atomic file writes, worker supervision, plugin host. | Owns OS handles, database locks, and security policy enforcement. Never blocks the event loop with CPU-bound PDF parsing. |
| **Render Worker** (`utilityProcess`) | PDF.js parsing, page metrics, tile rasterization, text-span extraction with bounding boxes. | Heavy decoding and large PDF byte buffers stay off Main and Renderer; worker crashes recover without losing UI state. |
| **OCR Worker** (`utilityProcess`) | Tesseract.js recognition on page bitmaps, searchable text-layer synthesis. | Multi-second CPU-bound OCR runs concurrently with progress + cancellation tokens. |
| **Convert / Edit / Security Worker** (`utilityProcess`) | `pdf-lib` / `mupdf.js` (or non-AGPL engine) mutations: edit text, merge, organize, forms, X.509 signing, AES encryption, true redaction, sanitization, export. | Isolates native/WASM parsers against malformed PDFs and prevents UI stalls during large merges/exports. |
| **AI Worker** (`utilityProcess`) | Text chunking, embedding generation, vector similarity search, Ollama/cloud LLM requests. | Keeps network calls, model payloads, and vector math out of Renderer and Main. |

---

## 3. Segregated Domain Interfaces (`src/shared/domain`)

Following Interface Segregation and Dependency Inversion (`CLAUDE.md` section 5), features and main services depend solely on focused interfaces in `src/shared/domain/`:

| Interface | File | Responsibility |
|---|---|---|
| `IPageRenderer` | [rendering.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/rendering.ts) | Page count, page metrics, tile/page bitmap rendering, render cancellation |
| `ITextExtractor` | [rendering.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/rendering.ts) | Plain text and positioned `ITextSpan` extraction (`IBoundingBox`) |
| `IAnnotationReader` | [annotationEngine.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/annotationEngine.ts) | Read PDF annotations and geometry |
| `IAnnotationWriter` | [annotationEngine.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/annotationEngine.ts) | Create, update, delete annotations (`annotate` mode) |
| `IContentEditor` | [editing.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/editing.ts) | Edit text blocks, insert images, crop, watermarks, headers/footers (`edit` mode) |
| `IPageOrganizer` | [editing.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/editing.ts) | Merge, reorder, rotate, delete, extract pages (`edit` mode) |
| `IOcrEngine` | [ocr.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/ocr.ts) | Recognize scanned page bitmaps into `IOcrPageResult` |
| `IConverter` | [conversion.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/conversion.ts) | Convert Office, HTML, URL, images, Markdown into PDF |
| `IExporter` | [conversion.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/conversion.ts) | Export PDF to Word, Excel, PowerPoint, HTML, images, text |
| `IFormEngine` | [forms.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/forms.ts) | List, fill, create, and flatten AcroForm fields |
| `ISigner` | [security.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/security.ts) | List/verify X.509 signatures and incrementally sign PDFs |
| `IEncryptor` | [security.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/security.ts) | AES-128 / AES-256 encryption, permission flags, password verification |
| `IRedactor` | [security.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/security.ts) | Permanently strip underlying glyphs, vectors, and metadata in regions |
| `ISanitizer` | [security.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/security.ts) | Remove metadata, JavaScript, embedded files, and hidden layers |
| `IComparer` | [compare.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/compare.ts) | Text diff and pixel diff comparison across two PDFs |
| `IAiProvider` | [aiEngine.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/aiEngine.ts) | Grounded chat completion and embedding generation |
| `IEmbeddingStore` | [aiEngine.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/aiEngine.ts) | Persist and query chunk embeddings with page + bbox metadata |
| `IPreflightValidator` | [pro.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/pro.ts) | Validate and auto-fix PDF/A, PDF/X, PDF/E, PDF/UA standards |
| `IMeasureTool` | [pro.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/pro.ts) | Calibrated distance, perimeter, and polygon area calculations |
| `IActionStep` | [automation.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/automation.ts) | Parameter validation and execution of a single Action Wizard step |
| `IPlugin` | [plugin.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/plugin.ts) | Sandboxed plugin lifecycle (`activate`, `deactivate`) |
| `ICommand` | [command.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/command.ts) | Undoable, serializable command tagged with `'annotate' \| 'edit'` |
| `IModeController` | [modeController.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/modeController.ts) | Enforces Read/Edit boundaries and unsaved-changes exit checks |
| `IDocumentRepository` | [repository.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/repository.ts) | Library, recents, document metadata, and local version snapshots |
| `ISettingsStore` | [theme.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/theme.ts) | Persistent user settings (`theme`, shortcuts, AI provider) |

---

## 4. Open/Closed Registries (`src/shared/domain`)

All extension points extend `BaseRegistry<T>` ([registries.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/registries.ts)) or implement `IToolRegistry` ([toolRegistry.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/toolRegistry.ts)). Adding new capabilities requires registering an implementation in the composition root or plugin context—never editing `switch` statements in existing UI or service code.

1. `ToolRegistry` (`toolRegistry.ts`) — Tools rendered in Edit toolbar, All Tools grid, Command Palette, and Action Wizard.
2. `ExporterRegistry` (`registries.ts`) — Output exporters keyed by `id` (`docx`, `xlsx`, `pptx`, `html`, `png`, `markdown`, plugin exporters).
3. `OcrEngineRegistry` (`registries.ts`) — Pluggable OCR backends (Tesseract.js default, optional cloud/native engines).
4. `AiProviderRegistry` (`registries.ts`) — Ollama local provider + OpenAI / Anthropic / Gemini adapters.
5. `ActionStepRegistry` (`registries.ts`) — Composable workflow steps for Action Wizard.
6. `AnnotationTypeRegistry` (`registries.ts`) — Supported annotation primitives (`highlight`, `ink`, `stamp`, etc.).
7. `PluginRegistry` (`registries.ts`) — Installed/active plugins and their scoped registrations.

---

## 5. Concrete Implementation Map & Licensing

| Interface(s) | Primary Library | License | AGPL Flag & Non-AGPL Alternative |
|---|---|---|---|
| `IPageRenderer`, `ITextExtractor` | **PDF.js** (`pdfjs-dist`) | Apache-2.0 | Permissive; safe for commercial/closed distribution. |
| `IAnnotationReader`, `IAnnotationWriter`, `IPageOrganizer`, `IFormEngine` | **pdf-lib** + **PDF.js** | MIT / Apache-2.0 | Permissive. |
| `IContentEditor`, `IRedactor`, `ISanitizer`, `IPreflightValidator` | **mupdf.js** | **AGPL-3.0 (Copyleft)** | **FLAGGED AGPL:** Kept strictly behind domain interfaces in an isolated worker adapter. **Non-AGPL alternatives:** **PDFium** (`pdfium-wasm` / native C++ N-API wrapper, BSD-3-Clause / Apache-2.0) for editing/redaction + **QPDF** (Apache-2.0) for structural sanitization and stream rewriting. |
| `IConverter`, `IExporter`, `IPreflightValidator` (Print/PDF-X) | **Ghostscript** (optional) / **LibreOffice** / **Chromium `printToPDF`** | **Ghostscript is AGPL-3.0** | **FLAGGED AGPL:** Do not bundle Ghostscript in proprietary builds. **Non-AGPL alternatives:** **PDFium** (BSD/Apache-2.0) for raster export, **Electron `BrowserWindow.webContents.printToPDF`** (BSD) for HTML/Web Capture, **LibreOffice headless** (MPL-2.0) for Office -> PDF, **docx/exceljs/pptxgenjs** (MIT) for structured export, and **veraPDF** (MPL-2.0/GPL-3.0 dual, select MPL) for PDF/A validation. |
| `IOcrEngine` | **Tesseract.js** | Apache-2.0 | Permissive. |
| `ISigner` | **@signpdf/signpdf** + **node-forge** + **pdf-lib** | MIT / BSD-3-Clause | Permissive; uses byte-range placeholder + incremental append. |
| `IEncryptor` | **QPDF** (`@nicolo-ribaudo`/CLI or native N-API) | Apache-2.0 | Permissive AES-128/AES-256 encryption without AGPL. |
| `IComparer` | **PDF.js** + `pixelmatch` / `diff` | Apache-2.0 / ISC / BSD | Permissive. |
| `IAiProvider` | **Ollama** HTTP (`fetch`) / cloud SDKs | MIT / Apache-2.0 | Permissive. |
| `IEmbeddingStore`, `IDocumentRepository` | **better-sqlite3** | MIT | Permissive; runs in Main process only. |

---

## 6. IPC Contracts (`src/shared/contracts`)

Every IPC channel is declared in [channels.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/channels.ts), validated with Zod schemas on Main entry, and returns `Result<T, IAppError>`:

- **Theme & App** ([theme.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/theme.contract.ts), [app.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/app.contract.ts)): `theme:get`, `theme:set`, `theme:changed`, `app:getInfo`.
- **Documents & Rendering** ([document.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/document.contract.ts)): `document:openDialog`, `document:openPath`, `document:save`, `document:saveAs`, `document:close`, `document:listRecent`, `document:getMetrics`, `document:renderTile`, `document:extractText`.
- **Annotations** ([annotation.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/annotation.contract.ts)): `annotation:list`, `annotation:create`, `annotation:update`, `annotation:delete`, `annotation:export`.
- **Editing & Organize** ([editing.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/editing.contract.ts)): `editing:editText`, `editing:insertImage`, `editing:setCropBox`, `editing:applyWatermark`, `editing:applyHeaderFooter`, `editing:organizePages`, `editing:merge`.
- **Workers** ([workers.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/workers.contract.ts)): `worker:runOcr`, `worker:convert`, `worker:export`, `worker:progress`, `worker:cancel`.
- **Forms & Security** ([securityForms.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/securityForms.contract.ts)): `forms:list`, `forms:setField`, `forms:addField`, `forms:flatten`, `security:sign`, `security:encrypt`, `security:decrypt`, `security:redact`, `security:sanitize`.
- **Pro, AI, Library & Settings** ([proAi.contract.ts](file:///D:/stockapp/PDF%20Editor/src/shared/contracts/proAi.contract.ts)): `compare:run`, `preflight:validate`, `preflight:autoFix`, `automation:runAction`, `ai:indexDocument`, `ai:ask`, `library:listVersions`, `library:restoreVersion`, `plugins:list`, `plugins:toggle`, `settings:get`, `settings:update`.

---

## 7. SQLite Schema & Migrations (`src/main/db`)

Stored in `app.getPath('userData')/pdf-studio.db` via `better-sqlite3` with WAL mode (`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`). Versioned sequentially via `schema_migrations`:

```sql
-- Migration 001_initial.sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS library (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  root_path TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  library_id TEXT REFERENCES library(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL UNIQUE,
  sha256 TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 0,
  current_page INTEGER NOT NULL DEFAULT 1,
  zoom_percent INTEGER NOT NULL DEFAULT 100,
  has_signatures INTEGER NOT NULL DEFAULT 0,
  last_opened_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  color TEXT
);

CREATE TABLE IF NOT EXISTS document_tags (
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (document_id, tag_id)
);

CREATE TABLE IF NOT EXISTS annotations (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  type TEXT NOT NULL,
  color TEXT NOT NULL,
  quote TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL,
  tag_id TEXT REFERENCES tags(id) ON DELETE SET NULL,
  rects_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS flashcards (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  annotation_id TEXT REFERENCES annotations(id) ON DELETE SET NULL,
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  page_number INTEGER NOT NULL,
  mastered INTEGER NOT NULL DEFAULT 0,
  next_review_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  author TEXT NOT NULL,
  summary TEXT NOT NULL,
  snapshot_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS signatures (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  signer_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  cert_fingerprint TEXT NOT NULL,
  valid INTEGER NOT NULL DEFAULT 1,
  signed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS plugins (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  installed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_embeddings (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  bbox_json TEXT NOT NULL,
  vector_blob BLOB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_annotations_doc_page ON annotations(document_id, page_number);
CREATE INDEX IF NOT EXISTS idx_versions_doc ON versions(document_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_embeddings_doc ON ai_embeddings(document_id);
```

---

## 8. Command + Undo System & ModeController

- Every user mutation implements `ICommand<T>` ([command.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/command.ts)) with `execute()`, `undo()`, `serialize()`, and explicit `mode: 'annotate' | 'edit'`.
- `CommandStack` ([commandStack.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/commandStack.ts)) routes every `execute`, `undo`, and `redo` through `ModeController` ([modeController.ts](file:///D:/stockapp/PDF%20Editor/src/shared/domain/modeController.ts)).
- In default **Read mode**, `ModeController.assertCanExecute(cmd)` permits `'annotate'` commands (highlights, notes, ink, shapes, stamps, bookmarks) and rejects `'edit'` commands with `{ code: 'MODE_VIOLATION' }`.
- **Edit mode** is entered only via the Edit button or `Ctrl+E`. Exiting with `hasUnsavedChanges: true` requires user confirmation (`Save` / `Discard` / `Cancel`).

---

## 9. AI Pipeline

1. **Extraction**: `ITextExtractor.extractTextSpans` extracts text runs + PDF coordinates (`IBoundingBox`) per page inside the Render worker.
2. **Chunking**: AI Worker groups spans into ~350-token overlapping chunks while preserving union bounding boxes per chunk (`IAiChunk`).
3. **Embeddings**: `IAiProvider.embed` generates vectors locally via Ollama (`nomic-embed-text`) or the configured cloud provider and persists them via `IEmbeddingStore` (`ai_embeddings` table).
4. **Retrieval & Grounded Q&A**: User queries are embedded, top-$K$ chunks retrieved via cosine similarity, and passed to `IAiProvider.complete` with instructions to emit structured `IAiCitation` entries (`pageNumber` + `IBoundingBox`) so clicking a citation scrolls and highlights the exact region on the PDF page.

---

## 10. Plugin API

- **Manifest**: JSON descriptor (`id`, `name`, `version`, `description`, `permissions[]`, `entry`).
- **Permissions**: Explicit allowlist (`read:document`, `write:annotations`, `register:tool`, `register:panel`, `register:exporter`, `register:actionStep`).
- **Sandbox**: Plugins load inside an isolated worker/VM context receiving only a scoped `IPluginContext` proxy—never raw `electron`, `fs`, or `process` handles.
- **Extension Points**: `registerTool`, `registerSidebarPanel`, `registerExporter`, and `registerActionStep` push into `ToolRegistry`, `ExporterRegistry`, and `ActionStepRegistry`.

---

## 11. Composition Roots (Dependency Injection)

- **Main process**: [container.ts](file:///D:/stockapp/PDF%20Editor/src/main/services/container.ts) constructs concrete repositories, `SettingsStore`, `ThemeService`, worker supervisors, and PDF/OCR/AI engine implementations, injecting them into IPC handlers (`src/main/ipc/*`).
- **Renderer process**: [AppProviders.tsx](file:///D:/stockapp/PDF%20Editor/src/renderer/app/providers/AppProviders.tsx) constructs `ModeController`, `ToolRegistry`, `ShortcutRegistry`, and service adapters (real IPC proxies in production; mock implementations in Prompt 1 / tests).

---

## 12. Performance, Security Threat Model & Testing Strategy

### Performance Plan
- **Virtualization**: Page list and thumbnail rail render only visible items ± 2 overscan pages.
- **Tile Cache**: LRU bitmap cache keyed by `(documentId, pageNumber, scale, tileRect)` with memory budget cap and `cancelRender` on fast scroll.
- **Sub-2s First Page (500MB / 1000 pages)**: Byte-range streaming (`PDF.js` range/chunked loader) avoids reading the full file into memory before displaying Page 1.

### Security Threat Model (Malicious PDFs)
- **Electron Hardening**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP (`object-src 'none'`), `will-navigate` and `setWindowOpenHandler` blocked.
- **Active Content Disabled**: PDF JavaScript (`/JS`), `/Launch` actions, and embedded executables are disabled and surfaced for sanitization.
- **Parser Isolation & Resource Caps**: Untrusted PDF bytes are parsed inside `utilityProcess` workers with timeout/memory guards; IPC payloads are validated by Zod schemas; file paths are canonicalized against open-dialog/user-approved handles.
- **Atomic & Signature-Safe Saves**: Writes stream to a temp file and atomically rename (`write temp -> rename`). Signed documents use incremental append-only writes so existing byte ranges remain valid.

### Testing Strategy
- **Unit Tests (Vitest)**: Every service, `ModeController`, `CommandStack` (execute/undo/redo), all 7 registries, and Zod IPC contracts.
- **Component Tests (React Testing Library)**: Every design-system primitive and pattern across Light & Dark themes and keyboard navigation.
- **E2E Tests (Playwright + Electron)**: Core end-to-end flows (`open -> highlight -> save`, `Edit mode -> edit text -> save`, `redact -> apply`, `merge`).
