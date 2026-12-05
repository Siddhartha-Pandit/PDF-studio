import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bookmark, FileText, FolderOpen, Layers, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button, Switch } from '../primitives';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { FileDropZone } from './FileDropZone';
import { ListItem } from './ListItem';
import { Panel } from './Panel';
import { ProgressDialog } from './ProgressDialog';
import { PropertyRow } from './PropertyRow';
import { SearchField } from './SearchField';
import { Sidebar } from './Sidebar';
import { StepList } from './StepList';
import { Toolbar } from './Toolbar';
import { ToolCard } from './ToolCard';

const meta: Meta = {
  title: 'Patterns/Overview',
};

export default meta;
type Story = StoryObj;

function PatternsShowcase(): JSX.Element {
  const [query, setQuery] = useState('');
  const [activeRail, setActiveRail] = useState('thumbs');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);

  return (
    <div className="space-y-6">
      <Toolbar label="Sample toolbar">
        <Toolbar.Group label="Actions">
          <Button size="sm" variant="primary" onClick={() => setConfirmOpen(true)}>
            Confirm Dialog
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setProgressOpen(true)}>
            Progress Dialog
          </Button>
        </Toolbar.Group>
        <div className="ml-auto w-56">
          <SearchField value={query} onValueChange={setQuery} placeholder="Search tools..." />
        </div>
      </Toolbar>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 overflow-hidden rounded-panel border border-default">
          <Sidebar
            rail={
              <Sidebar.Rail
                activeId={activeRail}
                onSelectItem={setActiveRail}
                items={[
                  { id: 'thumbs', label: 'Thumbnails', icon: <FileText size={16} /> },
                  { id: 'bookmarks', label: 'Bookmarks', icon: <Bookmark size={16} /> },
                  { id: 'layers', label: 'Layers', icon: <Layers size={16} /> },
                ]}
              />
            }
          >
            <Panel.Header title="Pages" subtitle="3 pages" />
            <div className="p-2">
              <ListItem title="Page 1" subtitle="Cover" selected leading={<FileText size={14} />} />
              <ListItem title="Page 2" subtitle="Introduction" leading={<FileText size={14} />} />
            </div>
          </Sidebar>
        </div>

        <Panel className="p-3" scrollable={false}>
          <Panel.Header title="Inspector" subtitle="Properties" />
          <PropertyRow
            label="Invert Pages"
            description="Dark-mode reading comfort"
            control={<Switch aria-label="Invert Pages" />}
          />
          <StepList
            className="mt-2"
            steps={[
              { id: '1', label: 'Load PDF', status: 'done' },
              { id: '2', label: 'Run OCR', status: 'active' },
              { id: '3', label: 'Save Output', status: 'pending' },
            ]}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <ToolCard
          title="OCR Document"
          description="Make scanned pages searchable"
          icon={<Search size={18} />}
          badge="Worker"
          shortcut="Ctrl+Shift+O"
        />
        <ToolCard
          title="AI Assistant"
          description="Summarize and ask with citations"
          icon={<Sparkles size={18} />}
          badge="Beta"
        />
        <FileDropZone
          hint="PDF files up to 500MB"
          onFilesSelected={() => undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <EmptyState
          icon={<FolderOpen size={20} />}
          title="No document open"
          description="Open a PDF file or drop one here to begin."
        />
        <ErrorState
          title="Could not open file"
          message="The PDF appears corrupted or encrypted."
          code="ERR_PDF_INVALID"
          onRetry={() => undefined}
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Unsaved changes"
        description="Save changes before returning to Read mode?"
        confirmLabel="Save & Exit"
        onConfirm={() => setConfirmOpen(false)}
      />
      <ProgressDialog
        open={progressOpen}
        title="Running OCR"
        message="Processing page 4 of 10..."
        progress={40}
        onCancel={() => setProgressOpen(false)}
      />
    </div>
  );
}

export const Showcase: Story = {
  render: () => <PatternsShowcase />,
};
