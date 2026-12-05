import { Download, Highlighter, Trash2 } from 'lucide-react';
import {
  ANNOTATION_COLOR_MAP,
  Badge,
  Button,
  EmptyState,
  IconButton,
  Panel,
} from '@renderer/design-system';
import { useAnnotationStore } from '../store';

export interface IAnnotationsSidebarPanelProps {
  readonly documentId: string | null;
  readonly onJumpToPage: (pageNumber: number) => void;
  readonly onOpenExport: () => void;
}

export function AnnotationsSidebarPanel({
  documentId,
  onJumpToPage,
  onOpenExport,
}: IAnnotationsSidebarPanelProps): JSX.Element {
  const { annotations, removeAnnotation } = useAnnotationStore();
  const docAnnotations = documentId
    ? annotations.filter((item) => item.documentId === documentId)
    : annotations;

  return (
    <>
      <Panel.Header
        title="Annotations"
        subtitle={`${docAnnotations.length} items`}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Download size={13} />}
            onClick={onOpenExport}
          >
            Export
          </Button>
        }
      />
      <div className="space-y-2 p-2.5">
        {docAnnotations.length === 0 ? (
          <EmptyState
            icon={<Highlighter size={18} />}
            title="No annotations yet"
            description="Select text on any page to highlight or attach a note."
          />
        ) : (
          docAnnotations.map((item) => {
            const swatch = ANNOTATION_COLOR_MAP[item.color];
            return (
              <div
                key={item.id}
                className="rounded-control border border-default bg-surface p-2.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onJumpToPage(item.pageNumber)}
                    className="h-6 px-1.5 text-xs"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-strong"
                      style={{ backgroundColor: swatch.hex }}
                      aria-hidden="true"
                    />
                    Page {item.pageNumber} • {item.type}
                  </Button>
                  <IconButton
                    aria-label="Delete annotation"
                    size="sm"
                    onClick={() => removeAnnotation(item.id)}
                  >
                    <Trash2 size={13} />
                  </IconButton>
                </div>
                <p className="mt-1.5 text-xs font-medium text-primary">"{item.quote}"</p>
                {item.comment ? (
                  <p className="mt-1 text-xs text-secondary">{item.comment}</p>
                ) : null}
                {item.tag ? (
                  <div className="mt-2">
                    <Badge variant="neutral">{item.tag}</Badge>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
