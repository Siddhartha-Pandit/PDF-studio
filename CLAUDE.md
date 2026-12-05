# PROJECT RULES — PDF Studio (Electron PDF Reader + Editor)

> This file is the single source of truth. Read it fully before EVERY task.
> For Claude Code it loads automatically as `CLAUDE.md`. For Cursor, copy it to `.cursor/rules/project.mdc`
> (or `.cursorrules`). For Windsurf/Copilot, copy it to their rules file. Never ask the user to repeat these rules.

---

## 0. The Golden Workflow (do this on every task, without being told)

1. **Read** this file and `docs/COMPONENTS.md` (the component registry).
2. **Search before you build.** Before creating any component, hook, service or util, search `src/` and the registry. If something similar exists, **reuse or extend it** (via props, variants, composition). Never duplicate.
3. **Plan** in 3–7 bullet points: which existing pieces you reuse, which new pieces you add, and where they live.
4. **Build** following the folder structure, SOLID rules and design tokens below.
5. **Register** every new reusable component/hook/service in `docs/COMPONENTS.md` (name, path, purpose, props/API, example).
6. **Verify** with the Definition of Done checklist (section 11) before saying you are finished.
7. If a request conflicts with these rules, follow the rules and say which rule applied.

---

## 1. Product Summary

A desktop PDF reader + editor built with Electron that covers every Adobe Acrobat Pro feature
(viewing, direct editing, OCR, create/convert/export, page organization, forms, e-signatures,
redaction, encryption, certificates, Bates numbering, annotations, compare, AI assistant, Action Wizard,
accessibility, PDF/A-X-E preflight, print production, measurement, cloud integrations) **plus extras**:
tabs and split view, command palette (Ctrl+K), tagged color highlights with export, flashcards from highlights,
dictionary/translate lookup, citation export, table-to-CSV, math OCR to LaTeX, local version history,
local AI via Ollama, plugin system, library manager, focus mode, reading progress, voice notes, stylus ink.

### Two modes (enforced in the core, not only the UI)
- **Read mode (default):** content is locked. Allowed: highlight, underline, strikethrough, notes, ink, shapes, stamps, callouts, bookmarks, voice notes.
- **Edit mode:** entered ONLY via the Edit button or Ctrl+E. Unlocks content editing (text, images, pages, forms, redaction, etc.). Visible signal: 2px accent top border on the canvas + "Editing" badge; Edit button becomes "Done Editing". Leaving with unsaved changes → Save / Save As / Discard / Cancel dialog.

---

## 2. Tech Stack (do not add alternatives without asking)

| Concern | Choice |
|---|---|
| Shell | Electron (latest), electron-vite, electron-builder |
| UI | React 18, TypeScript (strict), Tailwind CSS |
| Headless UI primitives | Radix UI (Dialog, Popover, DropdownMenu, Tooltip, Tabs, ContextMenu, Slider, Toggle) |
| Variants | `class-variance-authority` (cva) + `tailwind-merge` via a `cn()` helper |
| Icons | `lucide-react` only |
| State | Zustand (UI + document state, one store per domain), TanStack Query (async/IPC) |
| Rendering | PDF.js (in a worker) |
| Writing | pdf-lib; mupdf.js for content editing/redaction (AGPL — keep behind an interface) |
| OCR | Tesseract.js |
| DB | better-sqlite3 (main process only) |
| Validation | zod (all IPC payloads) |
| Tests | Vitest, React Testing Library, Playwright (Electron) |
| Docs | Storybook for every UI component |

---

## 3. Folder Structure

```
src/
  main/                     # Electron main process (no UI code)
    ipc/                    # one file per domain: document.ipc.ts, ocr.ipc.ts ...
    services/               # implementations of core interfaces
    workers/                # utilityProcess entry points (render, ocr, convert, ai)
    db/                     # sqlite schema, migrations, repositories
  preload/
    index.ts                # contextBridge — typed, whitelisted API only
  shared/
    contracts/              # IPC channel names + zod schemas + TS types (shared by main & renderer)
    domain/                 # pure types & interfaces: IDocument, ICommand, IAnnotation ...
  renderer/
    app/                    # App shell, routing, providers
    design-system/
      tokens/               # tokens.css (light/dark), tailwind preset
      primitives/           # Button, IconButton, Input, Select, Checkbox, Switch, Slider, Tooltip,
                            # Popover, Dialog, Menu, Tabs, Badge, Kbd, Divider, Spinner, Skeleton,
                            # ScrollArea, ColorSwatch, Toast
      patterns/             # Toolbar, ToolbarGroup, Panel, PanelHeader, Sidebar, SidebarRail,
                            # PropertyRow, EmptyState, ErrorState, ConfirmDialog, FileDropZone,
                            # SearchField, ToolCard, ProgressDialog, StepList, ListItem
    features/               # one folder per feature, each self-contained:
      viewer/  annotations/  editing/  organize/  forms/  signatures/  security/  ocr/
      convert/  compare/  ai/  automation/  accessibility/  preflight/  print/  measure/
      library/  command-palette/  flashcards/  lookup/  versions/  plugins/  settings/
        components/  hooks/  store.ts  services.ts  index.ts   # public API via index.ts only
    lib/                    # cn(), formatters, generic hooks (useHotkey, useDisclosure, useResizeObserver)
docs/
  COMPONENTS.md             # registry of every reusable piece (keep updated)
  DECISIONS.md              # short architecture decision records
```

Rules:
- A feature imports other features **only through their `index.ts`**.
- `design-system` never imports from `features`.
- Renderer never imports from `main`. Shared code lives in `shared/`.

---

## 4. Component Library Rules

- **Three layers:** `primitives` (atoms, no business logic) → `patterns` (composed, still generic) → `features` (business logic, built from the first two).
- Feature components **must** be built from primitives/patterns. No raw styled `<button>`, `<input>`, ad-hoc modals or one-off dropdowns inside features.
- Every primitive:
  - uses `cva` for variants (`variant`, `size`, `tone`), `cn()` for class merging;
  - forwards refs, spreads native props, supports `className` override;
  - is accessible (keyboard, ARIA, focus ring) — Radix where applicable;
  - uses **only design tokens**, never hex values or raw Tailwind colors (`bg-gray-100` is forbidden);
  - has a Storybook story showing light AND dark mode;
  - is registered in `docs/COMPONENTS.md`.
- Prefer **composition** (`children`, slots, compound components like `<Toolbar><Toolbar.Group/></Toolbar>`) over boolean-prop explosions.
- A component file > 200 lines or with more than one responsibility must be split.
- Tools are defined as **data** (a `ToolDefinition` registry: id, label, icon, category, mode, shortcut, run command). The toolbar, All Tools grid, command palette and Action Wizard all render from the same registry. Never hard-code a tool in multiple places.

---

## 5. SOLID — How It Applies Here

- **S – Single Responsibility:** one component = one job; one service = one domain. Rendering, state, and IPC live in separate files. Hooks hold logic; components hold markup.
- **O – Open/Closed:** add new tools, export formats, annotation types, OCR engines, AI providers and Action Wizard steps by **registering** a new implementation — never by editing a `switch` in existing code. Use registries/strategy maps.
- **L – Liskov:** every implementation of an interface (e.g. `IOcrEngine`, `IAiProvider`, `IExporter`) must be fully swappable with no special-case checks at call sites.
- **I – Interface Segregation:** small focused interfaces (`IPageRenderer`, `ITextExtractor`, `IAnnotationWriter`, `IContentEditor`) instead of one giant `IPdfEngine`.
- **D – Dependency Inversion:** features depend on interfaces in `shared/domain`, never on concrete libraries. Concrete classes (PDF.js, pdf-lib, mupdf.js, Tesseract) are wired in one composition root (`main/services/container.ts` and `renderer/app/providers.tsx`).

Every user change is a **Command** (`execute`, `undo`, `serialize`, `mode: 'annotate' | 'edit'`).
The `ModeController` rejects `edit` commands while in Read mode.

---

## 6. Design Tokens — Light & Dark (use ONLY these)

Palette: Light `#FFFFFF #FAFAFA #F0F0F0 #E5E5E5`, Dark `#191919 #1F1F1F #252525 #3B3B3B`, Accent `#DB5C03`.

`src/renderer/design-system/tokens/tokens.css`:

```css
:root,
[data-theme="light"] {
  --color-bg-app:        #FAFAFA;  /* window background behind everything */
  --color-bg-panel:      #F0F0F0;  /* sidebars, toolbars, status bar */
  --color-bg-surface:    #FFFFFF;  /* cards, dialogs, popovers, inputs, menus */
  --color-bg-hover:      #E5E5E5;  /* hover / pressed rows and buttons */
  --color-bg-canvas:     #E5E5E5;  /* area behind PDF pages (pages stay white) */
  --color-border:        #E5E5E5;
  --color-border-strong: #3B3B3B;  /* focus outlines on inputs, dividers that must stand out */
  --color-text-primary:  #191919;
  --color-text-secondary:#3B3B3B;
  --color-text-muted:    color-mix(in srgb, #191919 55%, transparent);
  --color-accent:        #DB5C03;  /* primary buttons, active tool, Edit-mode border, links, selection */
  --color-accent-hover:  color-mix(in srgb, #DB5C03 88%, #191919);
  --color-accent-subtle: color-mix(in srgb, #DB5C03 12%, transparent); /* selected list item bg */
  --color-accent-fg:     #FFFFFF;  /* text/icon on accent fill */
  --color-focus-ring:    #DB5C03;
  --color-page:          #FFFFFF;
  --shadow-elevated:     0 4px 16px rgb(25 25 25 / 0.08);
}

[data-theme="dark"] {
  --color-bg-app:        #191919;
  --color-bg-panel:      #1F1F1F;
  --color-bg-surface:    #252525;
  --color-bg-hover:      #3B3B3B;
  --color-bg-canvas:     #191919;
  --color-border:        #3B3B3B;
  --color-border-strong: #E5E5E5;
  --color-text-primary:  #FAFAFA;
  --color-text-secondary:#E5E5E5;
  --color-text-muted:    color-mix(in srgb, #FAFAFA 55%, transparent);
  --color-accent:        #DB5C03;
  --color-accent-hover:  color-mix(in srgb, #DB5C03 85%, #FFFFFF);
  --color-accent-subtle: color-mix(in srgb, #DB5C03 18%, transparent);
  --color-accent-fg:     #FFFFFF;
  --color-focus-ring:    #DB5C03;
  --color-page:          #FFFFFF;  /* PDF pages stay white; optional "invert pages" setting */
  --shadow-elevated:     0 4px 16px rgb(0 0 0 / 0.4);
}
```

Tailwind preset maps these to semantic classes: `bg-app`, `bg-panel`, `bg-surface`, `bg-hover`, `bg-canvas`,
`border-default`, `border-strong`, `text-primary`, `text-secondary`, `text-muted`, `bg-accent`, `text-accent`,
`bg-accent-subtle`, `text-on-accent`, `ring-focus`. Components use **only** these semantic classes.

Theme rules:
- Theme options: Light, Dark, System (follows `nativeTheme.shouldUseDarkColors` via IPC). Set `data-theme` on `<html>`; persist in settings. Also sync Electron `nativeTheme.themeSource` so native menus/scrollbars match.
- No `dark:` Tailwind prefixes in components — switching is done only by tokens.
- Contrast: white on `#DB5C03` is ~3.8:1. Use accent fills with semibold labels ≥14px and icons; never use accent-colored small body text on light backgrounds. Accent text on dark backgrounds is fine (~4.6:1).
- Annotation colors (yellow, green, blue, pink, orange highlights) are **content colors**, defined separately in `annotationColors.ts`, and are NOT theme tokens.
- Typography: Inter (UI), 12/13/14/16/20/24 scale; spacing 4px grid; radius 6px (controls), 10px (panels/dialogs).

---

## 7. Electron Security (never break)

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP.
- Renderer talks to main only through the typed preload API; every channel is declared in `shared/contracts` with a zod schema and validated in main.
- PDF JavaScript, launch actions and embedded executables are disabled by default.
- Heavy work (render, OCR, convert, AI, compress) runs in `utilityProcess` workers, never in main or renderer.
- Saves: write to temp file → atomic rename; incremental save when signatures exist.

---

## 8. Coding Standards

- TypeScript strict, no `any`, no non-null `!` without a comment.
- Named exports only; one component per file; file names `PascalCase.tsx` for components, `camelCase.ts` otherwise.
- Hooks start with `use`, services end with `Service`, interfaces start with `I`.
- No magic numbers/strings: use constants and the tool registry.
- Errors: typed `Result<T, E>` across IPC; user-facing errors go through the `Toast` / `ErrorState` patterns.
- i18n-ready: all UI strings via `t('key')`.
- Every keyboard shortcut is registered in one `shortcuts.ts` map (user-customizable).

---

## 9. Performance Rules

- Virtualize page lists and thumbnails; render only visible pages ± 2; tile cache with LRU.
- Memoize expensive components; stable callbacks; Zustand selectors to avoid re-renders.
- First page visible < 2s for a 500MB / 1000-page file.

---

## 10. Testing

- Unit tests for every service and command (including undo).
- Component tests for every primitive (keyboard + both themes).
- Playwright E2E for core flows: open → highlight → save; Edit mode → edit text → save; redact → apply; merge.

---

## 11. Definition of Done (check before finishing any task)

- [ ] Reused existing components/services where possible; no duplicates created.
- [ ] New reusable pieces added to `docs/COMPONENTS.md`.
- [ ] Only semantic token classes used; looks correct in Light AND Dark.
- [ ] SOLID respected; new behavior added via registry/interface, not by editing switches.
- [ ] Read/Edit mode rules respected.
- [ ] IPC typed + zod-validated; no Node access in renderer.
- [ ] Keyboard accessible, focus visible, ARIA labels present.
- [ ] Tests and a Storybook story added; `npm run typecheck`, `lint`, `test` pass.
- [ ] Short summary: what was added, what was reused, what to do next.