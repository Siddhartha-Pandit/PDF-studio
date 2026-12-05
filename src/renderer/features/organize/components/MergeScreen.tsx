import { ArrowDown, ArrowUp, Combine, FileText, FolderOpen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  FileDropZone,
  IconButton,
  ProgressDialog,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IMergeScreenProps {
  readonly onBack: () => void;
  readonly onOpenMergedFile?: (filePath: string) => void;
}

interface IMergeFile {
  readonly id: string;
  readonly name: string;
  readonly filePath?: string;
  readonly pagesLabel: string;
}

export function MergeScreen({ onBack, onOpenMergedFile }: IMergeScreenProps): JSX.Element {
  const [files, setFiles] = useState<readonly IMergeFile[]>([
    { id: 'm1', name: 'Cover_Letter.pdf', pagesLabel: 'Sample' },
    { id: 'm2', name: 'PDF_Studio_Spec_2026.pdf', pagesLabel: 'Sample' },
  ]);
  const [merging, setMerging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const move = (index: number, delta: -1 | 1): void => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setFiles(copy);
  };

  const handleAddDialog = async (): Promise<void> => {
    const bridge = window.pdfStudio?.document;
    if (!bridge) return;
    const res = await bridge.openDialog();
    if (!res.ok || res.value.length === 0) return;
    setFiles((prev) => [
      ...prev.filter((f) => Boolean(f.filePath)),
      ...res.value.map((d) => ({
        id: `${d.id}-${Date.now()}`,
        name: d.title,
        filePath: d.filePath,
        pagesLabel: `${Math.max(1, Math.round(d.sizeBytes / 1024))} KB`,
      })),
    ]);
  };

  const handleMerge = async (): Promise<void> => {
    const realPaths = files.map((f) => f.filePath).filter((p): p is string => Boolean(p));
    const editingBridge = window.pdfStudio?.editing;
    if (!editingBridge || realPaths.length < 2) {
      setMerging(true);
      return;
    }

    const outRes = await editingBridge.pickSavePdf('Merged_Output.pdf');
    if (!outRes.ok || !outRes.value) return;

    setMerging(true);
    const merged = await editingBridge.mergeDocuments({
      sourcePaths: realPaths,
      outputPath: outRes.value,
    });
    setMerging(false);

    if (merged.ok) {
      setStatusMessage(`Merged ${realPaths.length} PDFs -> ${merged.value}`);
      onOpenMergedFile?.(merged.value);
    } else {
      setStatusMessage(merged.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="Merge PDFs"
      subtitle="Combine multiple PDFs in order"
      loadingVariant="list"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<FolderOpen size={14} />}
            onClick={() => void handleAddDialog()}
          >
            Add PDFs...
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={files.length < 2}
            leadingIcon={<Combine size={14} />}
            onClick={() => void handleMerge()}
          >
            Merge {files.length} Files
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <FileDropZone
          multiple
          hint="Drop PDFs from disk to queue them for real merging"
          onFilesSelected={(added) => {
            const bridge = window.pdfStudio?.document;
            setFiles((prev) => [
              ...prev.filter((f) => Boolean(f.filePath)),
              ...added.map((f, idx) => ({
                id: `added-${Date.now()}-${idx}`,
                name: f.name,
                filePath: bridge?.getPathForFile(f) ?? undefined,
                pagesLabel: `${Math.max(1, Math.round(f.size / 1024))} KB`,
              })),
            ]);
          }}
        />

        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}

        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-3 rounded-control border border-default bg-surface px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Badge variant="neutral">{idx + 1}</Badge>
                <FileText size={16} className="shrink-0 text-secondary" />
                <span className="truncate text-sm font-medium text-primary">{file.name}</span>
                <Badge variant="subtle">{file.pagesLabel}</Badge>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton
                  aria-label="Move up"
                  size="sm"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                >
                  <ArrowUp size={14} />
                </IconButton>
                <IconButton
                  aria-label="Move down"
                  size="sm"
                  disabled={idx === files.length - 1}
                  onClick={() => move(idx, 1)}
                >
                  <ArrowDown size={14} />
                </IconButton>
                <IconButton
                  aria-label="Remove file"
                  size="sm"
                  onClick={() => setFiles((prev) => prev.filter((item) => item.id !== file.id))}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ProgressDialog
        open={merging}
        title="Merging PDFs"
        message={`Combining ${files.length} documents...`}
        progress={72}
        onCancel={() => setMerging(false)}
      />
    </ToolWorkspace>
  );
}
