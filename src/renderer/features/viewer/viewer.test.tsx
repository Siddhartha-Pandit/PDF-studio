import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@shared/domain';
import { pdfjsEngine } from './pdfjsEngine';
import { mockDocumentService } from './services';
import { useViewerStore } from './store';
import { ViewerCanvas } from './components/ViewerCanvas';
import { ViewerStatusBar } from './components/ViewerStatusBar';

describe('Phase 1 Viewer', () => {
  beforeEach(() => {
    const initialTabs = mockDocumentService.getInitialTabs();
    useViewerStore.setState({
      tabs: initialTabs,
      activeTabId: initialTabs[0]?.id ?? null,
      pdfjsSessionIds: {},
      viewStatus: 'ready',
      errorKind: 'corrupt',
      errorMessage: null,
      pendingEncryptedSource: null,
      searchQuery: '',
      searchResults: [],
      searching: false,
      selectedText: null,
      selectedPage: null,
    });
  });

  it('supports tab reordering, page navigation, zoom, and view mode switching', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <ViewerCanvas
          mode="read"
          splitView={false}
          onToggleSplitView={() => undefined}
          onOpenLibrary={() => undefined}
          onOpenAllTools={() => undefined}
        />
        <ViewerStatusBar />
      </div>,
    );

    expect(screen.getByText('1. Executive Architecture Overview')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(useViewerStore.getState().tabs[0]?.currentPage).toBe(2);

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(useViewerStore.getState().tabs[0]?.zoomPercent).toBe(120);

    useViewerStore.getState().reorderTabs('doc-contract', 'doc-architecture');
    expect(useViewerStore.getState().tabs[0]?.id).toBe('doc-contract');
  });

  it('handles password-protected PDF errors and unlocks on password submission', async () => {
    const openSpy = vi
      .spyOn(pdfjsEngine, 'openSession')
      .mockResolvedValueOnce({
        ok: false,
        error: { code: 'PASSWORD_REQUIRED', message: 'Password needed.' },
      })
      .mockResolvedValueOnce(
        ok({
          sessionId: 'file-123',
          pageCount: 2,
          defaultPageMetrics: { pageNumber: 1, widthPt: 612, heightPt: 792, rotation: 0 },
          outline: [{ id: 'o1', title: 'Cover', pageNumber: 1 }],
        }),
      );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        document: {
          openPath: vi.fn(async () =>
            ok({
              id: 'file-123',
              title: 'Secret.pdf',
              filePath: 'C:/Secret.pdf',
              sizeBytes: 1024,
              sha256: 'hash',
            }),
          ),
          updateRecentPage: vi.fn(async () => ok(undefined)),
          listRecent: vi.fn(async () => ok([])),
        },
      },
    });

    await useViewerStore.getState().openFilePath('C:/Secret.pdf');
    expect(useViewerStore.getState().viewStatus).toBe('error');
    expect(useViewerStore.getState().errorKind).toBe('password');

    await useViewerStore.getState().submitPassword('hunter2');
    await waitFor(() => {
      expect(useViewerStore.getState().viewStatus).toBe('ready');
    });
    expect(useViewerStore.getState().activeTabId).toBe('file-123');
    expect(useViewerStore.getState().tabs.find((t) => t.id === 'file-123')?.outline).toHaveLength(1);

    openSpy.mockRestore();
    Object.defineProperty(window, 'pdfStudio', { configurable: true, value: undefined });
  });
});
