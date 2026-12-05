import { FileText, FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { IDocumentCatalogItem, IDocumentService } from '@shared/domain';
import {
  Badge,
  Button,
  FileDropZone,
  SearchField,
  ToolWorkspace,
} from '@renderer/design-system';

export interface ILibraryScreenProps {
  readonly documentService: IDocumentService;
  readonly onOpenDocumentId: (id: string) => void;
  readonly onBack: () => void;
}

export function LibraryScreen({
  documentService,
  onOpenDocumentId,
  onBack,
}: ILibraryScreenProps): JSX.Element {
  const [items, setItems] = useState<readonly IDocumentCatalogItem[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    void documentService.getLibrary().then((res) => {
      if (res.ok) {
        setItems(res.value);
      }
    });
  }, [documentService]);

  const filtered = items.filter((item) =>
    item.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <ToolWorkspace
      title="Library Home"
      subtitle="Recent and tagged PDFs"
      onBack={onBack}
      actions={
        <div className="w-56">
          <SearchField
            value={query}
            onValueChange={setQuery}
            placeholder="Filter library..."
            size="sm"
          />
        </div>
      }
    >
      <div className="space-y-6">
        <FileDropZone
          multiple
          title="Drop PDFs to add to your Library"
          hint="Supports PDF files up to 500MB"
          onFilesSelected={(files) => {
            const first = files[0];
            if (first) {
              setItems((prev) => [
                {
                  id: `local-${Date.now()}`,
                  title: first.name,
                  filePath: first.name,
                  pageCount: 1,
                  updatedAt: 'Just now',
                  tags: ['New'],
                  sizeLabel: `${Math.max(1, Math.round(first.size / 1024))} KB`,
                },
                ...prev,
              ]);
            }
          }}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between gap-3 rounded-panel border border-default bg-surface p-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    <FileText size={16} aria-hidden="true" />
                    {doc.title}
                  </span>
                  <Badge variant="neutral">{doc.pageCount}p</Badge>
                </div>
                <p className="text-xs text-muted">
                  {doc.sizeLabel} • Updated {doc.updatedAt}
                </p>
                <div className="flex flex-wrap gap-1">
                  {doc.tags.map((tag) => (
                    <Badge key={tag} variant="subtle">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<FolderOpen size={14} />}
                onClick={() => onOpenDocumentId(doc.id)}
              >
                Open in Viewer
              </Button>
            </div>
          ))}
        </div>
      </div>
    </ToolWorkspace>
  );
}
