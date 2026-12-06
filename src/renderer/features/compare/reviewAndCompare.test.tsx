import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@shared/domain';
import {
  CommentsPanel,
  formatDynamicStampLabel,
  PdfAnnotationOverlay,
  useAnnotationStore,
} from '@renderer/features/annotations';
import { CompareScreen, computeRgbaPixelDiff } from './index';

describe.each(['light', 'dark'] as const)('Phase 7 Review, Dynamic Stamps & Compare (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', theme);
    useAnnotationStore.setState({
      annotations: [
        {
          id: 'ann-1',
          documentId: 'doc-1',
          pageNumber: 1,
          type: 'note',
          color: 'yellow',
          quote: 'Clause 4',
          comment: 'Clarify indemnification cap',
          author: 'Elena',
          createdAt: '09:30',
          status: 'open',
          rects: [{ x: 72, y: 680, width: 26, height: 26 }],
        },
      ],
      activeColor: 'yellow',
      activeTool: 'stamp',
      activeStampLabel: 'DYNAMIC:APPROVED',
      selectedAnnotationId: null,
    });
  });

  it('supports comment threads, replies, resolve/reopen, and CRDT merge in CommentsPanel', async () => {
    const user = userEvent.setup();
    render(<CommentsPanel documentId="doc-1" currentPage={1} />);

    expect(screen.getByText('Clarify indemnification cap')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Reply to Elena'), 'Capped at 12 months fees');
    await user.click(screen.getByRole('button', { name: 'Reply' }));
    expect(screen.getByText('Capped at 12 months fees')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Resolve thread ann-1' }));
    expect(screen.getByText('Resolved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.queryByText('Clarify indemnification cap')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'resolved' }));
    expect(screen.getByText('Clarify indemnification cap')).toBeInTheDocument();

    // CRDT merge merges remote replies without dropping local replies
    act(() => {
      useAnnotationStore.getState().mergeRemoteAnnotations('doc-1', [
        {
          id: 'ann-1',
          documentId: 'doc-1',
          pageNumber: 1,
          type: 'note',
          color: 'yellow',
          quote: 'Clause 4',
          comment: 'Clarify indemnification cap',
          author: 'Elena',
          createdAt: '09:30',
          status: 'resolved',
          replies: [
            { id: 'remote-r1', author: 'Marcus', text: 'Looks good to me', createdAt: '09:40' },
          ],
          rects: [{ x: 72, y: 680, width: 26, height: 26 }],
        },
      ]);
    });
    expect(screen.getByText('Looks good to me')).toBeInTheDocument();
  });

  it('formats dynamic stamps with author and timestamp and renders stamp overlay', () => {
    const stampLabel = formatDynamicStampLabel(
      'DYNAMIC:REVIEWED',
      'Alex',
      new Date(2026, 11, 6, 10, 45),
    );
    expect(stampLabel).toBe('REVIEWED\nAlex • 2026-12-06 10:45');

    render(
      <PdfAnnotationOverlay
        documentId="doc-1"
        pageNumber={1}
        pageMetrics={{ widthPt: 612, heightPt: 792, rotation: 0 }}
        scale={1}
        annotations={[
          {
            id: 'st-1',
            documentId: 'doc-1',
            pageNumber: 1,
            type: 'stamp',
            color: 'green',
            quote: stampLabel,
            comment: '',
            author: 'Alex',
            createdAt: 'Now',
            rects: [{ x: 100, y: 600, width: 190, height: 44 }],
          },
        ]}
        activeTool={null}
        activeColor="green"
        activeStampLabel="DYNAMIC:REVIEWED"
        selectedAnnotationId={null}
        onSelectAnnotation={() => undefined}
        onCreateAnnotation={() => undefined}
      />,
    );
    expect(screen.getByText(/REVIEWED/)).toBeInTheDocument();
  });

  it('computes RGBA pixel diff and runs real document compare in CompareScreen', async () => {
    const user = userEvent.setup();
    const leftData = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]);
    const rightData = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
    const outData = new Uint8ClampedArray(8);
    const stats = computeRgbaPixelDiff(
      { data: leftData, width: 2, height: 1, colorSpace: 'srgb' },
      { data: rightData, width: 2, height: 1, colorSpace: 'srgb' },
      outData,
    );
    expect(stats.diffCount).toBe(1);
    expect(stats.diffPercent).toBe(50);

    const runCompare = vi.fn(async () =>
      ok({
        leftDocumentId: 'old.pdf',
        rightDocumentId: 'new.pdf',
        leftPageCount: 1,
        rightPageCount: 1,
        pageTexts: [{ pageNumber: 1, leftText: 'Old clause', rightText: 'New clause' }],
        diffs: [
          {
            id: 'd1',
            pageNumber: 1,
            kind: 'modified' as const,
            summary: 'Updated clause wording',
            leftSnippet: 'Old clause',
            rightSnippet: 'New clause',
          },
        ],
      }),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        compare: {
          run: runCompare,
          pickPdf: vi.fn(async () => ok('C:/docs/picked.pdf')),
        },
      },
    });

    render(<CompareScreen onBack={() => undefined} />);
    await user.type(screen.getByLabelText('Baseline PDF path'), 'C:/docs/old.pdf');
    await user.type(screen.getByLabelText('Revised PDF path'), 'C:/docs/new.pdf');
    await user.click(screen.getByRole('button', { name: 'Compare PDFs' }));

    await waitFor(() => expect(runCompare).toHaveBeenCalled());
    expect(screen.getByText('Old: old.pdf')).toBeInTheDocument();
    expect(screen.getByText('New: new.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Text Diff' }));
    expect(screen.getByText('Updated clause wording')).toBeInTheDocument();
  });
});
