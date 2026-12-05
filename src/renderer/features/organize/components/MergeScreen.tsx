import { ArrowDown, ArrowUp, Combine, FileText, Trash2 } from 'lucide-react';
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
}

interface IMergeFile {
  readonly id: string;
  readonly name: string;
  readonly pages: number;
}

export function MergeScreen({ onBack }: IMergeScreenProps): JSX.Element {
  const [files, setFiles] = useState<readonly IMergeFile[]>([
    { id: 'm1', name: 'Cover_Letter.pdf', pages: 1 },
    { id: 'm2', name: 'PDF_Studio_Spec_2026.pdf', pages: 6 },
    { id: 'm3', name: 'Appendix_Diagrams.pdf', pages: 4 },
  ]);
  const [merging, setMerging] = useState(false);

  const move = (index: number, delta: -1 | 1): void => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setFiles(copy);
  };

  return (
    <ToolWorkspace
      title="Merge PDFs"
      subtitle="Combine multiple PDFs in order"
      loadingVariant="list"
      onBack={onBack}
      actions={
        <Button
          variant="primary"
          size="sm"
          disabled={files.length < 2}
          leadingIcon={<Combine size={14} />}
          onClick={() => setMerging(true)}
        >
          Merge {files.length} Files
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <FileDropZone
          multiple
          hint="Drop additional PDFs to append to the merge queue"
          onFilesSelected={(added) =>
            setFiles((prev) => [
              ...prev,
              ...added.map((f, idx) => ({
                id: `added-${Date.now()}-${idx}`,
                name: f.name,
                pages: 2,
              })),
            ])
          }
        />

        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-3 rounded-control border border-default bg-surface px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <Badge variant="neutral">{idx + 1}</Badge>
                <FileText size={16} className="text-secondary" />
                <span className="text-sm font-medium text-primary">{file.name}</span>
                <Badge variant="subtle">{file.pages} pages</Badge>
              </div>
              <div className="flex items-center gap-1">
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
        message={`Combining ${files.length} documents into Merged_Output.pdf...`}
        progress={72}
        onCancel={() => setMerging(false)}
      />
    </ToolWorkspace>
  );
}
