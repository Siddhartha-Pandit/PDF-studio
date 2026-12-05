# PDF Studio — Prompts

Put `CLAUDE.md` in the root of your project first. Every prompt below assumes the AI follows it,
so you never have to repeat the rules about components, SOLID, colors or light/dark mode.

Run the prompts in order. After each one, check the result, commit, then run the next.
For follow-up work, use the short "Task Prompt" template at the bottom.

---

## Prompt 0 — Bootstrap the project and design system

```
Read CLAUDE.md fully and follow it for this and every future task.

Set up the project and the foundation everything else will reuse:
1. Scaffold Electron + electron-vite + React + TypeScript strict + Tailwind, using the folder structure in CLAUDE.md section 3.
2. Create the design tokens (tokens.css) exactly as in section 6, the Tailwind preset with semantic classes, and the cn() helper.
3. Build the ThemeProvider: Light / Dark / System, sets data-theme on <html>, syncs Electron nativeTheme via IPC, persists the choice.
4. Build ALL primitives listed in section 3 with cva variants, Radix where applicable, forwardRef, full accessibility, and Storybook stories in light and dark.
5. Build the patterns listed in section 3 from those primitives.
6. Create the ToolDefinition registry (section 4) with empty categories, the shortcuts map, the Command interface, and the ModeController (section 5).
7. Create docs/COMPONENTS.md and register everything you built.
8. Add scripts: dev, build, typecheck, lint, test, storybook.

Finish with the Definition of Done checklist.
```

---

## Prompt 1 — UI design (screens built from the component library)

```
Read CLAUDE.md and docs/COMPONENTS.md. Build every screen ONLY from existing primitives and patterns.
If a screen needs something missing, add it to the design system first (generic, reusable), register it, then use it.

App shell
- Top bar: app menu, document tabs (draggable, closable), Read | Edit mode switch, search, share, theme toggle.
- Left Sidebar with SidebarRail: Thumbnails, Outline/Bookmarks, Annotations, Attachments, Layers, Search results, Signatures.
- Center canvas (bg-canvas) with white pages, zoom, view modes (single, continuous, two-page, book), split view.
- Right contextual Panel: properties of selection, comments, AI assistant.
- Status bar: page X of Y input, zoom %, fit width/page, reading progress.

Read mode (default)
- Content is locked. Text selection shows a floating toolbar: highlight (5 annotation colors), underline, strikethrough, note, copy, define, translate, ask AI.
- Annotation tools: ink, shapes, stamps, callouts, voice note, bookmark.

Edit mode (only via Edit button or Ctrl+E)
- Accent 2px top border on canvas + "Editing" badge; Edit button becomes "Done Editing".
- Edit toolbar generated from the ToolDefinition registry: Edit Text, Edit Image, Add Text, Add Image, Link, Header/Footer, Watermark, Background, Crop, Organize Pages, Redact, Forms, Rich Media.
- Unsaved-changes dialog on exit (ConfirmDialog pattern).

Tool screens (each a feature folder, each reusing patterns like ToolCard, StepList, ProgressDialog, FileDropZone)
All Tools grid, Merge, Organize Pages, Compare, Redact (mark → review → apply), Form Builder, Fill & Sign (signature pad), Request Signatures, Protect, Optimize, OCR, Export, Web Capture, Portfolio, Action Wizard, Accessibility Checker, Preflight, Print Production, Measure, Library home.

Extras
Command palette (Ctrl+K, driven by the tool registry), focus mode, flashcards, lookup popover, annotation export dialog, version history timeline, plugin manager, settings (theme, shortcuts, AI provider), Read Aloud player.

States: empty, loading (Skeleton pages), error (corrupt file, wrong password) for every screen.
Use mock data and mock services behind interfaces so screens work before the real engines exist.
Verify each screen in Light and Dark. Update docs/COMPONENTS.md. Finish with the Definition of Done checklist.
```

---

## Prompt 2 — System architecture

```
Read CLAUDE.md. Write docs/ARCHITECTURE.md and the matching interface code in src/shared.

1. Mermaid diagram: Renderer → Preload → Main → utilityProcess workers → engines → SQLite/files.
2. Process model: what runs where and why (main, renderer, render/ocr/convert/ai workers).
3. Domain interfaces in src/shared/domain (small and segregated, per SOLID section 5):
   IPageRenderer, ITextExtractor, IAnnotationReader, IAnnotationWriter, IContentEditor, IPageOrganizer,
   IOcrEngine, IConverter, IExporter, IFormEngine, ISigner, IEncryptor, IRedactor, ISanitizer,
   IComparer, IAiProvider, IEmbeddingStore, IPreflightValidator, IMeasureTool, IActionStep, IPlugin,
   ICommand, IModeController, IDocumentRepository, ISettingsStore.
4. Registries for Open/Closed extension: ToolRegistry, ExporterRegistry, OcrEngineRegistry,
   AiProviderRegistry, ActionStepRegistry, AnnotationTypeRegistry, PluginRegistry.
5. Concrete implementation map (which library implements which interface) with license notes;
   flag AGPL (mupdf.js, Ghostscript) and give a non-AGPL alternative for each.
6. IPC contract: every channel in src/shared/contracts with zod schemas and Result types.
7. SQLite schema + migrations: library, documents, annotations, tags, flashcards, versions,
   signatures, workflows, plugins, settings.
8. Command + undo system with annotate/edit mode tagging, and the ModeController enforcement.
9. AI pipeline: extraction → chunking → local embeddings → Q&A with page + bounding-box citations; cloud or Ollama provider.
10. Plugin API: manifest, permissions, sandbox, extension points (tool, sidebar panel, exporter, action step).
11. Composition root: where concrete classes are wired (dependency injection).
12. Performance plan, security threat model (malicious PDFs), testing strategy.

Add a short ADR for each major decision in docs/DECISIONS.md.
```

---

## Prompt 3 — Implementation in Electron (run one phase at a time)

Send this once:

```
Read CLAUDE.md, docs/ARCHITECTURE.md and docs/COMPONENTS.md.
We will implement the app in the phases listed below. When I say "Do Phase N", implement only that phase:
explain briefly how it works, reuse existing components/services, implement against the interfaces,
add the IPC channels, add tests, update COMPONENTS.md, and end with the Definition of Done checklist
plus how I can test it manually with sample PDFs.

Phase 1  Viewer: open (dialog, drag-drop, open-with, recents), PDF.js worker, virtualized pages, text layer, zoom, view modes, thumbnails, outline, search, tabs, split view.
Phase 2  Read-mode annotations: selection toolbar, highlight/underline/strike/notes, ink, shapes, stamps, callouts, annotations panel with tags and export; save as real PDF annotations; screen↔PDF coordinate mapping.
Phase 3  ModeController wiring: Edit button / Ctrl+E, mode guard, unsaved-changes dialog, shared undo/redo.
Phase 4  Edit mode: text editing with font matching and reflow, image/object editing, add text/image, links, header/footer, watermark, background, organize pages, merge, split, extract.
Phase 5  Workers: OCR, convert from Office/images, export to Word/Excel/PPT/HTML/images, compress, web capture; progress + cancel.
Phase 6  Forms, Fill & Sign, certificate signatures (incremental save), encryption, true redaction, sanitize, Bates numbering.
Phase 7  Review: comment threads, dynamic stamps, compare (text + pixel diff), optional real-time review with Yjs.
Phase 8  AI: Q&A with citations, summaries, outlines, multi-document chat, audio overview; cloud/Ollama providers.
Phase 9  Pro tools: Action Wizard, accessibility checker + tagging + reading order, PDF/A-X-E preflight, print production, measurement.
Phase 10 Extras + shipping: command palette, flashcards, lookup, citations, table-to-CSV, math OCR, version history, library, plugins, auto-update, crash reporting, code signing, installers.

Start with Phase 1.
```

Then for each next phase just send:

```
Do Phase 2.
```

---

## Task Prompt template (for any later change)

```
Follow CLAUDE.md. Task: <describe what you want>.
Reuse existing components first; register anything new; must work in Light and Dark.
```