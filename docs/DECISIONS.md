# Architecture Decision Records (ADRs)

## ADR-001: Segregated Interfaces + Worker Isolation for AGPL Engines
- **Context:** PDF content editing, true glyph redaction, and print preflight often rely on `mupdf.js` or Ghostscript (AGPL-3.0), whereas viewing and basic structure manipulation use Apache-2.0/MIT libraries (`PDF.js`, `pdf-lib`).
- **Decision:** Keep all PDF engines behind small interfaces in `src/shared/domain/` (`IPageRenderer`, `IContentEditor`, `IRedactor`, etc.) and execute them inside `utilityProcess` workers. Document non-AGPL alternatives (`PDFium` + `QPDF` + `LibreOffice` + `veraPDF`).
- **Consequences:** Licensing swaps require replacing only the adapter wired in `src/main/services/container.ts`, with zero renderer changes.

## ADR-002: Enforce Read/Edit Mode at `ModeController` & `CommandStack`
- **Context:** Accidental content mutations during reading/review are a major usability hazard in PDF editors.
- **Decision:** Every mutation is a mode-tagged `ICommand` (`'annotate' | 'edit'`) executed through `CommandStack` -> `ModeController`. `'edit'` commands are rejected with `MODE_VIOLATION` unless Edit mode is explicitly active.
- **Consequences:** Read/Edit guarantees hold even for keyboard shortcuts, command palette invocations, and plugins, not just UI button visibility.

## ADR-003: Data-Driven Open/Closed Registries
- **Context:** Toolbar buttons, All Tools grid, Command Palette, Action Wizard, Exporters, OCR engines, and AI providers all surface overlapping tool metadata.
- **Decision:** Centralize extension points in `BaseRegistry` and `ToolRegistry` (`src/shared/domain/`).
- **Consequences:** Adding a feature or plugin never edits central `switch` statements and automatically populates all discovery surfaces.

## ADR-004: Zod-Validated IPC with Typed `Result<T, IAppError>`
- **Context:** Renderer is sandboxed and handles untrusted UI inputs and PDF metadata.
- **Decision:** Define every IPC channel schema in `src/shared/contracts/` with Zod and wrap responses in `Result<T, IAppError>` instead of throwing across IPC.
- **Consequences:** Malformed payloads fail predictably at the Main boundary and UI error handling flows uniformly through `Toast` and `ErrorState`.

## ADR-005: `better-sqlite3` in Main Process Only + Atomic File Saves
- **Context:** Library metadata, annotations, tags, flashcards, versions, and AI chunk embeddings require fast relational + blob queries, while PDF saves must survive power loss or crashes without corrupting documents or breaking signatures.
- **Decision:** Keep `better-sqlite3` (WAL mode) exclusively in the Main process; write modified PDFs to a temporary file followed by atomic `rename()`, using incremental append when digital signatures exist.
- **Consequences:** No native SQLite bindings in Renderer/Preload and durable document writes.

## ADR-006: Local-First AI Pipeline with Pluggable Cloud Providers
- **Context:** Sensitive contracts and legal PDFs often cannot leave the user's machine, while other users prefer frontier cloud models.
- **Decision:** Compute text chunks (`IBoundingBox`) and vector embeddings locally via Ollama (or configured `IAiProvider`) stored in SQLite, querying via `AiProviderRegistry`.
- **Consequences:** Offline RAG with exact page + bounding-box citations works out of the box and supports swapping providers in Settings.

## ADR-007: CSS Custom Property Tokens Without `dark:` Prefixes
- **Context:** Maintaining identical Light and Dark parity across 40+ primitives, patterns, and feature screens.
- **Decision:** Define `--color-*` tokens under `[data-theme="light"]` and `[data-theme="dark"]` in `tokens.css`, restrict Tailwind colors to semantic classes in `tailwind.preset.ts`, and forbid `dark:` prefixes and raw colors.
- **Consequences:** Theme switching (including OS `nativeTheme` sync) happens instantaneously via `data-theme` on `<html>` with guaranteed palette consistency.
