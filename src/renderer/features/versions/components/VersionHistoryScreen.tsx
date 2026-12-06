import { Camera, History, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { IDocumentTab, IVersionEntry } from '@shared/domain';
import { Badge, Button, Input, Panel, ToolWorkspace } from '@renderer/design-system';

export interface IVersionHistoryScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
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

export function VersionHistoryScreen({
  activeTab,
  isRealPdf = false,
  onReloadFilePath,
  onBack,
}: IVersionHistoryScreenProps): JSX.Element {
  const [versions, setVersions] = useState<readonly IVersionEntry[]>(MOCK_VERSIONS);
  const [snapshotLabel, setSnapshotLabel] = useState('Checkpoint Snapshot');
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadVersions = useCallback(async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.id || !window.pdfStudio?.extras) {
      setVersions(MOCK_VERSIONS);
      return;
    }
    const res = await window.pdfStudio.extras.listVersions(activeTab.id);
    if (res.ok) {
      setVersions(res.value);
    }
  }, [activeTab?.id, isRealPdf]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  const handleCreateSnapshot = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.extras) {
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to save immutable snapshots.');
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.extras.createVersionSnapshot({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      label: snapshotLabel.trim() || `Snapshot ${versions.length + 1}`,
      author: 'You',
      summary: `Captured ${activeTab.title} (${activeTab.pageCount} pages)`,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setStatusMessage(`Saved snapshot "${res.value.label}".`);
    await loadVersions();
  };

  const handleRestore = async (version: IVersionEntry): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.extras) {
      setRestoredId(version.id);
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.extras.restoreVersionSnapshot({
      documentId: activeTab.id,
      versionId: version.id,
      targetFilePath: activeTab.filePath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setRestoredId(version.id);
    setStatusMessage(`Restored "${version.label}" to ${activeTab.title}.`);
    if (onReloadFilePath) {
      await onReloadFilePath(res.value);
    }
  };

  return (
    <ToolWorkspace
      title="Version History"
      subtitle="Local immutable SQLite & file snapshots timeline"
      loadingVariant="list"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Input
            size="sm"
            className="w-44"
            aria-label="Snapshot label"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
          />
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Camera size={14} />}
            disabled={busy}
            onClick={() => void handleCreateSnapshot()}
          >
            Create Snapshot
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-3">
        {versions.length === 0 ? (
          <Panel className="p-4" scrollable={false}>
            <p className="text-sm text-muted">
              No snapshots recorded for this PDF yet. Click Create Snapshot above to capture a restore point.
            </p>
          </Panel>
        ) : (
          versions.map((version) => (
            <Panel key={version.id} className="p-4" scrollable={false}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <History size={15} className="text-secondary" />
                    <span className="text-sm font-semibold text-primary">{version.label}</span>
                    {version.current ? <Badge variant="accent">Current</Badge> : null}
                    {restoredId === version.id ? (
                      <Badge variant="subtle">Restored</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-secondary">{version.summary}</p>
                  <p className="text-xs text-muted">
                    {version.author} • {version.timestamp}
                  </p>
                </div>
                {!version.current || isRealPdf ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    leadingIcon={<RotateCcw size={13} />}
                    onClick={() => void handleRestore(version)}
                  >
                    Restore
                  </Button>
                ) : null}
              </div>
            </Panel>
          ))
        )}
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </div>
    </ToolWorkspace>
  );
}
