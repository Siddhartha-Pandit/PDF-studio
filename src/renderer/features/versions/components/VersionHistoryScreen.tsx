import { History, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { IVersionEntry } from '@shared/domain';
import { Badge, Button, Panel, ToolWorkspace } from '@renderer/design-system';

export interface IVersionHistoryScreenProps {
  readonly onBack: () => void;
}

const MOCK_VERSIONS: readonly IVersionEntry[] = [
  {
    id: 'v3',
    label: 'v3 — Current Snapshot',
    author: 'Alex Rivera',
    timestamp: 'Today, 11:20 AM',
    summary: 'Added 2 highlights and signed Page 3',
    current: true,
  },
  {
    id: 'v2',
    label: 'v2 — Review Pass',
    author: 'Samira Patel',
    timestamp: 'Yesterday, 4:05 PM',
    summary: 'Redacted account numbers on Page 3',
  },
  {
    id: 'v1',
    label: 'v1 — Original Import',
    author: 'System',
    timestamp: 'Dec 1, 2026',
    summary: 'Initial PDF import into library',
  },
];

export function VersionHistoryScreen({ onBack }: IVersionHistoryScreenProps): JSX.Element {
  const [restoredId, setRestoredId] = useState<string | null>(null);

  return (
    <ToolWorkspace
      title="Version History"
      subtitle="Local immutable snapshots timeline"
      loadingVariant="list"
      onBack={onBack}
    >
      <div className="mx-auto max-w-2xl space-y-3">
        {MOCK_VERSIONS.map((version) => (
          <Panel key={version.id} className="p-4" scrollable={false}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <History size={15} className="text-secondary" />
                  <span className="text-sm font-semibold text-primary">{version.label}</span>
                  {version.current ? <Badge variant="accent">Current</Badge> : null}
                  {restoredId === version.id ? (
                    <Badge variant="subtle">Restored (mock)</Badge>
                  ) : null}
                </div>
                <p className="text-xs text-secondary">{version.summary}</p>
                <p className="text-xs text-muted">
                  {version.author} • {version.timestamp}
                </p>
              </div>
              {!version.current ? (
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<RotateCcw size={13} />}
                  onClick={() => setRestoredId(version.id)}
                >
                  Restore
                </Button>
              ) : null}
            </div>
          </Panel>
        ))}
      </div>
    </ToolWorkspace>
  );
}
