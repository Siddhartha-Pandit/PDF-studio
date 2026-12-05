import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandStack, ModeController } from '@shared/domain';
import {
  AnnotationsSidebarPanel,
  pdfPointToScreenPoint,
  pdfRectToScreenRect,
  screenPointToPdfPoint,
  screenRectToPdfRect,
  useAnnotationStore,
} from './index';

describe('Screen <-> PDF Coordinate Mapping', () => {
  it.each([0, 90, 180, 270] as const)(
    'round-trips points and rects at rotation %s and zoom 1.5x',
    (rotation) => {
      const metrics = { widthPt: 612, heightPt: 792, rotation };
      const scale = 1.5;

      const screenPt = { x: 180, y: 240 };
      const pdfPt = screenPointToPdfPoint(screenPt, metrics, scale);
      const backPt = pdfPointToScreenPoint(pdfPt, metrics, scale);
      expect(backPt.x).toBeCloseTo(screenPt.x, 1);
      expect(backPt.y).toBeCloseTo(screenPt.y, 1);

      const screenRect = { x: 90, y: 120, width: 210, height: 30 };
      const pdfRect = screenRectToPdfRect(screenRect, metrics, scale);
      const backRect = pdfRectToScreenRect(pdfRect, metrics, scale);
      expect(backRect.x).toBeCloseTo(screenRect.x, 1);
      expect(backRect.y).toBeCloseTo(screenRect.y, 1);
      expect(backRect.width).toBeCloseTo(screenRect.width, 1);
      expect(backRect.height).toBeCloseTo(screenRect.height, 1);
    },
  );
});

describe('Phase 2 Annotations & CommandStack', () => {
  beforeEach(() => {
    useAnnotationStore.setState({
      annotations: [
        {
          id: 'a1',
          documentId: 'doc-1',
          pageNumber: 1,
          type: 'highlight',
          color: 'yellow',
          quote: 'First quote',
          comment: '',
          author: 'You',
          createdAt: 'Now',
          tag: 'Important',
          rects: [{ x: 72, y: 700, width: 120, height: 16 }],
        },
        {
          id: 'a2',
          documentId: 'doc-1',
          pageNumber: 2,
          type: 'note',
          color: 'blue',
          quote: 'Second note',
          comment: 'Follow up',
          author: 'You',
          createdAt: 'Now',
          tag: 'Review',
          rects: [{ x: 100, y: 600, width: 24, height: 24 }],
        },
      ],
      tagFilter: '',
      colorFilter: 'all',
    });
  });

  it('executes, undoes, and redoes annotation commands in Read mode', async () => {
    const modeController = new ModeController();
    const stack = new CommandStack(modeController);

    const cmd = useAnnotationStore.getState().createAddCommand({
      documentId: 'doc-1',
      pageNumber: 1,
      type: 'highlight',
      color: 'green',
      quote: 'Added text',
      comment: '',
      author: 'You',
      rects: [{ x: 50, y: 500, width: 100, height: 14 }],
    });

    const res = await stack.execute(cmd);
    expect(res.ok).toBe(true);
    expect(useAnnotationStore.getState().annotations).toHaveLength(3);

    await stack.undo();
    expect(useAnnotationStore.getState().annotations).toHaveLength(2);

    await stack.redo();
    expect(useAnnotationStore.getState().annotations).toHaveLength(3);
  });

  it('filters annotations by color swatch and tag in AnnotationsSidebarPanel', async () => {
    const user = userEvent.setup();
    render(
      <AnnotationsSidebarPanel
        documentId="doc-1"
        onJumpToPage={() => undefined}
        onOpenExport={() => undefined}
      />,
    );

    expect(screen.getByText('"First quote"')).toBeInTheDocument();
    expect(screen.getByText('"Second note"')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filter blue' }));
    expect(screen.queryByText('"First quote"')).not.toBeInTheDocument();
    expect(screen.getByText('"Second note"')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByLabelText('Filter by tag'), 'Important');
    expect(screen.getByText('"First quote"')).toBeInTheDocument();
    expect(screen.queryByText('"Second note"')).not.toBeInTheDocument();
  });
});
