import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileText } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Tooltip } from '../primitives';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FileDropZone,
  ListItem,
  Panel,
  ProgressDialog,
  PropertyRow,
  SearchField,
  Sidebar,
  StepList,
  Toolbar,
  ToolCard,
} from './index';

describe('Design system patterns', () => {
  it('renders Toolbar, Panel, Sidebar, PropertyRow, ListItem, StepList, ToolCard', async () => {
    const user = userEvent.setup();
    const onRail = vi.fn();
    const onCard = vi.fn();

    render(
      <Tooltip.Provider>
        <Toolbar>
          <Toolbar.Group label="Tools">
            <ToolCard title="Merge" icon={<FileText size={16} />} onClick={onCard} />
          </Toolbar.Group>
        </Toolbar>
        <Sidebar
          rail={
            <Sidebar.Rail
              activeId="pages"
              onSelectItem={onRail}
              items={[{ id: 'pages', label: 'Pages', icon: <FileText size={16} /> }]}
            />
          }
        >
          <Panel.Header title="Pages" />
          <ListItem title="Page 1" selected />
          <PropertyRow label="Zoom" control={<span>100%</span>} />
          <StepList steps={[{ id: '1', label: 'Ready', status: 'done' }]} />
        </Sidebar>
      </Tooltip.Provider>,
    );

    await user.click(screen.getByRole('button', { name: 'Pages' }));
    expect(onRail).toHaveBeenCalledWith('pages');

    await user.click(screen.getByRole('button', { name: /Merge/i }));
    expect(onCard).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Page 1')).toBeInTheDocument();
  });

  it('renders SearchField, EmptyState, ErrorState, FileDropZone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <SearchField value="pdf" onValueChange={onChange} />
        <EmptyState title="Empty" description="Nothing yet" />
        <ErrorState title="Failed" message="Corrupt file" onRetry={onRetry} />
        <FileDropZone onFilesSelected={() => undefined} />
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith('');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders ConfirmDialog and ProgressDialog', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <div>
        <ConfirmDialog
          open
          onOpenChange={() => undefined}
          title="Discard changes?"
          description="This cannot be undone."
          onConfirm={onConfirm}
        />
        <ProgressDialog open={false} title="Working" progress={50} />
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
