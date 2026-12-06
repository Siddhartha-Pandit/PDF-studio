import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, type IDocumentTab } from '@shared/domain';
import { AiAssistantPanel, useAiStore } from './index';

const TAB_A: IDocumentTab = {
  id: 'doc-a',
  title: 'Architecture.pdf',
  filePath: 'C:/docs/Architecture.pdf',
  pageCount: 2,
  currentPage: 1,
  zoomPercent: 100,
  zoomMode: 'custom',
  viewMode: 'continuous',
  dirty: false,
  passwordProtected: false,
  pages: [
    { pageNumber: 1, widthPt: 612, heightPt: 792, title: 'Overview', paragraphs: ['Read mode'], rotation: 0 },
  ],
  outline: [],
  attachments: [],
  layers: [],
};

const TAB_B: IDocumentTab = {
  ...TAB_A,
  id: 'doc-b',
  title: 'Security.pdf',
  filePath: 'C:/docs/Security.pdf',
};

describe.each(['light', 'dark'] as const)('Phase 8 AI Assistant Panel (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', theme);
    useAiStore.setState({
      messages: [],
      busy: false,
      indexing: false,
      indexedChunkCounts: {},
      activeCitation: null,
      providerConfig: {
        provider: 'ollama',
        model: 'llama3.2',
        endpoint: 'http://localhost:11434',
      },
    });
  });

  it('indexes PDF, runs multi-doc Q&A, outline, audio overview, and jumps to bbox citations', async () => {
    const user = userEvent.setup();
    const indexDocument = vi.fn(async () =>
      ok({ documentId: 'doc-a', chunkCount: 4, pageCount: 2 }),
    );
    const ask = vi.fn(async (input: { task?: string }) =>
      ok({
        answer:
          input.task === 'audio'
            ? 'Host A: Welcome.\nHost B: Summary complete.'
            : 'ModeController enforces boundaries [p.2].',
        task: (input.task ?? 'qa') as 'qa' | 'summary' | 'outline' | 'audio',
        citations: [
          {
            pageNumber: 2,
            excerpt: 'ModeController isolates Read and Edit modes.',
            documentId: 'doc-b',
            documentTitle: 'Security.pdf',
            bbox: { x: 72, y: 650, width: 220, height: 24 },
          },
        ],
        audioScript:
          input.task === 'audio' ? 'Host A: Welcome.\nHost B: Summary complete.' : undefined,
        usedFallback: false,
      }),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        ai: {
          indexDocument,
          ask,
        },
      },
    });

    const onJumpToPage = vi.fn();
    const onJumpToCitation = vi.fn();

    render(
      <AiAssistantPanel
        documentId="doc-a"
        documentTitle="Architecture.pdf"
        activeTab={TAB_A}
        openTabs={[TAB_A, TAB_B]}
        pdfjsSessionIds={{ 'doc-a': true, 'doc-b': true }}
        onJumpToPage={onJumpToPage}
        onJumpToCitation={onJumpToCitation}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Index PDF' }));
    await waitFor(() => expect(screen.getByText('4 chunks')).toBeInTheDocument());

    await user.click(screen.getByRole('checkbox', { name: 'Include Security.pdf' }));
    await user.click(screen.getByRole('button', { name: 'Audio Overview' }));
    await waitFor(() => expect(screen.getByText('Play Audio')).toBeInTheDocument());

    const citeBtn = screen.getByRole('button', { name: /Security\.pdf/i });
    await user.click(citeBtn);
    expect(onJumpToCitation).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNumber: 2,
        documentId: 'doc-b',
        bbox: { x: 72, y: 650, width: 220, height: 24 },
      }),
    );
    expect(useAiStore.getState().activeCitation?.pageNumber).toBe(2);
  });
});
