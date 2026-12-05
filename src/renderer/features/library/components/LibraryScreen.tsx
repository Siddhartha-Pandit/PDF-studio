import { FileText, FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { IDocumentCatalogItem, IDocumentRecord, IDocumentService } from '@shared/domain';
import {
  Badge,
  Button,
  FileDropZone,
  SearchField,
  ToolWorkspace,
} from '@renderer/design-system';

export interface ILibraryScreenProps {
  readonly documentService: IDocumentService;
  readonly recents: readonly IDocumentRecord[];
  readonly onOpenDocumentId: (id: string) => void;
  readonly onOpenFilePath: (filePath: string) => void;
  readonly onOpenFiles: (files: readonly File[]) => void;
  readonly onOpenDialog: () => void;
  readonly onBack: () => void;
}

export function LibraryScreen({
  documentService,
  recents,
  onOpenDocumentId,
  onOpenFilePath,
  onOpenFiles,
  onOpenDialog,
  onBack,
}: ILibraryScreenProps): JSX.Element {
  const [samples, setSamples] = useState<readonly IDocumentCatalogItem[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    void documentService.getLibrary().then((res) => {
      if (res.ok) {
        setSamples(res.value);
      }
    });
  }, [documentService]);

  const q = query.trim().toLowerCase();
  const filteredRecents = recents.filter((item) => item.title.toLowerCase().includes(q));
  const filteredSamples = samples.filter((item) => item.title.toLowerCase().includes(q));

  return (
    <ToolWorkspace
      title="Library Home"
      subtitle="Recent local PDFs and sample documents"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<FolderOpen size={14} />}
            onClick={onOpenDialog}
          >
            Open PDF...
          </Button>
          <div className="w-56">
            <SearchField
              value={query}
              onValueChange={setQuery}
              placeholder="Filter library..."
              size="sm"
            />
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <FileDropZone
          multiple
          title="Drop PDFs here to open immediately"
          hint="Supports PDF files up to 500MB (range-streamed)"
          onFilesSelected={(files) => onOpenFiles(files)}
        />

        {filteredRecents.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-secondary">
              Recent Documents
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredRecents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-3 rounded-panel border border-default bg-surface p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 truncate text-sm font-semibold text-primary">
                        <FileText size={16} aria-hidden="true" />
                        {doc.title}
                      </span>
                      <Badge variant="neutral">
                        p.{doc.currentPage}
                        {doc.pageCount > 0 ? `/${doc.pageCount}` : ''}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted">{doc.filePath}</p>
                    <p className="text-xs text-muted">{doc.sizeLabel}</p>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={<FolderOpen size={14} />}
                    onClick={() => onOpenFilePath(doc.filePath)}
                  >
                    Reopen
                  </Button>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-secondary">
            Sample Documents
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredSamples.map((doc) => (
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
                  Open Sample
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </ToolWorkspace>
  );
}
