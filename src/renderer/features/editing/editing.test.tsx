import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EditToolInspector } from './components/EditToolInspector';
import { PdfEditOverlay } from './components/PdfEditOverlay';

describe('Phase 4 Editing UI', () => {
  it('renders EditToolInspector for Text Reflow and Watermark and dispatches parameters', async () => {
    const user = userEvent.setup();
    const onApplyTextEdit = vi.fn();
    const onApplyWatermark = vi.fn();

    const { rerender } = render(
      <EditToolInspector
        activeToolId="edit.text"
        selectedTarget={{
          documentId: 'doc-1',
          pageNumber: 1,
          blockId: 'b1',
          bbox: { x: 72, y: 700, width: 200, height: 20 },
          text: 'Original',
          fontName: 'Times',
          fontSizePt: 12,
        }}
        currentPage={1}
        hasRealPdf
        busy={false}
        onApplyTextEdit={onApplyTextEdit}
        onApplyImage={() => undefined}
        onApplyLink={() => undefined}
        onApplyHeaderFooter={() => undefined}
        onApplyWatermark={onApplyWatermark}
        onApplyBackground={() => undefined}
        onApplyCrop={() => undefined}
      />,
    );

    const textarea = screen.getByLabelText('Text block content');
    await user.clear(textarea);
    await user.type(textarea, 'Updated text');
    await user.click(screen.getByRole('button', { name: 'Apply Text Reflow' }));
    expect(onApplyTextEdit).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Updated text', coverOriginal: true }),
    );

    rerender(
      <EditToolInspector
        activeToolId="edit.watermark"
        selectedTarget={null}
        currentPage={1}
        hasRealPdf
        busy={false}
        onApplyTextEdit={onApplyTextEdit}
        onApplyImage={() => undefined}
        onApplyLink={() => undefined}
        onApplyHeaderFooter={() => undefined}
        onApplyWatermark={onApplyWatermark}
        onApplyBackground={() => undefined}
        onApplyCrop={() => undefined}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Apply Watermark' }));
    expect(onApplyWatermark).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'CONFIDENTIAL', rotationDeg: -45 }),
    );
  });

  it('renders PdfEditOverlay highlight box for selected target', () => {
    const { container } = render(
      <PdfEditOverlay
        documentId="doc-1"
        pageNumber={1}
        pageMetrics={{ widthPt: 612, heightPt: 792, rotation: 0 }}
        scale={1}
        activeToolId="edit.text"
        selectedTarget={{
          documentId: 'doc-1',
          pageNumber: 1,
          blockId: 'b1',
          bbox: { x: 50, y: 600, width: 140, height: 22 },
          text: 'Selected span',
        }}
        onSelectTarget={() => undefined}
      />,
    );

    expect(container.querySelector('.border-accent')).toBeInTheDocument();
  });
});
