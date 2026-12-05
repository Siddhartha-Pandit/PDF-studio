import { useState } from 'react';
import { Badge, Panel, Tabs, ToolWorkspace } from '@renderer/design-system';

export interface ICompareScreenProps {
  readonly onBack: () => void;
}

const MOCK_DIFFS = [
  { id: 'd1', page: 1, type: 'Modified', summary: 'Updated ModeController error code to MODE_VIOLATION' },
  { id: 'd2', page: 3, type: 'Added', summary: 'Added incremental save note for X.509 signatures' },
  { id: 'd3', page: 5, type: 'Removed', summary: 'Removed legacy Ghostscript fallback reference' },
];

export function CompareScreen({ onBack }: ICompareScreenProps): JSX.Element {
  const [view, setView] = useState('side-by-side');

  return (
    <ToolWorkspace
      title="Compare Files"
      subtitle="Vendor_Agreement_v2.pdf vs Vendor_Agreement_v3.pdf"
      onBack={onBack}
      actions={<Badge variant="accent">{MOCK_DIFFS.length} changes</Badge>}
    >
      <div className="space-y-4">
        <Tabs value={view} onValueChange={setView}>
          <Tabs.List>
            <Tabs.Trigger value="side-by-side">Side-by-Side</Tabs.Trigger>
            <Tabs.Trigger value="text-diff">Text Diff</Tabs.Trigger>
            <Tabs.Trigger value="pixel-diff">Pixel Diff</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="side-by-side">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Panel className="p-4" scrollable={false}>
                <Panel.Header title="Old Version (v2)" />
                <p className="mt-3 text-sm text-secondary">
                  Mode enforcement happens in the toolbar layer before dispatching updates.
                </p>
              </Panel>
              <Panel className="p-4" scrollable={false}>
                <Panel.Header title="New Version (v3)" />
                <p className="mt-3 text-sm text-primary">
                  Mode enforcement happens in ModeController before any ICommand executes.
                </p>
              </Panel>
            </div>
          </Tabs.Content>
          <Tabs.Content value="text-diff">
            <div className="space-y-2">
              {MOCK_DIFFS.map((diff) => (
                <div
                  key={diff.id}
                  className="flex items-center justify-between rounded-control border border-default bg-surface px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-primary">{diff.summary}</p>
                    <p className="text-xs text-muted">Page {diff.page}</p>
                  </div>
                  <Badge variant="subtle">{diff.type}</Badge>
                </div>
              ))}
            </div>
          </Tabs.Content>
          <Tabs.Content value="pixel-diff">
            <Panel className="p-4" scrollable={false}>
              <p className="text-sm text-secondary">
                Pixel overlay highlights 3 changed bounding boxes across pages 1, 3, and 5.
              </p>
            </Panel>
          </Tabs.Content>
        </Tabs>
      </div>
    </ToolWorkspace>
  );
}
