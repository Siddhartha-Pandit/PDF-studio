import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, ShortcutRegistry, type IDocumentTab } from '@shared/domain';
import { useAnnotationStore } from '@renderer/features/annotations';
import { FlashcardsScreen, ScholarToolsScreen } from '@renderer/features/flashcards';
import { LookupPopover } from '@renderer/features/lookup';
import { SettingsScreen } from '@renderer/features/settings';
import { VersionHistoryScreen } from '@renderer/features/versions';
import { PluginManagerScreen } from './index';

const REAL_TAB: IDocumentTab = {
  id: 'doc-10',
  title: 'Paper.pdf',
  filePath: 'C:/docs/Paper.pdf',
  pageCount: 2,
  currentPage: 1,
  zoomPercent: 100,
  zoomMode: 'custom',
  viewMode: 'continuous',
  dirty: false,
  passwordProtected: false,
  pages: [
    { pageNumber: 1, widthPt: 612, heightPt: 792, title: 'Intro', paragraphs: [], rotation: 0 },
  ],
  outline: [],
  attachments: [],
  layers: [],
};

describe.each(['light', 'dark'] as const)('Phase 10 Extras & Shipping UI (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', theme);
    useAnnotationStore.setState({
      annotations: [
        {
          id: 'hl-1',
          documentId: 'doc-10',
          pageNumber: 1,
          type: 'highlight',
          color: 'yellow',
          quote: 'Atomic rename prevents partial writes',
          comment: 'Key durability pattern',
          author: 'You',
          createdAt: '11:00',
          rects: [{ x: 72, y: 700, width: 200, height: 16 }],
        },
      ],
    });
  });

  it('wires Flashcards, LookupPopover, VersionHistory, PluginManager, ScholarTools, and Settings diagnostics', async () => {
    const user = userEvent.setup();
    const saveFlashcards = vi.fn(async () => ok([]));
    const createVersionSnapshot = vi.fn(async () =>
      ok({
        id: 'ver-99',
        label: 'Checkpoint Snapshot',
        author: 'You',
        timestamp: 'Now',
        summary: 'Saved',
        current: true,
      }),
    );
    const togglePlugin = vi.fn(async (id: string, enabled: boolean) =>
      ok([
        {
          id,
          name: 'BibTeX & Citation Exporter',
          version: '1.2.0',
          description: 'Exports citations',
          permissions: ['read:document'],
          enabled,
        },
      ]),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        extras: {
          lookup: vi.fn(async () =>
            ok({
              term: 'atomic',
              partOfSpeech: 'adjective',
              definition: 'Indivisible operation',
              translationEs: 'ES: atómico',
              translationFr: 'FR: atomique',
            }),
          ),
          exportCitation: vi.fn(async () => ok('@article{lovelace2026,\n  title={Paper}\n}')),
          extractTableToCsv: vi.fn(async () => ok('Col1,Col2\nA,B')),
          mathOcrToLatex: vi.fn(async () => ok('\\sum x_{i}')),
          listFlashcards: vi.fn(async () => ok([])),
          saveFlashcards,
          listVersions: vi.fn(async () => []),
          createVersionSnapshot,
          restoreVersionSnapshot: vi.fn(async () => ok('C:/docs/Paper.pdf')),
          listPlugins: vi.fn(async () =>
            ok([
              {
                id: 'plugin.bibtex',
                name: 'BibTeX & Citation Exporter',
                version: '1.2.0',
                description: 'Exports citations',
                permissions: ['read:document'],
                enabled: true,
              },
            ]),
          ),
          togglePlugin,
          checkUpdates: vi.fn(async () =>
            ok({
              currentVersion: '0.1.0',
              status: 'up-to-date' as const,
              latestVersion: '0.1.0',
              message: 'PDF Studio 0.1.0 is up to date.',
            }),
          ),
          getDiagnostics: vi.fn(async () =>
            ok({
              appVersion: '0.1.0',
              electronVersion: '45.6.1',
              platform: 'win32',
              dbEngine: 'sqlite' as const,
              crashLogCount: 0,
              crashesDir: 'C:/crashes',
            }),
          ),
        },
      },
    });

    render(<FlashcardsScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await waitFor(() =>
      expect(screen.getByText('Atomic rename prevents partial writes')).toBeInTheDocument(),
    );
    await user.click(screen.getByRole('button', { name: 'Mark Mastered' }));
    expect(saveFlashcards).toHaveBeenCalled();

    render(<LookupPopover open onOpenChange={() => undefined} term="atomic" />);
    await waitFor(() => expect(screen.getByText('Indivisible operation')).toBeInTheDocument());

    render(<VersionHistoryScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Create Snapshot' }));
    expect(createVersionSnapshot).toHaveBeenCalled();

    render(<PluginManagerScreen onBack={() => undefined} />);
    await waitFor(() =>
      expect(screen.getByText('BibTeX & Citation Exporter')).toBeInTheDocument(),
    );
    await user.click(screen.getByRole('switch', { name: 'Enable BibTeX & Citation Exporter' }));
    expect(togglePlugin).toHaveBeenCalledWith('plugin.bibtex', false);

    render(<ScholarToolsScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Generate Citation' }));
    await waitFor(() => expect(screen.getByDisplayValue(/@article/)).toBeInTheDocument());

    render(
      <SettingsScreen
        themePreference="light"
        onChangeTheme={() => undefined}
        shortcutRegistry={new ShortcutRegistry()}
        aiProvider="ollama"
        aiModel="llama3.2"
        onChangeAiConfig={() => undefined}
        onBack={() => undefined}
      />,
    );
    await user.click(screen.getByRole('tab', { name: /Updates & Diagnostics/i }));
    await user.click(screen.getByRole('button', { name: 'Check for Updates' }));
    await waitFor(() =>
      expect(screen.getByText('PDF Studio 0.1.0 is up to date.')).toBeInTheDocument(),
    );
  });
});
